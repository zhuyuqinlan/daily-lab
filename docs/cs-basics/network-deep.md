---
title: 计算机网络深入与抓包排障
updated: '2026-12-30'
description: TCP 状态机与队列溢出、滑动窗口与重传、拥塞控制 Reno/CUBIC/BBR、MTU 与黑洞、NAT 穿透及 tcpdump/Wireshark/curl 排障实战。
---

# 计算机网络深入与抓包排障

基础协议概念（三次握手、四次挥手、TCP 与 UDP 区别、HTTP/TLS）见 [操作系统、网络与工程基础](/cs-basics/os-network#tcp-udp)。本篇聚焦**异常状态机、内核队列、可靠传输细节、拥塞控制新算法与线上抓包定位**，目标是能回答「连接为什么连不上、为什么会卡 40ms、为什么大包发不出小包能发、为什么延迟突然飙升」。

## TCP 状态机与异常连接 {#tcp-state-machine}

### 11 种状态与状态转换全景

TCP 状态共 11 个：`CLOSED`、`LISTEN`、`SYN_SENT`、`SYN_RCVD`、`ESTABLISHED`、`FIN_WAIT_1`、`FIN_WAIT_2`、`CLOSE_WAIT`、`CLOSING`、`LAST_ACK`、`TIME_WAIT`。

用一条正常生命周期和一条「同时关闭」路径就能记住所有迁移：

```text
被动打开（服务端）:  CLOSED --listen()--> LISTEN
主动打开（客户端）:  CLOSED --connect()发 SYN--> SYN_SENT --收到 SYN+ACK 回 ACK--> ESTABLISHED
服务端收 SYN:       LISTEN --收 SYN 回 SYN+ACK--> SYN_RCVD --收 ACK--> ESTABLISHED

主动关闭（A 先关）: ESTABLISHED --close()发 FIN--> FIN_WAIT_1
   ├─ 收到对方 ACK → FIN_WAIT_2 ──收到对方 FIN 回 ACK──→ TIME_WAIT
   └─ 直接收到 FIN+ACK（对方没有剩余数据合并发送）回 ACK → TIME_WAIT
被动关闭（B 后关）: ESTABLISHED --收到 FIN 回 ACK--> CLOSE_WAIT --应用 close() 发 FIN--> LAST_ACK --收 ACK--> CLOSED
TIME_WAIT: 等满 2MSL（Linux 固定 60s，即 MSL=30s）→ CLOSED

同时打开: SYN_SENT 收到 SYN（而非 SYN+ACK）回 SYN+ACK → SYN_RCVD
同时关闭: FIN_WAIT_1 收到对方 FIN（还没收到自己的 ACK）回 ACK → CLOSING → 收到 ACK → TIME_WAIT
```

排查时最关键的几个状态含义：
- **SYN_SENT**：客户端发出 SYN 还没收到 SYN+ACK。大量存在且持续增长，通常是目标端口不通（安全组/防火墙 DROP 丢包）、跨机房路由不可达或对端 SYN 队列被打满丢包，客户端在按 `tcp_syn_retries` 指数退避重试 SYN。如果是**立即收到 RST**，那是目标主机可达但端口没进程监听（或 iptables 配置 REJECT）。
- **SYN_RCVD**：服务端已发 SYN+ACK，在等第三次 ACK。大量堆积先排查 **SYN 洪泛攻击**或链路中 ACK 被丢弃。
- **FIN_WAIT_2**：主动关闭方已收到对方的 ACK，还在等对端应用 `close()` 发出的 FIN。如果服务端大量长期停留在 `CLOSE_WAIT`、客户端对应大量 `FIN_WAIT_2`，**根因一定在服务端应用层没调用 `close()`**（例如忘了关闭连接、或 `read()` 返回 -1 后只处理日志不做资源释放、或用阻塞队列卡住没走到 close）。
- **CLOSING**：双方几乎同时主动 `close()`，双方都还没收到对方的 FIN 确认就收到了对方的 FIN。对端继续回 ACK 后进入 `TIME_WAIT`。

### RST 报文产生的典型场景

TCP 头部 `RST=1` 表示「立即中止连接，不做优雅挥手」，收到 RST 的一方内核直接销毁 socket，应用层 `read`/`write` 得到 `Connection reset by peer`。常见来源：
1. **向未监听端口发 SYN**：内核直接回 RST（而 DROP 防火墙是静默丢弃 SYN，客户端一直重试直到超时——这是区分「端口没起」与「被防火墙拦截」的最快方法）。
2. **向已关闭或崩溃进程的连接继续写数据**：一方进程崩溃后内核关闭所有 socket 并发出 RST，对端第一次 `write` 可能成功（数据进了本机发送缓冲），第二次 `write` 触发 `SIGPIPE`（Java 忽略该信号并抛 `IOException: Broken pipe` / `Connection reset`）。
3. **收到不属于任何现有连接的 ACK 或报文**：例如 TIME_WAIT 期间旧报文被错误投递、NAT 会话表老化后外网主动发来的残留包。
4. **半关闭后继续发送（close 而非 shutdown）**：`close()` 发送 FIN 后，如果应用仍收到对方数据并尝试写入，会回 RST。
5. **Linux 设置了 `tcp_abort_on_overflow=1` 或 backlog 溢出特殊策略**：服务端在队列溢出时主动 RST 拒绝连接。

### 半连接队列与全连接队列深度拆解

Linux 服务端在三次握手期间维护两个队列（更细节参数也可见 [os-network](/cs-basics/os-network#tcp-udp)）：
- **半连接队列（SYN Queue）**：收到 SYN 并回复 SYN+ACK 后，处于 `SYN_RCVD` 的表项队列。长度受 `net.ipv4.tcp_max_syn_backlog` 约束（现代内核还受 `net.core.somaxconn` 影响）。
- **全连接队列（Accept Queue）**：收到第三次 ACK 后，完成握手的 socket 移入该队列，等待应用 `accept()` 取走。队列容量上限为 `min(listen(backlog), net.core.somaxconn)`。Java `new ServerSocket(port)` 默认 backlog 为 **50**，而 Spring Boot 内嵌 Tomcat 默认 `accept-count` 是 100（未指定时连接器 backlog 默认 100）。
- **Accept Queue 溢出时 Linux 的行为（重点）**：默认 `tcp_abort_on_overflow=0`，第三次 ACK 被静默丢弃！客户端已经收到 SYN+ACK 认为 ESTABLISHED，开心地发出业务请求数据，服务端却不处理，直到客户端重传超时；客户端随后重传握手或重连，可能出现「`ss` 里 ESTABLISHED 很多但业务迟迟拿不到连接、偶发连接超时」。
- **排查命令**：
  - `ss -lnt`：`LISTEN` 行的 `Recv-Q` 表示**当前全连接队列中未完成 accept 的连接数**，`Send-Q` 表示最大容量。若 `Recv-Q` 持续逼近 `Send-Q`，说明应用 `accept` 慢或阻塞（常见于容器 CPU 限流、GC 长停顿、工作线程池打满）。
  - `netstat -s | grep -i -E 'overflow|drop|listen'` 查看 `ListenOverflows`、`ListenDrops` 增量；执行两次间隔 10s 观察差值。
  - 调整参数：`net.core.somaxconn`（Linux 常见默认 128 或 4096）、应用层 `listen` backlog、`net.ipv4.tcp_max_syn_backlog`，修改后需重启或让应用重新 listen 生效。

### SYN 洪泛与 SYN Cookies 原理

攻击者伪造海量不可达的源 IP 发送 SYN，收到 SYN+ACK 后从不回第三次 ACK，使服务端 `SYN_RCVD` 表项塞满 `SYN Queue`。每个半连接在内核中占用约 200～300B 的 `tcp_request_sock` 结构并占用重传定时器。

**SYN Cookies（`net.ipv4.tcp_syncookies = 1`）** 的核心思想是**不在收到 SYN 时存储任何状态**：
1. 收到 SYN 时，服务端用客户端 IP、端口、自己的 IP、端口以及时间戳/密钥算出一个加密哈希（MSS 编码在低位），作为自己 SYN+ACK 报文的初始序列号 `y` 发出去。
2. 如果攻击者不回 ACK，服务端**零内存消耗**，不需要重传记录表（极端洪泛下 SYN+ACK 重传也省掉，仅按简单次数重发）。
3. 如果合法客户端回了第三次 ACK，ACK 号必然是 `y + 1`，服务端用 `ack - 1` 重新计算哈希验证通过，**当场根据序列号里编码的 MSS 选项重建连接信息**并直接进入 `ESTABLISHED`、放入 Accept Queue。
4. 代价：编码字段位数有限，无法完整携带大窗口因子（Window Scale）等全部 TCP 选项（现代内核通过 timestamps 编码部分缓解）。它是兜底防洪武器，正常容量调优（调大队列）与接入层限流仍然必要。

### 两端同时关闭与 ARP 链路层基础

**两端同时 `close()`**：A、B 同时发送 `FIN`，均从 `ESTABLISHED` 进入 `FIN_WAIT_1`；各自收到对方的 `FIN` 时，由于还没收到对方对自己 FIN 的 ACK，回 ACK 后进入 **`CLOSING`** 状态；随后收到对方的 ACK，进入 `TIME_WAIT`。若抓包里看到 `CLOSING` 一闪而过属于正常现象。

**ARP（地址解析协议）**：IP 包真正在以太网发出前，必须知道下一跳（本机所在子网的网关或同网段目标主机）的 **MAC 地址**。
- 广播发送 `ARP Request`（「谁是 192.168.1.10？」），目标单播回 `ARP Reply`（「我是，MAC 是 xx:xx」），写入本机 ARP 缓存表（可用 `ip neigh` 查看）。
- **ARP 欺骗/投毒**：攻击者在局域网内伪造 ARP Reply，告诉网关「我是主机 A（MAC 改成攻击者的）」，又告诉主机 A「我是网关（MAC 改成攻击者的）」，使双方流量都经过攻击者，形成**局域网中间人攻击（MITM）**，可窃听、篡改或直接造成断网（网关 MAC 被指向不存在的黑洞 MAC）。
- 跨网段通信记住一句话：**源 IP、目的 IP 全程基本不变（NAT 除外），而源 MAC、目的 MAC 每经过一个路由器跳都会重写**——每一跳目的 MAC 指向「下一跳」而非最终目标主机。

## 滑动窗口、重传与 40ms 延迟 {#tcp-window-retransmit}

### 滑动窗口、零窗口与糊涂窗口综合征

- **发送窗口结构**：TCP 维护 `SND.UNA`（最早未确认字节序号）和 `SND.NXT`（下一个待发送序号）。窗口左沿随 ACK 右移，右沿受对端通告的 **`rwnd`（接收窗口）** 与本地 **`cwnd`（拥塞窗口）** 约束：可发未确认数据上限 `W = min(rwnd, cwnd)`。
- **零窗口（Zero Window）与零窗口探测（ZWP）**：接收方应用读取太慢导致接收缓冲区满，通告 `rwnd = 0`。发送方停止发数据，但**启动「坚持定时器（Persist Timer）」周期性发送只带 1 字节（或纯窗口探测）的 ZWP 包**询问窗口是否恢复。原因：接收方应用读走数据后发出的「窗口更新 ACK」是**纯 ACK 不保证重传**，如果这唯一一个窗口更新包丢了，双方都以为对方不动就永久死锁了。ZWP 超时后会指数退避重试（间隔最长封顶约 60s）。

### Nagle 算法与延迟 ACK 的 40ms 交互

这是线上接口「偶发固定延迟 40ms（或 40ms 的倍数）」的头号网络层原因。
- **Nagle 算法（发送端，`TCP_NODELAY` 控制）**：为了防止小包泛滥（典型是 telnet 每敲一个字符发一个 41 字节小包），规定：只要当前连接上**还有已发出但未确认的数据（存在未 ACK 数据）**，后续新写入的小于一个 MSS 的数据必须先**缓存在发送缓冲区里攒包**，直到满足「之前的数据被 ACK 了」或「攒够了一个完整 MSS」才发出去。
- **延迟 ACK（Delayed ACK，接收端，`TCP_QUICKACK` 可部分干预）**：为了节省带宽，纯 ACK 不立即回，而是稍微等等（Linux 通常 40ms 左右定时器窗口，若期间收到第二包或有数据要回则顺带捎带 ACK）再合并确认。
- **40ms 事故链条**：
  1. 应用先 `write` 了请求头（小包 A），Nagle 直接发出。
  2. 紧接着应用 `write` 了请求体（小包 B），因为 A 还没被 ACK，Nagle 把 B 扣在发送缓冲区等待。
  3. 对端收到了 A，触发**延迟 ACK**：现在只收到 1 个包，不急着回 ACK，启动 40ms 延迟定时器。
  4. 发送方在等 ACK 放包，接收方在等第二个包立即回 ACK——**两边互相干等**，直到对端 40ms 延迟 ACK 定时器触发回了 ACK，Nagle 才放行 B！
- **解决方案**：业务 RPC / HTTP / Redis / 游戏低延迟场景几乎都会设置 **`TCP_NODELAY = true`（关闭 Nagle）**（Java Socket/Netty Channel 默认通常开启，原生 `java.net.Socket` 默认 false 需手动 `setTcpNoDelay(true)`）。工程上也可通过**应用层组装完整报文后一次 `write`**（减少多次小 write 系统调用）规避。

### SACK 选择性确认与 RTO、Karn 算法

- **累计 ACK 的局限**：普通 TCP ACK 只能确认「`ack` 号之前的所有字节我都连续收到了」。如果发送了 1、2、3、4 号段，2 号丢了、3 和 4 到了，接收方只能反复回 `ack = 2`（重复 ACK），发送方仅靠 3 个重复 ACK 只能知道 2 号丢了，不知道 3、4 到没到，于是把 3、4 也重传一遍（无效重传）。
- **SACK（Selective Acknowledgment，`net.ipv4.tcp_sack=1`）**：握手时协商开启后，接收方在 ACK 选项里额外带上最多 4 个「已收到但空洞之后的连续块区间 `[LeftEdge, RightEdge)`」。发送方维护重传队列，只重传 SACK 空洞标出的丢失段，配合 RACK-TLP（Linux 现代内核默认按时间/时序检测丢包）在复杂乱序网络下效率远高于传统 Reno 计数。

- **RTO（重传超时时间）估算**：
  - 平滑 RTT：`SRTT = (1 - α) * SRTT + α * RTT_sample`（α 通常取 1/8）。
  - RTT 偏差：`RTTVAR = (1 - β) * RTTVAR + β * |SRTT - RTT_sample|`（β 通常取 1/4）。
  - **`RTO = SRTT + max(G, 4 * RTTVAR)`**（G 为时钟粒度），并做下限保护（Linux 最小 RTO 通常约 200ms）。
  - **指数退避（Exponential Backoff）**：发生超时重传后，下一次重传超时时间翻倍（200ms → 400ms → 800ms → ...），直到 `tcp_retries2`（默认约 15 次，对应总时长可达约 15～30 分钟才放弃连接！这也是应用层设置超时必须小于系统 TCP 重传极限的原因）。

- **Karn 算法与重传二义性**：如果一个包超时后重发了两次，然后收到了它的 ACK——**这个 ACK 到底是在确认第一次发的包，还是确认第二次重发的包？** 网络往返时间无法区分，如果用这个 ACK 算 RTT 样本会污染 RTO（导致 RTO 估错）。**Karn 算法规定：对于重传过的报文段，其 ACK 一律不用于更新 RTT/RTO 样本**；现代 TCP 配合 **TCP Timestamps 选项（PAWS 机制顺带携带时间戳回显）**，可以从回显时间戳精确算出 RTT，不再有二义性。

## 拥塞控制算法对比：Reno / CUBIC / BBR {#congestion-bbr}

拥塞控制与流量控制的基础公式和慢启动流程见 [TCP 拥塞控制基础](/cs-basics/os-network#tcp-udp)。重点掌握三种现代算法的差异：

| 算法 | 核心判断依据 | 丢包时的行为 | 队列积压（Bufferbloat） | 典型场景与优缺点 |
| --- | --- | --- | --- | --- |
| **TCP Reno** | 丢包（3 个 Dup ACK / RTO） | 3 Dup ACK 减半 cwnd；超时退回慢启动 | 把路由器缓冲塞满才感知拥塞，队列时延抖动大 | 经典教学模型，现代 Linux 已不默认使用 |
| **TCP CUBIC**（Linux 长期默认） | 丢包 + 基于三次函数的时间窗口增长 | 丢包时 `cwnd` 乘法减（β≈0.7，比 Reno 砍半温和），之后按三次曲线先慢后快地逼近上次峰值 `Wmax` | 同样是**基于丢包（loss-based）**，依旧要把瓶颈链路缓冲填满再丢包才收敛；高带宽高延迟（大 BDP）下恢复比 Reno 快得多 | 有线稳定网络吞吐高；跨洋高丢包链路和无线弱网下随机丢包被误判为拥塞，吞吐骤降 |
| **TCP BBR**（Google 提出，BBR v1/v2） | **主动测量瓶颈带宽（BtlBw）与最小往返时延（RTprop）** | 不再把少量随机丢包直接当作拥塞信号（BBRv2 仍会对过量丢包/队列积压做适度退让） | 主动把**在途字节数（inflight）控制在约 1～1.5 倍 BDP（带宽时延积 = BtlBw × RTprop）**，让管道刚好装满但不把路由器队列塞满 | 跨洲公网、弱网高随机丢包环境吞吐远好于 CUBIC，排队延迟更低；BBRv1 早期存在多流公平性与深队列抢带宽问题，BBRv2 改进了丢包响应与公平性 |

**BBR 原理直觉（必背）**：
网络像一根水管加一个蓄水池（瓶颈路由器队列）。带宽时延积 `BDP` 是「水管里刚好充满水所需的字节数」。
- 基于丢包的 CUBIC 的策略是「一直往里加水，直到水池漫出来（丢包）才停」，所以它的工作点永远在**水池满溢点**，排队延迟高、切换节点后恢复慢。
- BBR 周期性用 `delivery rate` 采样当前瓶颈带宽 `BtlBw`，在 ProbeRTT 阶段主动短暂降低发送量把排队排空测出真实的物理最小延迟 `RTprop`，然后计算 `BDP = BtlBw × RTprop`，把发送速率和在途数据量控制在 `BDP` 附近，只在每 8 个 RTT 周期短暂 `ProbeBW` 略微超发探测是否有更多带宽可用。
- Linux 开启 BBR 通常建议配合 `fq`（Fair Queue）队列调度器：
  - `sysctl net.core.default_qdisc`（建议 `fq`）
  - `sysctl net.ipv4.tcp_congestion_control`（改为 `bbr`）
  - 用 `ss -ti` 查看连接的 `cwnd`、`rtt`、`retrans`、`bbr:`（部分内核直接显示 pacing_rate、bw）。

## MTU、MSS、IP 分片与 VPN 黑洞 {#mtu-mss-pmtud}

### 三层数字别混淆

- **MTU（Maximum Transmission Unit，最大传输单元）**：**链路层**数据帧允许承载的最大「三层 IP 包总长度」，以太网标准是 **1500 字节**。所以 IP 总包长 ≤ 1500B（含 20B IPv4 头、含 TCP/UDP 头）。
- **MSS（Maximum Segment Size，最大报文段长度）**：TCP 层单次能发给对方的数据载荷最大值，不含 IP 头和 TCP 头。以太网默认协商 `MSS = 1500 - 20(IP头) - 20(TCP头) = 1460`（若 TCP 带 12B timestamps 选项实际传输载荷约 1448B）。
- **分片发生在哪一层**：IPv4 路由器收到超过出接口 MTU 的 IP 包时，若 IP 头 `DF`（Don't Fragment，禁止分片）位为 0，就在 IP 层切片分片（每片一个 IP 头，片偏移字段标识位置，最后一片 MF 位置 0）。**IP 分片极其脆弱**：任意一个分片丢失都要重传整个原始报文，且某些防火墙/NAT 对非首片（没有 TCP 端口信息）过滤丢弃。
- TCP 建连时握手 SYN/SYN-ACK 中通过 MSS 选项互相声明自己能接收的最大段大小，取双方较小值作为发送 MSS（MSS 协商不能感知中间链路的隧道封装开销！）。

### PMTUD 与 ICMP 黑洞（经典 VPN / IPsec / 隧道卡顿）

问题场景：**ping 能通，小接口请求能通，一下载大文件或传大图片就卡死、握手 TLS 大证书交换卡死，过很久超时重连**。VPN（OpenVPN/WireGuard/IPsec 隧道）、GRE 隧道、云 VPC 跨地域专线最常见。

原因链条：
1. 隧道对原始 IP 包外面又包了一层隧道头（多消耗几十字节），隧道的实际出口 MTU 变成 **1420 或 1450**，不再是 1500。
2. TCP 握手两端各自按本地网卡 MTU=1500 协商出 `MSS=1460`，**MSS 协商只看两端本地配置，不知道中间有一条隧道 MTU 只有 1420**。
3. 客户端发出 1500 字节的满载大包，且 TCP 包默认置 `DF=1`（禁止 IP 分片，为了让 PMTUD 生效）。
4. 中间隧道网关（或路由器）收到包发现超过出接口 MTU，不能分片，于是丢弃该包并回一个 **`ICMP Fragmentation Needed`（Type 3, Code 4）** 报文，里面附带下一跳建议的 MTU（如 1420）。
5. 如果中间链路的**防火墙或安全组一刀切禁止了所有 ICMP 类型（包含 Type 3 Code 4）**，发送方永远收不到「该减小包大小」的通知！大包永远发不出，小包一直畅通，重传几百次依然发不出——这就是 **PMTUD 黑洞（Path MTU Discovery Blackhole）**。

解决与排查：
- **验证法**：`ping -M do -s 1472 <目标IP>`（`-M do` 表示设置 DF=1 禁止分片，`-s` 是 ICMP 数据载荷长度，`1472 + 20(IP) + 8(ICMP) = 1500`）。如果 1472 不通但 1400 通，说明路径 MTU 小于 1500，通过二分 `-s` 值找出最大能通的字节数，再加 28 就是真实 PMTU。
- **抓包确认**：`tcpdump -i any host <对端IP> and icmp` 看是否有发出去的大包不断重传、而无回程 ICMP Type 3 Code 4 回来。
- **修复手段**：
  1. 防火墙放行 **ICMP Type 3 Code 4**（不要写 `deny icmp` 全拦，网络安全原则只需限制 Echo 泛洪而非禁所有 ICMP）。
  2. 在 VPN 隧道出口或 Linux 网关上配置 **MSS Clamp（TCP MSS 钳制）**，强制改写经过的 TCP 握手 SYN/SYN-ACK 的 MSS 字段为隧道安全值（如 1350 或 1380），这是最彻底的工程解法：
     `iptables -t mangle -A FORWARD -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu`
  3. Linux 应急兜底参数 `net.ipv4.tcp_mtu_probing = 1`（或 2）：当检测到连接一直黑洞重传时，内核主动逐步缩小 MSS 探测可用包大小。

## NAT 原理与 NAT 穿透 {#nat-stun-turn}

### NAT（NAPT 端口地址转换）原理

家庭/公司内网大量设备使用私有 IP（`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`），共用一个公网出口 IP 上网，靠的是路由器上的 **NAPT（Network Address Port Translation）**：
- 内网主机 `192.168.1.10:50001` 访问公网服务器 `1.2.3.4:80`，NAT 设备把源地址改成 `公网IP:60001` 转发，并在 **NAT 会话表**里记录映射 `{内网 192.168.1.10:50001 <-> 公网IP:60001}`，目标为 `1.2.3.4:80`。
- 服务器回包目的为 `公网IP:60001`，NAT 查表还原目的地址为 `192.168.1.10:50001` 转交内网主机。
- **映射表老化问题**：UDP 没有连接概念，NAT 表项通常几十秒到几分钟无流量就被淘汰；TCP 空闲超时一般较长（几十分钟到数小时，但因运营商差异可能只有 5～15 分钟）。因此**NAT 后长连接必须配合应用层心跳保活**，否则 NAT 表提前老化后外部推包找不到内网映射被直接丢弃（IM 收不到消息、WebSocket 静默断连的常见原因）。

NAT 类型直觉（影响能否打洞）：
- **Full Cone（完全锥型）/ Restricted Cone（受限锥型）/ Port Restricted Cone**：只要内网主机用同一个源端口向公网发过包，外网被允许的主机（或任意主机）就能向这个公网映射端口回包，打洞最容易。
- **Symmetric NAT（对称型 NAT）**：**同一个内网端口访问不同的目标 IP/端口，会被分配不同的外部公网端口**！而且只接受已通信过的目标 IP:端口回包。对称 NAT 下本地预测自己的公网端口非常困难，UDP 打洞成功率大幅下降。

### NAT 穿透：STUN / TURN / ICE

WebRTC、在线游戏、P2P 传输无法让两个都在 NAT 后面的客户端直接互相连公网 IP，因为双方公网映射端口未知且 NAT 默认拦截外部 unsolicited（未经请求的）入站包。标准框架 **ICE（Interactive Connectivity Establishment）** 组合两个协议：

1. **STUN（Session Traversal Utilities for NAT，打洞辅助）**：客户端向公网 STUN 服务器发请求，STUN 服务器从 IP 包头里读出「你对外表现出来的公网 IP 和端口」并回给客户端。客户端借此发现自己的公网映射地址（Server Reflexive Candidate，服务器反射候选地址），把它通过信令服务器交换给对端，双方同时往对方发现的公网地址**同时互发 UDP 包（打洞 Hole Punching）**，在各自 NAT 上打开允许对方回包的洞。
2. **TURN（Traversal Using Relays around NAT，中继兜底）**：如果双方 NAT 太严格（例如两端都是对称型 NAT）或企业防火墙禁 UDP，打洞失败，ICE 回退到 TURN 服务器做**流量中转转发**——客户端连上 TURN 服务器（通常是公网可直达 IP），数据通过 TURN 中转给对端。代价是流量绕路、延迟增加且消耗 TURN 服务器带宽（商用 WebRTC 服务大头成本就是 TURN 带宽）。

## 网络排障命令与抓包实战 {#network-troubleshooting}

### 状态与连接排查：ss / netstat

`ss` 基于内核 sock_diag 接口，比读取 `/proc/net/tcp` 的 `netstat` 快几个数量级，现代 Linux 优先使用 `ss`：

| 命令 | 用途与关键解读 |
| --- | --- |
| `ss -s` | 全局套接字统计：TCP established / closed / time-wait / syn-sent 数量总览 |
| `ss -tunlp`（或 `ss -lntup`） | `-l` 只看监听，`-n` 不解析域名和端口名加速，`-t/-u` TCP/UDP，`-p` 显示占用进程 PID 与进程名（查端口冲突必用） |
| `ss -tnp state time-wait` | 筛选特定状态连接；也可写 `state syn-recv` 看 SYN_RCVD 堆积 |
| `ss -lnt` | LISTEN 行的 `Recv-Q`（当前 Accept Queue 长度）与 `Send-Q`（最大队列容量） |
| `ss -ti dst 10.0.0.12` | 查看某目标连接的底层详情：`rtt:12ms/2ms`、`cwnd`、`retrans`、`rcv_space` 接收缓冲、`send 1.2Mbps` |

### 链路与路径探测：ping / traceroute / mtr

- **`ping <host>`**：测 ICMP Echo 往返延迟（RTT）和丢包率。注意：**ping 通不代表 TCP 端口通**（安全组可能只放行 ICMP 不放行端口，或防火墙只拦 ICMP 不拦业务），验证 TCP 端口要用 `nc -zv 10.0.0.12 8080` 或 `curl` / `telnet`。
- **`traceroute <host>`（Windows 为 `tracert`）**：巧妙利用 IP 头 **TTL（Time To Live）每经过一个路由器减 1，减到 0 路由器丢弃并回 ICMP Time Exceeded** 的机制，从 TTL=1 递增发包，依次逼出沿途每一跳路由器的 IP 和延迟。最后一跳之后的 `* * *` 常是该路由器禁了 ICMP 响应，不一定是故障点。
- **`mtr <host>`**：把 ping 与 traceroute 结合起来持续探测每一跳的丢包率（Loss%）、平均延迟（Avg）和抖动（Wrst/StDev）。**判读黄金法则：中间某一跳丢包但后面几跳不丢包，通常是该路由器 ICMP 限速（控制平面优先级低）而非真实转发丢包；如果某一跳开始丢包且后续所有跳都持续同样丢包，才是真正的链路故障段。**

### tcpdump 抓包与 Wireshark 过滤器

线上常用命令（生产环境注意加 `-s` 限制包长、加 `-c` 或 `timeout` 限时避免写爆磁盘）：

```bash
# 1. 抓取指定 IP + 端口的双向流量，不解析域名端口名(-nn)，完整保留(-s 0)，写入文件供 Wireshark 分析
timeout 30 tcpdump -i any -nn -s 0 host 10.0.0.12 and port 8080 -w /tmp/req.pcap

# 2. 只抓三次握手 SYN 及 SYN+ACK 包（过滤表达式按官方 tcpdump 语法验证）
tcpdump -i any -nn 'tcp[tcpflags] & tcp-syn != 0' and host 10.0.0.12

# 3. 只抓精确的三次握手纯 SYN（不带 ACK）与三次握手纯 SYN+ACK
tcpdump -i eth0 -nn 'tcp[tcpflags] == tcp-syn' or 'tcp[tcpflags] == tcp-syn|tcp-ack'

# 4. 抓 RST 连接重置包与 FIN 挥手包
tcpdump -i any -nn 'tcp[tcpflags] & (tcp-rst|tcp-fin) != 0' and port 8080

# 5. 实时看详细 TCP 序列号/确认号/窗口大小（-S 显示绝对序列号便于对照）
tcpdump -i eth0 -nn -S -vv host 10.0.0.12 and port 8080
```

Wireshark 常用显示过滤器（Display Filter，与 tcpdump 的抓包 BPF 过滤器语法不同，别混用）：
- `tcp.flags.syn == 1`：三次握手相关 SYN/SYN-ACK。
- `tcp.flags.reset == 1`：筛出所有 RST 报文，右键 Follow → TCP Stream 看是谁在异常断开。
- `tcp.analysis.retransmission`：所有重传包；`tcp.analysis.fast_retransmission`：快速重传（说明收到了重复 ACK）。
- `tcp.analysis.duplicate_ack`：重复 ACK（对端反复在催某个序号的数据）。
- `tcp.analysis.zero_window` 与 `tcp.analysis.window_full`：零窗口与发送窗口打满事件——定位对端消费慢还是发送过猛的利器。
- `http.request` / `http.response.code >= 500`：明文 HTTP 报文与错误响应过滤（HTTPS 加密后需配置 SSLKEYLOGFILE 才能解密）。

抓包定位心法（看两端的视角是否对称）：
1. **客户端发 SYN，客户端抓包看不到 SYN+ACK；服务端抓包也看不到 SYN 进来** → 包死在路上（路由/安全组/ACL 拦截）。
2. **服务端抓包收到了 SYN 但没回 SYN+ACK** → 服务端本机 iptables/firewalld 丢弃，或半连接队列满且未开启 syncookies，或服务端内核参数丢弃。
3. **服务端回了 SYN+ACK，服务端抓包显示已发，但客户端没收到** → 回程路由不对称或回程 ACL 拦截。
4. **三次握手成功，客户端发出请求数据并显示 `[TCP Retransmission]` 重传多次，服务端完全没收到** → 数据包在路上被中间安全设备丢弃（常见于 MTU 黑洞或运营商策略拦截）。
5. **服务端收到了请求但过了很久才回 ACK，且业务响应慢** → 问题在**服务端应用层处理慢**（锁竞争、慢 SQL、GC），不是网络问题！

### curl 各阶段计时定位慢请求

用 `curl -w` 模板把一次 HTTPS 请求拆成时间切片（建议 `-o /dev/null` 丢弃响应体只留计时）：

```bash
curl -o /dev/null -s \
  -w "dns_lookup: %{time_namelookup}s\nconnect_tcp: %{time_connect}s\nappconnect_tls: %{time_appconnect}s\nstarttransfer_ttfb: %{time_starttransfer}s\ntotal: %{time_total}s\nhttp_code: %{http_code}\n" \
  https://api.example.com/health
```

各字段精确含义与排障判读：
- `time_namelookup`：DNS 解析耗时。高（几百 ms～几秒）说明 DNS 服务器慢、内网 DNS 配置错误或本地缓存（nscd/systemd-resolved）缺失。若直接请求 IP 绕过 DNS 后恢复正常，确诊 DNS 问题。
- `time_connect`：TCP 建连完成的总耗时（从 curl 启动算，减去 DNS 时间就是纯 TCP 握手耗时）。正常应接近 1 个 RTT。高说明跨地域网络延迟大、SYN 丢包重传（SYN 重传初始退避通常是 1 秒，若 `connect` 耗时卡在 1s/3s 这种整数秒非常典型就是 SYN 包丢了重传）或服务器 backlog 满。
- `time_appconnect`：TLS 握手完成总耗时（减去 `time_connect` 即纯 TLS 握手耗时）。TLS 1.2 正常约 2 个 RTT，TLS 1.3 约 1 个 RTT。若此项异常高，检查证书链是否过大、服务端 CPU 满载（非对称解密 RSA 私钥操作极耗 CPU）、或 OCSP Stapling 回源查询慢。
- `time_starttransfer`（TTFB，首字节到达时间，减去 `time_appconnect` 即「发出请求到收到响应首字节」的时间）：这是**纯服务端处理时间**最直观的近似指标！如果网络握手三项都几十毫秒，但 TTFB 高达 2 秒，说明请求早已到达后端，是应用内部慢查询/GC/下游超时，直接查应用 Trace 链路，不要在网络上浪费时间。
- `time_total - time_starttransfer`：响应体传输耗时。大文件下载慢且这段占比大，说明是带宽瓶颈或 TCP 拥塞窗口/接收窗口受限（看 `ss -ti` 的 `cwnd` 与 `rwnd`）。

## 高频排障链路串联与自查清单 {#network-checklist}

面对「接口偶发超时 / 连接失败」，按从近到远、从内核到应用的顺序自顶向下收敛：

1. **进程与端口活着吗**：`ss -lntp | grep 8080` 确认进程监听在 `0.0.0.0` 而不是 `127.0.0.1`（只监听本地回环的外部一律连不上）。
2. **本地防火墙与云安全组**：本机 `iptables -L -n` / `firewall-cmd --list-all`；云厂商安全组入方向端口是否放行客户端网段。
3. **队列是否被打满**：`ss -lnt` 看 `Recv-Q`/`Send-Q`；`netstat -s` 看 `ListenOverflows` 增长；`ss -s` 看 `SYN-RECV`、`TIME-WAIT` 异常。
4. **链路可达与丢包**：`ping`、`mtr` 看持续丢包起始跳；`nc -zv` 直接测 TCP 端口握手结果。
5. **延迟到底花在哪**：`curl -w` 四段计时切分 DNS / TCP / TLS / TTFB；TTFB 大直接转应用侧查慢日志与 Trace。
6. **奇奇怪怪的固定延迟或大包卡死**：
   - 固定 40ms → 查 Nagle + Delayed ACK（确认 `TCP_NODELAY`）。
   - ping 小包通、大文件/TLS 握手卡死 → 查 PMTU（`ping -M do -s`）与防火墙是否拦截了 ICMP Type 3 Code 4，用 MSS Clamp 解决。
   - 大量 `CLOSE_WAIT` → 应用代码未 close socket；大量 `TIME_WAIT` → 短连接过多改长连接池并合理配置客户端 `tcp_tw_reuse`。

配套手撕与原理自测见 [计网与 OS 深挖八股](/interview/cs-basics/cs-network-os-deep)。
