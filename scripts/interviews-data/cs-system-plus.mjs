// 计算机基础体系深挖题库（ESM）：计网与 OS 深入 + 算法进阶手撕

export const sets = [
  {
    slug: 'cs-network-os-deep',
    title: '计网与操作系统深挖八股',
    category: 'cs-basics',
    description: '深挖 TCP 状态异常、队列溢出、Nagle 40ms、BBR 拥塞控制、MTU 黑洞、NAT 穿透、伪共享、epoll ET 与 EAGAIN、零拷贝 DMA 次数、OOM Killer 与 load 高 CPU 低排障。',
    questions: [
      {
        id: 'cnd-01',
        question: '线上大量连接卡在 CLOSE_WAIT 或 FIN_WAIT_2 分别说明什么？SYN_SENT 与 SYN_RCVD 大量堆积又分别指向哪一端的问题？',
        tags: ['TCP状态机', 'CLOSE_WAIT', 'SYN_SENT', '异常连接'],
        difficulty: '高频',
        answer: `### 参考答案
- **CLOSE_WAIT 大量堆积（被动关闭方）**：对端已经发来 FIN 并收到本机 ACK，进入 CLOSE_WAIT。正常应立即消失进入 LAST_ACK；持续堆积说明**本机应用程序收到对端关闭后忘了调用 close() 关闭 socket**（例如 \`read\` 返回 -1 只 break 了循环但没在 finally 关闭连接、或业务线程阻塞在下游调用迟迟走不到 close）。CLOSE_WAIT 占着文件描述符和内存，涨到 ulimit -n 上限就报 \`Too many open files\`。**这不是调内核参数能解决的，必须改代码**。
- **FIN_WAIT_2 大量堆积（主动关闭方）**：本机主动 close 发 FIN 且收到了对端 ACK，正在等对端应用 close 发第二个 FIN（半关闭状态）。大量堆积说明**对端（或自己客户端访问的服务端）处理慢或泄露连接不关闭**，可用 \`tcp_fin_timeout\` 或应用读超时兜底清理（注意该参数主要影响 FIN_WAIT_2 超时回收）。
- **SYN_SENT 大量存在（主动发起方）**：本机发出 SYN 还没收到 SYN+ACK。说明目标端口被防火墙 DROP 静默丢弃、安全组未放行、路由不可达，或对端半连接队列溢出丢包；客户端在按 \`tcp_syn_retries\` 重传 SYN。若立刻返回 RST 则是「目标主机在线但端口无进程监听」。
- **SYN_RCVD 大量堆积（被动接收服务端）**：本机已回 SYN+ACK 在等第三次 ACK。若突然暴涨且来源 IP 高度分散随机，典型是 **SYN 洪泛攻击**；若只集中在个别客户端 IP，则是回程路由或客户端 ACK 丢包异常。

### 原理剖析
TCP 四次挥手的两步确认分别对应全双工的两个方向：收到 FIN 回 ACK 只代表「我不再收你数据了」，本机进入 CLOSE_WAIT 后还可以继续向对方发送剩余数据，必须由应用层主动 close 触发自己的 FIN 才能彻底闭环。CLOSE_WAIT 本身不消耗网络带宽但持续占用内核 \`struct sock\`（几十 KB 含缓冲区）和进程文件描述符表项。而三次握手中 SYN_RCVD 每条半连接在内核占一个 request_sock 并启动 SYN+ACK 重传定时器（默认重传 tcp_synack_retries=5 次），伪源 IP 洪泛会迅速耗尽 SYN Queue。

### 代码示例
\`\`\`bash
# 1. 统计当前各 TCP 状态数量分布
ss -tan | awk 'NR>1 {count[$1]++} END {for (s in count) print s, count[s]}'

# 2. 查看 CLOSE_WAIT 连接集中在哪些远端 IP:端口 与哪个本地进程持有
ss -tnp state close-wait

# 3. 统计连接状态简单计数（netstat 备用写法）
netstat -ant | awk '/^tcp/ {print $6}' | sort | uniq -c | sort -rn

# 4. 查看半连接相关内核配置（syncookies 开启状态下容量检查）
sysctl net.ipv4.tcp_syncookies net.ipv4.tcp_max_syn_backlog net.core.somaxconn
\`\`\`
`,
        relatedPointIds: ['net-tcp-udp', 'linux-git-basic'],
        relatedDocs: [
          { text: 'TCP 状态机与异常连接', link: '/cs-basics/network-deep#tcp-state-machine' }
        ]
      },
      {
        id: 'cnd-02',
        question: '服务偶尔出现新连接建连超时，但客户端抓包显示自己发了 SYN 并收到了 SYN+ACK，随后发数据没响应，可能是什么原因？',
        tags: ['Accept队列', '半连接队列', '队列溢出', 'backlog'],
        difficulty: '进阶',
        answer: `### 参考答案
这种现象极典型的原因是**服务端全连接队列（Accept Queue）溢出**，而不是半连接队列满（半连接队列满通常表现为客户端连 SYN+ACK 都收不到，一直在重传 SYN）。

**队列与成因拆解**：
1. 全连接队列存放的是**已经完成三次握手、等待应用程序调用 accept() 取走的 ESTABLISHED socket**。队列最大容量 = \`min(应用 listen(backlog) 值, net.core.somaxconn)\`。
2. 当应用因为长时间 Full GC、CPU 限流（容器 cgroup CPU throttling）、锁死或业务逻辑阻塞导致 **accept() 不及时**，全连接队列被填满后，后续第三次握手的 ACK 报文会被内核静默丢弃（默认 \`tcp_abort_on_overflow=0\`）。
3. **客户端的迷惑视角**：客户端收到了服务端回的 SYN+ACK，内核已经把 socket 置为 ESTABLISHED 返回给 connect()；但服务端内核把这个第三次 ACK 丢了，这个连接根本没进服务端应用的 accept 队列！客户端发出业务 HTTP 请求数据，服务端内核因为没对应接收套接字或队列丢弃迟迟不给应用，表现为**建连成功但请求卡死超时或重连偶发成功**。如果队列策略直接回 RST，客户端还会偶发 Connection refused。

**排查与治理**：
- \`ss -lnt\` 查看目标监听端口的 \`Recv-Q\`（当前全连接队列积压未 accept 连接数）和 \`Send-Q\`（队列最大容量）。若 \`Recv-Q\` 长期等于或接近 \`Send-Q\`，直接确诊 accept 处理不过来。
- \`netstat -s | grep -i -E 'ListenOverflows|ListenDrops'\` 间隔 10 秒执行两次看增量是否持续增长。
- 治理手段：调大应用 backlog（Java 原生 ServerSocket 默认才 50，Tomcat 调大 acceptCount）与 \`net.core.somaxconn\`（修改后需重启应用重新 listen）；排查应用为何 accept 慢（GC 停顿、容器 CPU 配额太小、accept 线程被占用）；必要时开启 \`tcp_abort_on_overflow=1\` 让溢出时明确回 RST 快速失败，避免客户端拿着假连接发数据白等超时。

### 原理剖析
TCP 三次握手完成是内核协议栈自动做的，不需要应用进程参与。只要 SYN Queue 和 Accept Queue 还有空间，内核就能替应用把连接建起来。所以「TCP 握手成功」只代表「内核协议栈资源允许」，**不等于应用已经准备好接收这个连接**。当应用 accept 速度小于新连接到达速度时，队列是最后的缓冲垫，缓冲垫破了就出现上述半断连状态。

### 代码示例
\`\`\`bash
# 查看监听队列积压情况：Recv-Q 是当前已握手未 accept 数，Send-Q 是上限
ss -lnt sport = :8080

# 连续观察 ListenOverflows / ListenDrops 是否在增长
for i in 1 2 3; do
  date +%T
  nstat -az TcpExtListenOverflows TcpExtListenDrops
  sleep 2
done

# 调整全连接队列系统上限（示例设为 4096；应用 backlog 也需同步调大）
sysctl -w net.core.somaxconn=4096
# 开启半连接队列满时发送 RST（防御场景可配，业务正常大促更应先扩容队列与修 accept 瓶颈）
sysctl -w net.ipv4.tcp_abort_on_overflow=0
\`\`\`
`,
        relatedPointIds: ['net-tcp-udp', 'os-process-thread-memory'],
        relatedDocs: [
          { text: '半连接队列与全连接队列深度拆解', link: '/cs-basics/network-deep#tcp-state-machine' }
        ]
      },
      {
        id: 'cnd-03',
        question: '接口偶发固定延迟 40ms（或 40ms 整数倍），网络 RTT 只有 1ms，TCP 层是什么机制导致的？怎么解决？',
        tags: ['Nagle算法', '延迟ACK', 'TCP_NODELAY', '40ms延迟'],
        difficulty: '高频',
        answer: `### 参考答案
这是经典的 **Nagle 算法与延迟 ACK（Delayed ACK）相互作用**导致的固定 40ms 等待，常见于内网同机房低 RTT 环境，客户端如果连续两次小数据 write（典型如先发请求头、再发请求体，或序列化框架多次 flush 小包），触发概率极高。

**40ms 事故时序**：
1. 发送端应用先 \`write\` 第一小段数据（如几十字节的 header），因为当前没有未确认的在途数据，Nagle 允许立刻发出。
2. 发送端紧接着 \`write\` 第二小段数据（如 body），但此时**第一包还没收到 ACK**，Nagle 规定「有未确认数据时，新的小于 MSS 的数据必须攒在发送缓冲区」，于是第二包被扣住。
3. 接收端收到第一包，触发**延迟 ACK 机制**：延迟 ACK 为了省包，如果收到数据包后不立即回 ACK（而是等一个约 40ms 的定时器，期望应用很快回数据捎带 ACK 或收到第二个包一起确认），于是接收端不马上回 ACK。
4. 结果：发送端在等 ACK 才放行第二包（Nagle），接收端在等第二包到达才立即回 ACK（延迟 ACK），双方互相等，直到 40ms 延迟 ACK 定时器超时发送 ACK，第二包才被放行！

**解决方案**：
- **首选开启 \`TCP_NODELAY = true\`（关闭 Nagle 算法）**：允许小包立即发出，不等 ACK。Java 原生 \`Socket\` 默认 \`tcpNoDelay\` 是 false，需要手动 \`socket.setTcpNoDelay(true)\`；Netty 的 NIO 客户端/服务端 Bootstrap 通常默认配置了 \`TCP_NODELAY = true\`，自定义封装时要确认没关掉。RPC、Redis、HTTP 客户端等对延迟敏感的场景都默认开启它。
- **应用层合并报文一次写**：不要分多次小 \`write\` + \`flush\`，先在内存 ByteArrayOutputStream / ByteBuf 里把完整协议帧组装好，一次性 \`write\` 发出去，既减少系统调用又避开 Nagle 攒包条件。
- **服务端开启延迟 ACK 优化（TCP_QUICKACK）**：Linux 提供 \`TCP_QUICKACK\` socket 选项可在连接建立初期快速确认（但它是临时状态，收到数据后内核会自动恢复延迟 ACK，一般只作辅助，主方案仍是 TCP_NODELAY）。

### 原理剖析
Nagle 的设计目标是广域网低带宽链路减少微小包数量、提高链路利用率（MSS 级别满包发送）；延迟 ACK 的设计目标是减少纯 ACK 报文比例。这两个优化**都假设应用希望吞吐优先而非小包实时交互**，一旦应用采用「小包分段写 + 要求毫秒级响应」模式，两者的等待条件恰好互补互锁。40ms 的来源正是 Linux TCP 延迟 ACK 定时器的典型基础粒度（内核延迟确认超时窗口通常在 40ms～200ms 动态调整，Linux 常见固定观测值就是 40ms）。

### 代码示例
\`\`\`java
import java.net.Socket;
import java.net.InetSocketAddress;

public class TcpNoDelayDemo {
    public static void main(String[] args) throws Exception {
        try (Socket socket = new Socket()) {
            // 关键：关闭 Nagle 算法，避免小包被扣留等待上一包 ACK 引发 40ms 延迟
            socket.setTcpNoDelay(true);
            // 同时开启 KeepAlive 防 NAT 空闲会话老化断连
            socket.setKeepAlive(true);
            socket.connect(new InetSocketAddress("10.0.0.12", 8080), 3000);

            // 更优做法：应用层把 header 与 body 拼成一个完整字节数组后一次性 write
            byte[] header = "LEN:".getBytes();
            byte[] body = "hello-world".getBytes();
            byte[] frame = new byte[header.length + body.length];
            System.arraycopy(header, 0, frame, 0, header.length);
            System.arraycopy(body, 0, frame, header.length, body.length);
            socket.getOutputStream().write(frame);
            socket.getOutputStream().flush();
        }
    }
}
\`\`\`
`,
        relatedPointIds: ['net-tcp-udp', 'java-io-nio'],
        relatedDocs: [
          { text: 'Nagle 与延迟 ACK 的 40ms 交互', link: '/cs-basics/network-deep#tcp-window-retransmit' }
        ]
      },
      {
        id: 'cnd-04',
        question: 'TCP CUBIC 和 BBR 拥塞控制算法有什么核心区别？为什么高带宽高延迟或跨洋弱网链路上 BBR 吞吐远高于 CUBIC？',
        tags: ['拥塞控制', 'BBR', 'CUBIC', 'BDP'],
        difficulty: '进阶',
        answer: `### 参考答案
- **核心判断依据不同**：
  - **CUBIC（以及 Reno）是「基于丢包（Loss-based）」的拥塞控制**：把「发生丢包」当作网络拥塞的信号，通过慢启动/拥塞避免把 cwnd 持续拉大，直到把中间瓶颈路由器的缓冲队列塞满并触发丢包，然后乘法减小窗口（CUBIC 乘数因子约 0.7），再按三次函数曲线慢慢爬回原来的窗口峰值 Wmax 附近。
  - **BBR 是「基于模型测量（Model-based）」的拥塞控制**：主动测量链路的两个物理参数——**瓶颈带宽 BtlBw（Bottleneck Bandwidth）**和**最小往返时延 RTprop（Round-trip propagation time）**，算出带宽时延积 **BDP = BtlBw × RTprop**，把发送速率（pacing_rate）和在途数据量（inflight）控制在「刚好填满管道但不把路由器队列塞满」的水平。
- **为什么 CUBIC 在跨洋/高延迟/弱网差**：
  1. **随机丢包误判**：跨洋光缆、无线 Wi-Fi/4G/5G 链路本身存在一定的物理随机丢包（例如 1%～3%），并非拥塞导致。CUBIC 一遇到随机丢包就把窗口砍 30%，窗口再也回不到能跑满高带宽大延迟管道的水平。计算跨洋 100Mbps 带宽 × 200ms RTT = 2.5MB 的 BDP，如果每十几秒丢一次包砍窗再按 RTT 缓慢爬升，大部分时间带宽都跑不满。
  2. **深队列高延迟（Bufferbloat）**：在有丢包才减速的机制下，CUBIC 每次运行都会把瓶颈队列填满，导致同链路实时交互流量排队延迟从几十 ms 飙升到几百上千 ms。
- **BBR 的优势与代价**：
  - 随机丢包在合理比例内不触发 BBR 猛降速，在丢包链路吞吐稳定；工作在「管道刚好满、队列基本空」的工作点，排队延迟低且稳定。
  - 局限：BBRv1 早期版本存在多流带宽不公平（大流挤占小流）与低缓冲瓶颈下偶尔排队冲高问题，因此演进出了 **BBRv2**（加入更完善的丢包与 ECN 响应、inflight 上限控制来改善多流公平性）。另外 BBR 运行在发送端，只需要服务端开启就能让服务端下行的吞吐受益，不要求客户端配合。

### 原理剖析
水管模型最能说明白：水管本身容积是 BDP（带宽 × 传播延迟），水管出口接着一个蓄水池（瓶颈路由器缓冲区）。CUBIC 的目标是把蓄水池灌满溢出（丢包）来探测容量上限，所以它稳定后永远工作在「水池满」状态，时延高且恢复慢。BBR 通过周期性短暂压降发送速率（ProbeRTT 阶段）排空蓄水池，测出没有排队时的真实物理最小延迟 RTprop；在正常发送阶段（ProbeBW）按 BtlBw 定速发送，把 inflight 控制在约 1.1～1.5 倍 BDP，让数据恰好无缝流满水管而不进入蓄水池排队。开启 BBR 推荐配合 \`fq\` 队列调度器实现精确按包间隔定速发送（pacing）。

### 代码示例
\`\`\`bash
# 查看当前拥塞控制算法与队列调度器
sysctl net.ipv4.tcp_congestion_control net.core.default_qdisc

# 检查内核支持的拥塞控制列表（需包含 bbr）
sysctl net.ipv4.tcp_available_congestion_control

# 切换为 fq + bbr（需 root 权限，重启后持久化写入 /etc/sysctl.d/99-bbr.conf）
sysctl -w net.core.default_qdisc=fq
sysctl -w net.ipv4.tcp_congestion_control=bbr

# 用 ss 观察单条连接的 RTT、拥塞窗口 cwnd、重传与发送速率
ss -ti dst 10.0.0.12
\`\`\`
`,
        relatedPointIds: ['net-tcp-udp'],
        relatedDocs: [
          { text: '拥塞控制 Reno / CUBIC / BBR 对比', link: '/cs-basics/network-deep#congestion-bbr' }
        ]
      },
      {
        id: 'cnd-05',
        question: 'VPN / 内网隧道环境下「ping 能通、小请求正常，但大文件传输或 HTTPS 握手卡死」，最可能是什么原因？怎么验证和解决？',
        tags: ['MTU', 'MSS', 'PMTUD', 'ICMP黑洞', 'MSS钳制'],
        difficulty: '进阶',
        answer: `### 参考答案
最典型根因是 **MTU 不匹配导致的 PMTUD 黑洞（Path MTU Discovery Blackhole）**：
- 普通以太网 MTU 是 1500 字节，TCP 握手时两端按本地网卡通告 MSS=1460。但 VPN/IPsec/GRE/WireGuard 隧道在原始 IP 包外面多套了一层隧道封装头，隧道实际可承载的 IP 包 MTU 降到了 **1420 或 1450** 左右。
- **TCP 握手协商 MSS 只看通信两端的本地配置，感知不到中间隧道更小的 MTU**。于是通信双方依然按 MSS=1460 发送满载 1500 字节的 IP 大包，且 TCP 包默认带 \`DF=1\`（禁止分片）位。
- 路径中间的隧道网关收到 1500 字节包发现超过出接口 MTU，又不能分片，只能丢弃并向发送方回送 **\`ICMP Fragmentation Needed\`（Type 3, Code 4，报文内携带建议 MTU）**。
- 如果路径上的防火墙或安全组配置了「一刀切禁止所有 ICMP」把这个 Type 3 Code 4 拦截了，发送方永远收不到降包通知，大包永远发不出、一直超时重传；而 ping 默认 64 字节小包和短接口请求远小于 MTU，所以一路畅通——这就是典型的「小包通、大包死」黑洞。

**验证方法**：
用禁止分片大包 ping 探测真实路径 MTU：\`ping -M do -s 1472 <目标IP>\`（Linux 参数，1472 是 ICMP 数据区字节数，加上 20 字节 IP 头 + 8 字节 ICMP 头正好等于 1500）。若 1472 不通，不断调小 \`-s\`（如 1452、1432、1400）二分测试，找到能通的最大载荷值 X，真实 PMTU = **X + 28**。同时用 \`tcpdump\` 抓大包重传与 ICMP 回程包确认。

**解决方案（按优先级）**：
1. **开启 TCP MSS 钳制（MSS Clamp，最彻底工程方案）**：在 VPN 网关或 Linux 出口上用 iptables mangle 表的 TCPMSS 模块，把经过隧道的 TCP SYN/SYN-ACK 握手包里的 MSS 选项值强制改写成安全值（如 \`--clamp-mss-to-pmtu\` 自动按出接口 MTU 计算，或显式 \`--set-mss 1350\`），两端握手阶段就约定小包，从源头避免发出超 MTU 大包。
2. **放行正确的 ICMP 报文**：防火墙不要写 \`deny icmp any any\` 全禁，精确放行 \`icmp type 3 code 4\`（Fragmentation Needed），让标准 PMTUD 正常工作；同时 Linux 网卡避免配置 \`net.ipv4.ip_no_pmtu_disc=1\` 之类关闭 PMTU 的参数。
3. **内核兜底探测**：开启 \`net.ipv4.tcp_mtu_probing = 1\`（连接发生黑洞重传时内核主动缩小 MSS 尝试），属于事后补救而非根治。

### 原理剖析
为什么 IP 分片（把 DF 设为 0 让中间路由器切片）不是通用解法？因为 TCP 强制设置 DF=1 正是为了触发 PMTUD 避免 IP 分片——IP 分片后任一小片丢失都导致整个原始数据报作废重传，且 NAT 和非首片（无端口信息）状态跟踪容易出错。PMTUD 本身依赖 ICMP 错误报文闭环反馈，而很多安全运维把「禁 ping」粗暴理解成禁所有 ICMP，意外斩断了 MTU 反馈链路。HTTPS 握手特别容易触发是因为它双方互传的证书链通常有好几 KB，远超 1500 字节，而小接口响应几百字节根本碰不到 MTU 上限。

### 代码示例
\`\`\`bash
# 1. 设置 DF=1 不分片探测路径 MTU（1472 + 28 = 1500）
ping -M do -s 1472 -c 3 10.0.0.20
ping -M do -s 1392 -c 3 10.0.0.20   # 若上面不通则逐步下调载荷大小

# 2. 抓包查看是否有持续重传的大包，以及 ICMP fragmentation needed 报文
timeout 15 tcpdump -i any -nn host 10.0.0.20 and \( tcp or icmp \)

# 3. Linux 网关/VPN 出口配置 TCP MSS 自动钳制（隧道场景核心修复命令）
iptables -t mangle -A FORWARD -p tcp --tcp-flags SYN,RST SYN -j TCPMSS --clamp-mss-to-pmtu

# 4. 开启 TCP 黑洞 MTU 主动探测兜底（0=禁用, 1=黑洞时开启, 2=总是开启）
sysctl -w net.ipv4.tcp_mtu_probing=1
\`\`\`
`,
        relatedPointIds: ['net-tcp-udp', 'linux-git-basic'],
        relatedDocs: [
          { text: 'MTU、MSS、IP 分片与 VPN 黑洞', link: '/cs-basics/network-deep#mtu-mss-pmtud' }
        ]
      },
      {
        id: 'cnd-06',
        question: 'epoll 的 LT 和 ET 有什么区别？ET 模式下为什么必须使用非阻塞 IO 并循环 read 直到返回 EAGAIN？',
        tags: ['epoll', 'LT与ET', 'EAGAIN', 'IO多路复用'],
        difficulty: '高频',
        answer: `### 参考答案
- **LT（Level Triggered，水平触发，epoll 默认模式）**：只要内核 socket 接收缓冲区里**还有没读完的数据**，下一次调用 \`epoll_wait\` 就会继续通知你这个 fd 可读。
- **ET（Edge Triggered，边缘触发，注册时指定 \`EPOLLET\`）**：只在 fd 状态发生**「无数据 → 有数据」的跳变边缘**通知一次。如果你收到通知后只读了部分数据、缓冲区里还剩数据，下次 \`epoll_wait\` **不会**再通知你，必须等对端发来新数据产生新的一次跳变才会再通知。
- **ET 必须非阻塞 + 循环读到 EAGAIN 的原因**：
  1. **为什么必须非阻塞（O_NONBLOCK）**：ET 的设计前提是一次性把当前就绪的数据全部读完。但你事先不知道缓冲区里有多少字节，只能靠循环 \`read\` 试探读到尽头。如果 socket 是阻塞的，当你把最后一点数据读完后，**循环里的下一次 \`read\` 会因为没数据而直接把当前工作线程挂起阻塞**！而这个 epoll 工作线程通常同时管理成千上万个连接，一个 fd 阻塞住，整个线程负责的所有连接全部饿死（典型的「慢连接拖死全局」事故）。
  2. **为什么必须循环读到 EAGAIN**：ET 不会提醒你「还剩多少没读」，所以收到一次事件就必须不停 \`read\`，直到 \`read\` 返回 \`-1\` 且 \`errno == EAGAIN\`（或 \`EWOULDBLOCK\`，在 Linux 中两者同值），这明确告诉你「内核接收缓冲区此刻已经彻底读空」。只有彻底读空，下次对端再发来新数据时才能产生干净的「空 → 非空」边缘触发下一次事件；否则缓冲区残留旧数据，这些旧数据可能永远等不到下一次事件而被饿死。

### 原理剖析
epoll 在内核中维护两个核心结构：**红黑树（rbtree）**存所有通过 \`epoll_ctl\` 注册的 fd（epitem 节点），**就绪链表（rdllist）**存当前已经就绪的 fd。当数据到达触发回调把 epitem 挂入就绪链表时，LT 模式只要缓冲区非空，在 \`epoll_wait\` 返回前还会检查并重新把未读空的节点挂回就绪链表尾部（继续通知）；而 ET 模式只在回调发生那一刻挂入一次，epoll_wait 摘走后就不再重复挂载。另外 LT 下可以每次少读一点控制公平性；ET 下为了极致性能（减少 epoll_wait 触发与 epoll_ctl 修改次数）必须配合非阻塞 IO 一次读干净，常配合 \`EPOLLONESHOT\` 防止多线程并发消费同一个连接导致数据乱序。

### 代码示例
\`\`\`c
#include <errno.h>
#include <unistd.h>
#include <fcntl.h>
#include <sys/epoll.h>

// 将文件描述符设为非阻塞模式
void set_nonblocking(int fd) {
    int flags = fcntl(fd, F_GETFL, 0);
    fcntl(fd, F_SETFL, flags | O_NONBLOCK);
}

// ET 模式下处理可读事件的标准模板
void handle_et_read(int fd) {
    char buf[4096];
    while (1) {
        ssize_t n = read(fd, buf, sizeof(buf));
        if (n > 0) {
            // 处理读到的 n 字节业务数据（注意 TCP 粘包分包解析）
            process_data(buf, n);
        } else if (n == 0) {
            // 对端发来 FIN 正常关闭连接：关闭 fd 并释放资源
            close(fd);
            break;
        } else {
            // n == -1：如果 errno == EAGAIN / EWOULDBLOCK 说明读干净了，退出循环
            if (errno == EAGAIN || errno == EWOULDBLOCK) {
                break;
            }
            if (errno == EINTR) {
                continue; // 被信号中断，继续读
            }
            // 其他真实错误（如 ECONNRESET 连接被重置）
            close(fd);
            break;
        }
    }
}
\`\`\`
`,
        relatedPointIds: ['java-io-nio', 'os-process-thread-memory'],
        relatedDocs: [
          { text: 'LT 与 ET 及 EAGAIN 铁律', link: '/cs-basics/os-linux-deep#io-syscall-epoll' }
        ]
      },
      {
        id: 'cnd-07',
        question: '什么是零拷贝（Zero-Copy）？对比传统 read+write、mmap+write、sendfile 各自需要多少次用户/内核态切换与数据拷贝（CPU 拷贝 vs DMA 拷贝）？',
        tags: ['零拷贝', 'sendfile', 'mmap', 'DMA', 'Page Cache'],
        difficulty: '高频',
        answer: `### 参考答案
- **先澄清概念**：「零拷贝」并不是物理上完全不需要搬运字节，而是**避免 CPU 参与用户态缓冲区与内核态缓冲区之间的数据拷贝**，并减少系统调用的用户态/内核态上下文切换次数。DMA（直接内存访问）是外设（磁盘、网卡）不占用 CPU 指令直接和内存搬运数据的方式。
- **以「从磁盘读文件并发送到网络 socket」为例，三方案对比如下**：

| 方案 | 用户/内核态切换次数 | 总拷贝次数 | CPU 拷贝次数 | DMA 拷贝次数 | 说明 |
| --- | --- | --- | --- | --- | --- |
| 传统 \`read\` + \`write\` | **4 次** | **4 次** | **2 次** | **2 次** | 内核 Page Cache → 用户 buf（CPU），用户 buf → socket 内核缓冲（CPU） |
| \`mmap\` + \`write\` | **4 次**（含 mmap 调用本身则为 4～6 次） | **3 次** | **2 次（内核内部）** 或按教材算 1 次 CPU + 1 次 DMA 映射 | **2 次** | mmap 建立虚拟内存到内核 Page Cache 的地址映射省掉了「内核→用户」那一次拷贝，数据无需拷到用户态；write 仍需把数据从 Page Cache 拷入 socket 缓冲区（或走 SG 直接引用页框） |
| \`sendfile\`（Linux 优化后，2.4+） | **2 次** | **2 次（SG-DMA 下）** / 普通内核拷贝为 3 次 | **0 次**（支持 scatter-gather DMA 时） | **2 次** | 一次系统调用在内核完成；Page Cache 页直接挂入 socket 发送缓冲区描述符，由支持 SG-DMA 的网卡直接读取 Page Cache 页发送到网络 |

补充 \`splice\`：通过内核管道传递**物理页引用（page 指针）而非拷贝数据**，用户/内核态切换 2 次、数据拷贝 2 次（仅 DMA），且比 sendfile 更通用（两端不局限「文件到 socket」，可 socket 到 socket 或文件到管道）。

**工程价值举例（Kafka 与 Nginx）**：Kafka Broker 消费消息持久化在磁盘 Page Cache 中，发送给消费者时直接调用 \`sendfile\` 把 Page Cache 的数据直发网卡，数据**完全绕过 JVM 堆内存**——既避免了把大量字节读进 Java 堆造成 GC 停顿，又省掉了用户态拷贝与切换，这是 Kafka 单机高吞吐的核心秘密之一。

### 原理剖析
传统 read+write 慢在两点：① 4 次特权级切换与系统调用开销（保存恢复寄存器、调度）；② 数据在用户态和内核态之间来回「倒手」纯粹浪费 CPU 总线带宽。sendfile 之所以高效，是因为它把「文件页 → socket 缓冲」的映射关系用文件描述符指针（\`skb_shinfo\` 的 frags 页引用数组）传递，让 DMA 控制器自己去物理内存指定页抓数据，CPU 只负责建立元数据关系完全不搬字节。局限是 sendfile 输出 socket 数据时无法在 CPU 侧方便地修改字节内容（如加密、压缩），所以 Kafka 如果开启端到端 SSL/TLS 加密，数据必须在用户态解密/加密或改用 KTLS（内核 TLS）才能兼顾零拷贝与加密。

### 代码示例
\`\`\`java
import java.io.RandomAccessFile;
import java.nio.channels.FileChannel;
import java.nio.channels.SocketChannel;

// Java NIO transferTo 底层在 Linux 上直接映射为 sendfile 系统调用（文件到 socket）
public class ZeroCopySend {
    public static long transfer(FileChannel fileChannel, long position, long count, SocketChannel socketChannel) throws Exception {
        // FileChannel.transferTo 在底层是直接调用 native sendfile(out_fd, in_fd, ...)
        long written = fileChannel.transferTo(position, count, socketChannel);
        return written;
    }

    public static void test() throws Exception {
        RandomAccessFile raf = new RandomAccessFile("/data/app.log", "r");
        FileChannel fc = raf.getChannel();
        // socketChannel 为已建立连接的 SocketChannel
        // transfer(fc, 0, fc.size(), socketChannel);
        System.out.println("文件大小: " + fc.size() + " 字节，可通过 transferTo 走零拷贝直发 socket");
    }
}
\`\`\`
`,
        relatedPointIds: ['java-io-nio', 'os-process-thread-memory'],
        relatedDocs: [
          { text: '零拷贝 mmap / sendfile / splice 对比', link: '/cs-basics/os-linux-deep#io-syscall-epoll' }
        ]
      },
      {
        id: 'cnd-08',
        question: '什么是 CPU 缓存伪共享（False Sharing）？它是怎么因 MESI 协议产生的？在 Java 中如何排查和解决？',
        tags: ['伪共享', 'False Sharing', 'MESI', '缓存行', '高并发'],
        difficulty: '进阶',
        answer: `### 参考答案
- **伪共享定义**：多核 CPU 中，两个（或多个）不同的线程分别频繁读写**逻辑上互不相关、但在物理内存地址上相邻且落在同一个缓存行（Cache Line，x86 通常 64 字节）内的两个变量**，导致它们的写操作互相干扰，把对方 CPU 核心缓存里的同一份缓存行副本频繁作废，性能急剧下降的现象。
- **MESI 协议成因链条**：
  1. CPU 读写内存的最小单位不是字节而是缓存行（64B），核心 1 的 L1 缓存中同时装着变量 A（字节 0～7）和变量 B（字节 8～15），这两个变量逻辑上分别归线程 1 和线程 2 使用。
  2. MESI 协议（Modified 已修改、Exclusive 独占、Shared 共享、Invalid 失效）规定：任何一个核心要**修改**共享缓存行里的任意字节，都必须先获得该缓存行的独占权（M 状态），并向其他核心发送 Invalid 广播使它们缓存的**整个 64 字节行**失效。
  3. 线程 1 在核心 1 改 A → 核心 2 上的缓存行失效；线程 2 在核心 2 改 B → 核心 1 刚缓存的缓存行又失效。结果每次修改都要跨核从 L3 或主存重新拉取并走缓存一致性仲裁（缓存行乒乓 Cache Line Ping-Pong），多核并行速度可能比单核串行慢数倍！
- **Java 典型触发场景**：多线程并发更新的 \`volatile long[]\` 相邻下标计数器、紧凑对象数组中相邻字段、Disruptor 环形队列的游标序号、自定义分片锁/分片计数器的相邻槽位。JDK 自带的 \`LongAdder\` 内部分段 Cell 类就标注了 \`@sun.misc.Contended\` 专门用来填充防假共享。
- **解决方案**：
  1. **字节填充（Padding）**：在热点变量前后各填充 7 个 long（共 56B）+ 对象头，把不同线程写的变量隔开到不同的 64B 缓存行。
  2. **注解方案**：使用 \`@jdk.internal.vm.annotation.Contended\`（或 JDK 8 的 \`sun.misc.Contended\`），普通应用代码启用需加 JVM 参数 \`-XX:-RestrictContended\`。
  3. **降低共享写频率**：优先使用线程本地变量 ThreadLocal 累积、最后再汇总，从根上消除多核写同一行；或使用 \`LongAdder\` 替代高竞争 \`AtomicLong\`。
- **排查手段**：Linux \`perf stat -e cache-misses,L1-dcache-load-misses,LLC-load-misses\` 观察缓存未命中率异常偏高，或 \`perf c2c record/report\`（Intel 机器专门检测 False Sharing 与 HITM 跨核缓存行失效的工具）。

### 原理剖析
为什么 MESI 以整个 64B 行为单位作废而不只作废修改的那 8 个字节？因为缓存标签（Tag）和状态位（MESI 状态机）是按行为单位管理和打标签的，硬件总线事务协议粒度就是缓存行，无法单独追踪一个行内的子字节归属。这也是 Java 对象内存布局（JOL 可查看）中字段重排序的影响：JVM 会按字段大小重排字段以减少空隙，两个本来分开声明的 volatile 字段可能被排在一起。

### 代码示例
\`\`\`java
// 使用 @Contended 消除伪共享（JDK 17 需 VM 参数 --add-exports java.base/jdk.internal.vm.annotation=ALL-UNNAMED）
import jdk.internal.vm.annotation.Contended;

public class CounterPaddingDemo {
    @Contended
    public static class PaddedSlot {
        public volatile long value; // 编译器/JVM 会自动在 value 前后插入填充空隙
    }

    // 传统手动 padding 写法（不依赖内部注解、跨 JDK 版本最稳定）：
    public static class ManualPaddedSlot {
        protected volatile long p0, p1, p2, p3, p4, p5, p6;
        public volatile long value; // 核心热字段，独占一个缓存行
        protected volatile long q0, q1, q2, q3, q4, q5, q6;
        // 可选读取方法防止 JIT 将未使用的填充字段优化掉
        public long sumPadding() { return p0 + p1 + p2 + p3 + p4 + p5 + p6 + q0 + q1 + q2 + q3 + q4 + q5 + q6; }
    }
}
\`\`\`
`,
        relatedPointIds: ['os-process-thread-memory'],
        relatedDocs: [
          { text: '多级缓存、伪共享与 MESI', link: '/cs-basics/os-linux-deep#cpu-cache-microarch' }
        ]
      },
      {
        id: 'cnd-09',
        question: 'Linux 内存不足时 OOM Killer 按什么规则选进程杀？oom_score_adj 怎么调整？容器里被 OOM Kill 和宿主机 OOM 有什么区别？',
        tags: ['OOM Killer', 'oom_score_adj', 'cgroup', '容器内存'],
        difficulty: '高频',
        answer: `### 参考答案
- **OOM Killer 选择规则**：当物理内存和 Swap 耗尽、内存回收（kswapd 和 direct reclaim）也挤不出足够可用页时，内核 OOM Killer 遍历所有可终止进程计算 **badness 评分**（大致等于该进程占用的物理内存页 RSS + swap 页 + 页表本身开销占系统总可分配内存的比例折算到 0～1000 分，root 拥有的进程有少量减分）。**得分最高（通常是当前吃内存最多的进程，如大内存 Redis 或 Java 进程）被发送 SIGKILL（信号 9）强杀**。SIGKILL 不可捕获不可忽略，所以进程没有机会执行 finally 块清理临时文件或优雅关闭，直接退出。
- **oom_score_adj 调整**：
  - 查看：\`cat /proc/<PID>/oom_score_adj\`（调整值，范围 -1000～1000）和 \`cat /proc/<PID>/oom_score\`（最终综合得分）。
  - 调整：\`echo -1000 > /proc/<PID>/oom_score_adj\` 设置「绝不优先杀」（如保护 sshd、核心数据库）；\`echo +500 > /proc/<PID>/oom_score_adj\` 设置「内存紧张优先拿它开刀」（如非核心离线脚本）。也可写 systemd 服务的 \`OOMScoreAdjust=-800\` 持久生效。
- **容器 OOM 与宿主机 OOM 的关键区别**：
  1. **触发条件不同**：宿主机 OOM 是**整机物理内存耗尽**；容器内 OOM 通常是**该容器自身使用的内存超出了 cgroup 内存限额（memory.limit_in_bytes / cgroup v2 memory.max）**，哪怕宿主机上还剩几十 GB 空闲内存，内核照样会触发 **cgroup OOM** 把容器内的进程杀掉！
  2. **受害者选择范围不同**：cgroup OOM 只在这个 cgroup 内部挑进程杀，**不受你针对宿主机配置的 oom_score_adj 绝对保护**（它是 cgroup 内相对分数比较）。
  3. **dmesg 特征不同**：宿主机 OOM 日志为 \`Out of memory: Killed process ...\`；cgroup OOM 日志为 **\`Memory cgroup out of memory: Killed process ...\`**（K8s 中 Pod 状态变为 \`OOMKilled\`，退出码 **137**）。
  4. **Java 经典踩坑**：JVM 如果没开启容器支持或没配 \`-Xmx\`，默认按**宿主机物理内存**的 1/4 计算最大堆（例如宿主机 64GB 算出 16GB 堆），而容器 cgroup 限额只给了 4GB——结果 Java 堆还没涨到 Xmx，容器内存先到 4GB，直接被 cgroup OOM SIGKILL 掉！JDK 8u191+ / 11+ 默认开启 \`UseContainerSupport\`，生产务必显式配 \`-XX:MaxRAMPercentage=75.0\` 或明确 \`-Xmx\`。

### 原理剖析
Java 进程的内存占用不等于 -Xmx：RSS = Java 堆 + Metaspace（元空间，存类元数据，动态代理生成类太多也会涨）+ 线程栈（默认每线程 1MB × 几千线程）+ DirectByteBuffer（堆外直接内存，Netty 大量使用）+ JIT CodeCache + glibc malloc 碎片。很多 OOM 事故是「堆配置明明只有 2GB，容器 4GB 怎么还被 OOM Kill」——答案就是堆外内存（Netty DirectByteBuffer 泄漏或 Metaspace 无限增长）把非堆内存吃爆了。

### 代码示例
\`\`\`bash
# 1. 查看 OOM 杀死记录，重点区分 Out of memory 与 Memory cgroup out of memory
dmesg -T | grep -i -E 'killed process|out of memory' | tail -n 20

# 2. 查看进程当前 oom 分数与调整值（假设 PID=1234）
cat /proc/1234/oom_score
cat /proc/1234/oom_score_adj
# 临时降低被杀优先级（-1000 为最高保护）
echo -500 > /proc/1234/oom_score_adj

# 3. 查看容器 cgroup v2 内存上限与当前使用量（字节）
cat /sys/fs/cgroup/memory.max
cat /sys/fs/cgroup/memory.current

# 4. Java 容器安全启动示例：限制堆为容器限额 75%，预留空间给 Metaspace 与 Direct Memory
java -XX:+UseContainerSupport -XX:MaxRAMPercentage=75.0 -XX:MaxDirectMemorySize=512m -jar app.jar
\`\`\`
`,
        relatedPointIds: ['os-process-thread-memory', 'linux-docker-deploy'],
        relatedDocs: [
          { text: '内存回收与 OOM Killer 评分', link: '/cs-basics/os-linux-deep#linux-memory' }
        ]
      },
      {
        id: 'cnd-10',
        question: '线上服务器 load average 高达 100，但 top 里 CPU 利用率只有 15%，如何定位？Java 进程 CPU 飙高 100% 又怎么定位到具体代码行？',
        tags: ['load average', 'D状态', 'CPU飙高', '性能排障', 'jstack'],
        difficulty: '高频',
        answer: `### 参考答案
**场景一：load average 高但 CPU 利用率低**
**原理**：Linux 的 load average 统计的是 **R 状态（正在运行或就绪等待 CPU 的进程/线程）+ D 状态（Uninterruptible Sleep，不可中断睡眠，通常是在等磁盘 IO、网络文件系统 NFS 响应、内核锁或驱动）** 的平均任务数量，**而不是纯 CPU 利用率**。
- **D 状态进程太多**：线程发起磁盘读写后进入 D 状态睡眠等待，既不消耗 CPU（所以 \`%id\` 空闲率很高），又被算入 load average。典型诱因：磁盘 IO 打满（云盘 IOPS 达瓶颈）、NFS 挂载服务端卡死/断网（NFS 默认 hard mount 会无限期 D 状态挂起）、交换分区 Swap 疯狂换入换出。
- **容器视角假象**：容器里 \`top\` 看到的 load average 是**宿主机全局**的，可能是同宿主机其他 Pod 打满导致的，本容器要看自己是否被 CPU 配额限流。

**定位步骤**：
1. \`top\` 按 \`1\` 展开每核看 \`wa\`（iowait 是否高）、\`si\`（软中断是否高）、\`st\`（steal 虚拟化被抢 CPU）；用 \`vmstat 1\` 看 \`b\` 列（阻塞队列长度，持续很大即印证 D 状态堆积）与 \`si/so\` 列（Swap 换入换出）。
2. 用 \`ps -eo pid,stat,wchan:30,comm | awk '$2 ~ /^D/'\` 把所有 D 状态进程及其内核阻塞函数（wchan）抓出来（例如卡在 \`nfs_* \` 就是 NFS，卡在 \`wait_on_page_bit\`/\`io_schedule\` 就是磁盘 IO）。
3. \`iostat -xz 1\` 看磁盘 \`await\`（平均 IO 耗时）和 \`aqu-sz\`（队列长度）是否飙高、\`%util\` 是否接近 100%；查 \`dmesg\` 有无 IO error 或存储超时。
4. 容器内再看 \`cat /sys/fs/cgroup/cpu.stat\` 的 \`nr_throttled\` 是否快速增长，判断是不是 CPU 配额限流导致大量线程在就绪队列排队。

**场景二：Java 进程 CPU 飙高 100% 五步定位**
1. \`top\` 找到吃满 CPU 的 Java 进程 PID（假设 12345）。
2. \`top -H -p 12345\` 或 \`ps -mp 12345 -o THREAD,tid,time\` 找到最耗 CPU 的具体线程 TID（假设 12399）。
3. \`printf "%x\\n" 12399\` 把十进制 TID 转为十六进制（假设得到 \`307f\`）。
4. \`jstack 12345 | grep -A 30 -i '307f'\` 查看该线程调用栈，多执行几次（间隔 2～3 秒抓 3～5 次）避免抓到偶然瞬间：
   - 若是业务线程 RUNNABLE 卡在固定业务代码 → 死循环、大正则回溯、序列化超大对象、循环里频繁字符串拼接。
   - 若大量 GC 线程占 CPU → \`jstat -gcutil 12345 1000\` 看 FGC 是否每秒增长、老年代回收后降不下来，属内存泄漏引发的频繁 Full GC。

### 原理剖析
iowait 高不高和 D 状态多不多并不完全等价：NFS 网络挂载卡死时任务处于 D 状态但磁盘本身没干活，所以 iowait 甚至可能显示为 0，load 却直线上升。另外 D 状态之所以叫「不可中断」，是因为内核正在执行修改文件系统元数据等关键临界区代码，为了避免进程被信号提前杀死留下损坏的数据结构，禁止信号中断它——这也解释了为什么 \`kill -9\` 都杀不掉 D 状态进程。

### 代码示例
\`\`\`bash
#!/bin/bash
# Java CPU 飙高自动一键定位脚本（用法：bash cpu_diag.sh <PID>）
PID=$1
if [ -z "$PID" ]; then
  echo "用法: bash cpu_diag.sh <java_pid>"; exit 1
fi

# 取该进程内 CPU 占用排名前 5 的线程十进制 TID
TOP_TIDS=$(top -b -n 1 -H -p "$PID" | awk 'NR>7 && $9>1.0 {print $1}' | head -n 5)
for TID in $TOP_TIDS; do
  HEX=$(printf '%x' "$TID")
  echo "===== 线程 TID=$TID (0x$HEX) ====="
  jstack "$PID" | grep -A 20 -i "nid=0x$HEX"
done

# 同时检查 GC 频率（每秒采样一次共 5 次，关注 FGC 与 YGC 增长）
jstat -gcutil "$PID" 1000 5
\`\`\`
`,
        relatedPointIds: ['os-process-thread-memory', 'linux-git-basic'],
        relatedDocs: [
          { text: 'USE 方法与 load 高 CPU 低排障', link: '/cs-basics/os-linux-deep#perf-troubleshooting' }
        ]
      }
    ]
  },
  {
    slug: 'cs-algorithm-plus',
    title: '算法进阶与手撕专题',
    category: 'cs-basics',
    description: '覆盖并查集、Kahn 拓扑、Dijkstra 堆优化与负权环、手写最小堆、01 与完全背包遍历顺序、编辑距离、KMP、差分与前缀和、位运算与异或技巧。',
    questions: [
      {
        id: 'cap-01',
        question: '并查集（Union-Find）的原理是什么？路径压缩和按秩合并分别优化了什么？如何用它快速解「冗余连接（无向图多一条成环的边）」？',
        tags: ['并查集', '路径压缩', '按秩合并', '连通分量'],
        difficulty: '高频',
        answer: `### 参考答案
- **核心原理**：并查集用数组 \`parent[i]\` 记录元素 i 的父节点，用一棵或多棵「森林」表示若干互不相交的集合。支持两个核心操作：
  - \`find(x)\`：沿父指针向上找到根节点（代表整个集合的编号），用于判断 \`find(a) == find(b)\`（两个元素是否在同一连通分量）。
  - \`union(x, y)\`：分别找 x 和 y 的根，把其中一个根挂到另一个根下，合并两个集合。
- **两个核心优化**：
  - **路径压缩**：查找根节点的过程中，把沿途节点的 \`parent\` 直接改指向根（或隔代指向祖父节点 \`parent[x] = parent[parent[x]]\`），把原本狭长的链式树压扁，大幅降低后续 \`find\` 的查找深度。
  - **按秩合并（或按大小合并）**：维护 \`rank[]\` 记录每棵树的深度，合并时**把深度浅的树挂到深度深的树下面**（如果合并的是两棵等高树，合并后新根深度才 +1）。防止把一棵高树挂到一个孤立单点下面导致树退化成链表。
  - **复杂度**：两者同时使用后，单次 \`find\` 或 \`union\` 的均摊时间复杂度为 **\`O(α(n))\`**（α 为反阿克曼函数，增长极慢，实际任何规模都 ≤ 4，面试口述「近乎 O(1) 常数」），空间复杂度 O(n)。
- **解「冗余连接（LC 684）」**：给定一个 n 个节点、n 条边的无向图（相当于一棵树上多了一条边形成单环），按输入顺序遍历每一条边 \`(u, v)\`：
  1. 先检查 \`find(u)\` 和 \`find(v)\` 是否相等（两点已经连通）；
  2. 若相等，说明这条边加进去会让已有的连通路径首尾相接成环——**直接返回这条边**（注意题目要求「如果有多种可能，返回最后输入的那条边」，顺序遍历返回首次遇到的合并失败边恰好满足）；
  3. 若不等，执行 \`union(u, v)\` 把两点连通。

### 原理剖析
为什么无向图「加边时两端已连通」等价于「成环」？因为两个点既然在同一连通分量里，图论定义保证了它们之间已经存在至少一条简单路径；此时再加入一条直接连接它们的新边，就形成了「原路径 + 新边」构成的闭环。这个判据时间近乎 O(1)，比每次加边跑一次 BFS/DFS（O(V+E)）快得多。注意并查集**只支持合并与查询连通性，不支持高效删除边或拆分集合**（带撤销并查集要离线逆序处理并放弃路径压缩保留按秩合并才能回滚）。

### 代码示例
\`\`\`java
public class RedundantConnection {
    static class UnionFind {
        private final int[] parent;
        private final int[] rank;
        UnionFind(int n) {
            parent = new int[n];
            rank = new int[n];
            for (int i = 0; i < n; i++) parent[i] = i;
        }
        int find(int x) {
            // 隔代路径压缩，避免递归栈溢出
            while (x != parent[x]) {
                parent[x] = parent[parent[x]];
                x = parent[x];
            }
            return x;
        }
        boolean union(int a, int b) {
            int ra = find(a), rb = find(b);
            if (ra == rb) return false; // 已在同一集合，加边必成环
            if (rank[ra] < rank[rb]) {
                parent[ra] = rb;
            } else if (rank[ra] > rank[rb]) {
                parent[rb] = ra;
            } else {
                parent[rb] = ra;
                rank[ra]++;
            }
            return true;
        }
    }

    public int[] findRedundantConnection(int[][] edges) {
        UnionFind uf = new UnionFind(edges.length + 1); // 节点编号 1..n，多开一位
        for (int[] e : edges) {
            if (!uf.union(e[0], e[1])) return e; // 合并失败即答案
        }
        return new int[0];
    }
}
\`\`\`
`,
        relatedPointIds: ['ds-tree-stack-queue', 'algo-two-pointer-dp'],
        relatedDocs: [
          { text: '并查集原理与模板', link: '/cs-basics/algorithm-advanced#graph-topology' }
        ]
      },
      {
        id: 'cap-02',
        question: 'Kahn 拓扑排序算法步骤是什么？如何用它判断有向图是否存在环、并输出字典序最小的拓扑序列？（对应 LeetCode 207/210）',
        tags: ['拓扑排序', 'Kahn算法', 'BFS', '有向无环图'],
        difficulty: '高频',
        answer: `### 参考答案
**Kahn 算法（BFS 入度剥离法）四个步骤**：
1. **建邻接表和入度数组**：根据有向边 \`u -> v\` 建 \`graph.get(u).add(v)\`，同时让 \`indegree[v]++\`。入度为 0 的节点表示没有任何前置依赖。
2. **入度为 0 的节点入队**：把所有 \`indegree[i] == 0\` 的节点全部放入队列（初始可执行集合）。
3. **BFS 剥离依赖**：循环从队列取节点 \`u\`，追加到结果列表 \`order\`；遍历 \`u\` 的所有后继节点 \`v\`，执行 \`indegree[v]--\`（去掉 \`u -> v\` 这条依赖约束），若减完后 \`indegree[v] == 0\` 说明它的所有前置依赖都已完成，入队。
4. **判环铁律**：循环结束后，检查 **\`order.size() == n\`（节点总数）**。若相等返回 \`order\`；若 **小于 n**，说明有一部分节点互相形成闭环，入度永远减不到 0 而从未入队，**有向图存在环，无法拓扑排序**（LC 207 返回 false，LC 210 返回空数组）。

**如何输出字典序最小的拓扑序列？**
把普通的 \`ArrayDeque\` 队列替换成**最小堆 \`PriorityQueue<Integer>\`**。每次循环从堆里弹出当前「所有可选任务（入度为 0）中编号最小的一个」执行。贪心性质保证：在任意时刻所有合法拓扑序的下一个位置中，选择当前可选的最小节点，得到的整体序列字典序一定最小。

### 原理剖析
拓扑排序只对有向无环图（DAG）存在。Kahn 算法本质是不断删除图中的「源点（入度为 0）」及其出边——删完所有当前源点后，新的源点（原先只依赖刚删掉那些点的节点）浮现出来继续删除。如果删到某一步图中还有边（还有节点入度 > 0）却再也找不到入度为 0 的点，这些剩余节点之间必然构成有向环。时间复杂度 **O(V + E)**（每个顶点入队一次 O(V)，每条边只被遍历一次 O(E)，若用优先队列则多一个 log V 因子为 O((V+E) log V)）；空间复杂度 O(V + E)（邻接表与入度数组）。

### 代码示例
\`\`\`java
import java.util.*;

public class KahnLexicographical {
    // 返回字典序最小的拓扑序列；若有环返回空列表
    public List<Integer> findSmallestOrder(int n, int[][] edges) {
        List<List<Integer>> graph = new ArrayList<>();
        int[] indegree = new int[n];
        for (int i = 0; i < n; i++) graph.add(new ArrayList<>());
        for (int[] e : edges) {
            int u = e[0], v = e[1]; // u -> v
            graph.get(u).add(v);
            indegree[v]++;
        }

        // 最小堆替换普通队列即可得到字典序最小的拓扑序
        PriorityQueue<Integer> pq = new PriorityQueue<>();
        for (int i = 0; i < n; i++) {
            if (indegree[i] == 0) pq.offer(i);
        }

        List<Integer> result = new ArrayList<>();
        while (!pq.isEmpty()) {
            int u = pq.poll();
            result.add(u);
            for (int v : graph.get(u)) {
                indegree[v]--;
                if (indegree[v] == 0) pq.offer(v);
            }
        }
        return result.size() == n ? result : Collections.emptyList();
    }
}
\`\`\`
`,
        relatedPointIds: ['ds-tree-stack-queue', 'algo-two-pointer-dp'],
        relatedDocs: [
          { text: 'Kahn 拓扑排序与字典序最小拓扑', link: '/cs-basics/algorithm-advanced#graph-topology' }
        ]
      },
      {
        id: 'cap-03',
        question: 'Dijkstra 最短路的原理与堆优化实现要点是什么？为什么有负权边时 Dijkstra 会失效，此时用什么算法检测负权环？',
        tags: ['Dijkstra', '最短路径', 'Bellman-Ford', '优先队列'],
        difficulty: '高频',
        answer: `### 参考答案
- **Dijkstra 核心思想（贪心 + 松弛）**：适用于**所有边权非负**的有向/无向图单源最短路。
  1. 维护 \`dist[]\` 数组记录源点 \`src\` 到各点的当前最短距离，初始全为 \`+∞\`，\`dist[src] = 0\`。
  2. 用最小堆（按距离排序）存放候选节点，每次弹出当前距离源点最近的未确定节点 \`u\`（一旦弹出，在边权非负前提下它的最短距离就已最终确定）。
  3. 遍历 \`u\` 的每条出边 \`u -> v\`（边权 w），尝试**松弛（Relaxation）**：如果 \`dist[u] + w < dist[v]\`，更新 \`dist[v]\` 并把新状态入堆。
- **堆优化复杂度与两个关键细节**：
  - 邻接表 + 最小堆时间复杂度 **\`O((V + E) log V)\`**（一般简写 \`O(E log V)\`），空间 O(V + E)；对比朴素 O(V²) 找最小值，稀疏大图优势巨大。
  - **细节 1（惰性删除）**：代码常不检查堆里重复入堆的旧状态，而是在 \`poll\` 出来时判断 \`if (当前弹出距离 > dist[u]) continue;\` 直接跳过过时条目，省去堆内查找修改键值的麻烦。
  - **细节 2（负距离溢出）**：dist 数组建议用 \`long\` 或初始化为 \`Integer.MAX_VALUE / 2\`，防止大数相加 \`dist[u] + w\` 整型溢出变成负数导致错误松弛！
- **为什么负权边会让 Dijkstra 失效**：
  Dijkstra 的贪心正确性依赖「当前离源点最近的节点，不可能再通过绕道其他更远的点并经过一条很便宜的边回到它而变得更近」。若有负权边，即使节点 \`u\` 当前距离是 5 已确定弹出，后面可能通过一条 \`-10\` 的负边绕回来使到达 \`u\` 的真实距离变成 3，而 Dijkstra 不回头重算已弹出节点，得出错误结果。
- **负权图与负权环检测用 Bellman-Ford**：
  Bellman-Ford 对**所有边执行 V - 1 轮全量松弛**（因为最短简单路径最多包含 V - 1 条边），允许负权边，复杂度 **O(V * E)**。第 V 轮再做一次检查：如果**仍有边能继续松弛使 dist[v] 变小**，说明存在**负权环**（可以无限绕圈把距离压到负无穷），返回告警。实用优化：如果某一轮没有任何边被松弛（提前收敛），直接 break 结束。

### 原理剖析
为什么 Bellman-Ford 只做 V-1 轮就够？反证法：如果最短路径包含 V 条或以上的边，在只有 V 个顶点的图里路径必然重复经过了某个顶点形成环；若图不含负权环，删掉这个正权或零权环后路径边数更少且距离不会变大。所以不含负权环时最短路径一定是边数 ≤ V-1 的简单路径，每轮全局松弛至少能确定「边数限制内」的最优距离。另外若求「中转不超过 K 站的最便宜航班（LC 787）」，实质就是最多经过 K+1 条边的最短路径——Bellman-Ford 只跑 K+1 轮松弛即可，但要注意每轮基于上一轮 dist 的**拷贝**更新，防止同一轮内连续松弛多条边超跳数。

### 代码示例
\`\`\`java
import java.util.*;

public class DijkstraDemo {
    public long[] shortestPaths(int n, List<int[]>[] adj, int src) {
        long[] dist = new long[n];
        Arrays.fill(dist, Long.MAX_VALUE);
        dist[src] = 0L;
        // 元素为 {节点编号, 当前已知最短距离}，按距离升序排列
        PriorityQueue<long[]> pq = new PriorityQueue<>(Comparator.comparingLong(x -> x[1]));
        pq.offer(new long[]{src, 0L});

        while (!pq.isEmpty()) {
            long[] cur = pq.poll();
            int u = (int) cur[0];
            long d = cur[1];
            if (d > dist[u]) continue; // 惰性删除：跳过堆里的过期记录
            for (int[] edge : adj[u]) {
                int v = edge[0];
                int w = edge[1];
                if (w < 0) throw new IllegalArgumentException("Dijkstra 不支持负权边，请改用 Bellman-Ford");
                if (dist[u] != Long.MAX_VALUE && d + w < dist[v]) {
                    dist[v] = d + w;
                    pq.offer(new long[]{v, dist[v]});
                }
            }
        }
        return dist;
    }
}
\`\`\`
`,
        relatedPointIds: ['algo-two-pointer-dp', 'ds-tree-stack-queue'],
        relatedDocs: [
          { text: 'Dijkstra 与 Bellman-Ford 对比', link: '/cs-basics/algorithm-advanced#graph-topology' }
        ]
      },
      {
        id: 'cap-04',
        question: '手写一个最小堆（支持 offer 和 poll），并说明为什么求海量数据「前 K 大」要用小顶堆而不是大顶堆？',
        tags: ['手写堆', 'siftUp', 'siftDown', 'TopK', '优先队列'],
        difficulty: '高频',
        answer: `### 参考答案
**手写最小堆核心逻辑**
底层用数组 \`heap[]\` 存储（下标从 0 开始），父子下标关系：节点 \`i\` 的左孩子为 \`2i+1\`、右孩子为 \`2i+2\`、父节点为 \`(i-1)/2\`。核心不变量：**任意父节点的值 ≤ 它的左右孩子值**（小顶堆）。
1. **插入 offer(val)（siftUp 上浮）**：新元素放到数组末尾（size 位置），然后不断拿它跟父节点比较：如果比父节点小，就把父节点值往下挪一格自己往上走，直到比父节点大或成为根节点。
2. **弹出 poll()（siftDown 下沉）**：根节点 \`heap[0]\` 是堆最小值，保存准备返回；把**数组最后一个元素** \`heap[size-1]\` 搬到根位置覆盖（size 减 1），然后从这个新根开始做下沉：每次找到它左右孩子中**较小的那一个**比较，如果当前值比更小孩子还大，就与更小孩子交换位置继续往下，直到比所有孩子都小或成为叶子为止。
3. 时间复杂度：插入和删除堆顶均为 **O(log n)**，查看堆顶 O(1)，建堆（自底向上 heapify）O(n)。

**求 TopK 大为什么用小顶堆？**
- 求 **N 个数中最大的 K 个**：维护一个**容量为 K 的小顶堆**，里面装的是「当前见过的最大的 K 个数」。此时**堆顶是这 K 个数里最小的那个（也就是入围 TopK 的最低分数线）**！每来一个新数，只要它比堆顶大，就把旧堆顶 \`poll\` 淘汰、把新数 \`offer\` 进去；比堆顶小直接丢弃。遍历完 N 个数后，堆里剩下的自然就是最大的 K 个。
- 如果错用大顶堆：堆顶是 K 个里最大的一个，你根本没法快速判断新进来的数能不能替换掉「堆里最小的那个数」（大顶堆找最小值得 O(K) 遍历），逻辑完全拧了。
- 复杂度：小顶堆方案时间 **O(N log K)**、空间 **O(K)**，可处理海量无法全装进内存的数据流；若要求全局排序则退化为 O(N log N)。求「前 K 小」则对称地使用**大顶堆**（最大值为门槛线）。

### 原理剖析
下沉时为什么要先挑「左右孩子中较小的那个」来交换？假设你把当前节点跟左孩子交换了，但右孩子其实比左孩子更小——交换后左子树位置变成了当前较大的旧值，右孩子位置依然是更小的值，但左孩子的子节点里可能有比右孩子更小的值，违反堆性质！只有跟「左右孩子中的最小者」交换，才能保证交换后这一层的值是三者（父 + 左 + 右）中的最小值，维持小顶堆局部有序性。

### 代码示例
\`\`\`java
public class HandwrittenMinHeap {
    private final int[] heap;
    private int size = 0;

    public HandwrittenMinHeap(int capacity) {
        this.heap = new int[capacity];
    }

    public void offer(int val) {
        if (size >= heap.length) throw new IllegalStateException("堆容量已满");
        int i = size++;
        while (i > 0) {
            int parent = (i - 1) / 2;
            if (heap[parent] <= val) break;
            heap[i] = heap[parent];
            i = parent;
        }
        heap[i] = val;
    }

    public int poll() {
        if (size == 0) throw new IllegalStateException("堆为空");
        int result = heap[0];
        int lastVal = heap[--size];
        if (size > 0) {
            int i = 0;
            while (true) {
                int left = 2 * i + 1;
                if (left >= size) break; // 没有左孩子即已是叶子节点
                int right = left + 1;
                int smallerChild = (right < size && heap[right] < heap[left]) ? right : left;
                if (lastVal <= heap[smallerChild]) break;
                heap[i] = heap[smallerChild];
                i = smallerChild;
            }
            heap[i] = lastVal;
        }
        return result;
    }
}
\`\`\`
`,
        relatedPointIds: ['ds-array-list-hash', 'algo-two-pointer-dp'],
        relatedDocs: [
          { text: '手写最小堆与 TopK', link: '/cs-basics/algorithm-advanced#heap-priority-queue' }
        ]
      },
      {
        id: 'cap-05',
        question: '动态规划背包问题中，01 背包一维优化时内层容量为什么必须倒序遍历，而完全背包为什么必须正序遍历？若求方案组合数与排列数外层循环又有什么区别？',
        tags: ['01背包', '完全背包', '动态规划', '遍历顺序'],
        difficulty: '高频',
        answer: `### 参考答案
设一维状态 \`dp[j]\` 表示容量为 \`j\` 的背包能获得的最大价值，转移方程均为 \`dp[j] = max(dp[j], dp[j - w] + v)\`：

1. **01 背包（每件物品最多选一次）——内层容量必须倒序（从大到小）**
   - 核心原因：我们要保证在计算本轮（第 i 件物品）的 \`dp[j]\` 时，所引用的 \`dp[j - w]\` 是**上一轮（只包含前 i-1 件物品）的旧值**。
   - 从大到小更新时，容量 \`j - w\` 比当前容量 \`j\` 小，**排在后面还没被本轮循环修改过**，因此它存的仍是「不含第 i 件物品」的历史状态。这样每件物品最多只会被加进去一次。
   - 如果正序遍历：先更新了小的 \`dp[j-w]\`（里面已经装入了第 i 件物品），接着计算大的 \`dp[j]\` 读到的就是刚更新过的 \`dp[j-w]\`，导致同一件物品在这一次循环里被重复选入多次！

2. **完全背包（每件物品可以无限次选）——内层容量必须正序（从小到大）**
   - 核心原因：完全背包恰恰需要读到「**本轮已经更新过、已经包含第 i 件物品**」的 \`dp[j-w]\`！这样 \`dp[j]\` 在已有若干件物品 i 的基础上再加一件物品 i，正好实现了「可无限重复选取」。

3. **进阶高频追问：求「组合数」还是「排列数」的外层循环顺序（如零钱兑换 II 与组合总和 IV）**
   - **外层物品、内层容量 → 求组合数（个数集合，不考虑先后顺序）**：例如 {1元, 2元} 和 {2元, 1元} 算同一种凑法。因为物品是固定顺序一个一个引入的，第 2 种面额不会回头排到第 1 种面额前面去，天然消除了顺序排列重复。
   - **外层容量、内层物品 → 求排列数（考虑硬币放置先后顺序）**：外层枚举目标金额 \`j\`，内层遍历所有可用硬币面额，分别累加「以硬币 i 结尾」的方案数 \`dp[j] += dp[j - coin[i]]\`，\`dp[1]+dp[2]\` 与 \`dp[2]+dp[1]\` 都能独立累加出来，所以 (1,2) 和 (2,1) 被统计为两种方案。

### 原理剖析
一维背包数组压缩本质上是在同一个数组里复用「二维 DP \`dp[i][j]\` 与 \`dp[i-1][j]\`」的空间。在二维 DP 视角下：01 背包的转移是 \`max(上一轮dp[j], 上一轮dp[j-w] + v)\`（左上、正上都来自 i-1 行）；完全背包的转移是 \`max(上一轮dp[j], 本轮dp[j-w] + v)\`（一个来自 i-1 行，另一个来自当前第 i 行的左侧已算格子）。一维循环正序读左边就是读「当前行」、倒序读左边就是读「上一行」——记住二维表格的这个图像，遍历顺序一辈子不会记反。

### 代码示例
\`\`\`java
public class KnapsackCompare {
    // 01 背包：内层容量倒序（每件物品只能用一次）
    public static int maxValue01(int[] w, int[] v, int W) {
        int[] dp = new int[W + 1];
        for (int i = 0; i < w.length; i++) {
            for (int j = W; j >= w[i]; j--) { // 倒序读旧值
                dp[j] = Math.max(dp[j], dp[j - w[i]] + v[i]);
            }
        }
        return dp[W];
    }

    // 完全背包：内层容量正序（每件物品无限用）
    public static int maxValueComplete(int[] w, int[] v, int W) {
        int[] dp = new int[W + 1];
        for (int i = 0; i < w.length; i++) {
            for (int j = w[i]; j <= W; j++) { // 正序读本轮新值
                dp[j] = Math.max(dp[j], dp[j - w[i]] + v[i]);
            }
        }
        return dp[W];
    }

    // 零钱兑换 II（组合数）：外层硬币种类，内层金额正序
    public static int change(int amount, int[] coins) {
        int[] dp = new int[amount + 1];
        dp[0] = 1;
        for (int c : coins) {
            for (int j = c; j <= amount; j++) {
                dp[j] += dp[j - c];
            }
        }
        return dp[amount];
    }

    // 组合总和 IV（排列数）：外层目标金额，内层遍历硬币
    public static int combinationSum4(int[] nums, int target) {
        int[] dp = new int[target + 1];
        dp[0] = 1;
        for (int j = 1; j <= target; j++) {
            for (int n : nums) {
                if (j >= n) dp[j] += dp[j - n];
            }
        }
        return dp[target];
    }
}
\`\`\`
`,
        relatedPointIds: ['algo-two-pointer-dp'],
        relatedDocs: [
          { text: '01 背包与完全背包遍历顺序', link: '/cs-basics/algorithm-advanced#dp-advanced' }
        ]
      },
      {
        id: 'cap-06',
        question: '编辑距离（Levenshtein Distance）的动态规划怎么推导？插入、删除、替换三种操作分别对应 dp 数组的哪个相邻状态？',
        tags: ['编辑距离', '动态规划', '字符串DP'],
        difficulty: '高频',
        answer: `### 参考答案
**状态定义**：\`dp[i][j]\` 表示把字符串 \`word1\` 的前 \`i\` 个字符（下标 0..i-1）转换成 \`word2\` 的前 \`j\` 个字符（下标 0..j-1）所需的**最少编辑步数**。

**边界初始化**（二维数组多开一行一列，下标 0 代表空串）：
- \`dp[i][0] = i\`：word1 前 i 个字符变成空串，需要**删除 i 次**。
- \`dp[0][j] = j\`：空串变成 word2 前 j 个字符，需要**插入 j 次**。

**状态转移（填表从左到右、从上到下）**：比较两个前缀的最后一个字符 \`word1[i-1]\` 与 \`word2[j-1]\`：
1. **末尾字符相等（\`==\`）**：不需要任何额外操作，直接继承不含这两个尾字符的子问题结果 → \`dp[i][j] = dp[i-1][j-1]\`。
2. **末尾字符不等（\`!=\`）**：取以下三种操作的最小代价再加 1：
   - **删除 word1 末尾字符**：对应 \`1 + dp[i - 1][j]\`（删掉 word1[i-1] 后，剩下前 i-1 个字符去匹配 word2 前 j 个字符）。
   - **在 word1 末尾插入一个字符（等于 word2 末尾字符）**：对应 \`1 + dp[i][j - 1]\`（在 word1 末尾补上一个和 word2 末尾一样的字符后，这个补上的字符和 word2 末尾就匹配消除了，剩下的任务是用原 word1 前 i 个字符去匹配 word2 的前 j-1 个字符）。
   - **替换 word1 末尾字符为 word2 末尾字符**：对应 \`1 + dp[i - 1][j - 1]\`（换掉之后两边末尾都匹配了，剩下前 i-1 对前 j-1 的子问题）。

时间复杂度 **O(m × n)**，空间复杂度 O(m × n)（可压缩为 **O(min(m, n))** 滚动数组）。

### 原理剖析
「为什么插入操作对应 \`dp[i][j-1]\` 而不是 \`dp[i-1][j-1]\`？」这是面试最容易写错的地方。插入操作的含义是「不动 word1 的现有字符，凭空往 word1 里塞一个和 word2 末尾一样的字符」，因为新塞的字符和 word2 末尾相等被抵消掉了，**word1 原来的 i 个字符一个都没被消耗**，所以还要拿完整的 word1 前 i 个字符去和剩下的 word2 前 j-1 个字符匹配！同理「删除 word1[i-1]」消耗了 word1 的一个字符但没消耗 word2 的任何字符（目标是把它删掉对齐更短的），所以是 \`dp[i-1][j]\`。DP 的本质是看**两个字符串各自还剩下多少字符未处理**。

### 代码示例
\`\`\`java
public class EditDistanceDemo {
    public int minDistance(String word1, String word2) {
        int m = word1.length(), n = word2.length();
        int[][] dp = new int[m + 1][n + 1];
        for (int i = 1; i <= m; i++) dp[i][0] = i;
        for (int j = 1; j <= n; j++) dp[0][j] = j;

        for (int i = 1; i <= m; i++) {
            for (int j = 1; j <= n; j++) {
                if (word1.charAt(i - 1) == word2.charAt(j - 1)) {
                    dp[i][j] = dp[i - 1][j - 1]; // 相等无需操作
                } else {
                    int del = dp[i - 1][j];      // 删除 word1[i-1]
                    int ins = dp[i][j - 1];      // 向 word1 插入 word2[j-1]
                    int rep = dp[i - 1][j - 1];  // 替换 word1[i-1]
                    dp[i][j] = Math.min(Math.min(del, ins), rep) + 1;
                }
            }
        }
        return dp[m][n];
    }

    public static void main(String[] args) {
        // horse -> ros：horse 删 h 得 orse，替换 o 位置? 实际 horse -> rorse(换h为r?不) 标准最优为 3 步
        System.out.println(new EditDistanceDemo().minDistance("horse", "ros")); // 输出 3
        System.out.println(new EditDistanceDemo().minDistance("intention", "execution")); // 输出 5
    }
}
\`\`\`
`,
        relatedPointIds: ['algo-two-pointer-dp'],
        relatedDocs: [
          { text: 'LCS 与编辑距离推导', link: '/cs-basics/algorithm-advanced#dp-advanced' }
        ]
      },
      {
        id: 'cap-07',
        question: 'KMP 算法为什么能把字符串匹配复杂度降到 O(n+m)？next 数组怎么理解、怎么构建？主串指针在什么情况下会回退？',
        tags: ['KMP', 'next数组', '字符串匹配'],
        difficulty: '高频',
        answer: `### 参考答案
- **KMP 核心突破（时间 O(n + m)）**：暴力匹配在失配时主串指针 i 要回退到上次起点的下一位（i - j + 1），遇到 \`"aaaa...aaab"\` 匹配 \`"aaaab"\` 这种强重复串会退化到 O(n*m)。KMP 之所以能把总时间压到 **O(n + m)**，是因为**主串指针 i 永远只增不减、绝不回退**！失配时只把模式串指针 j 向左回跳（相当于模式串向右滑动），利用模式串自身内部的重复结构跳过那些「必然不可能匹配」的位置。因为 i 最多走 n 步，而 j 回跳的总次数也不会超过 j 增长的总次数（不超过 n 或 m），整体严格线性。
- **next 数组的定义（前缀函数）**：\`next[j]\`（此处采用 next[j] 对应模式串子串 \`p[0..j]\`、含下标 j 的长度为 j+1 的前缀的定义）表示子串 \`p[0..j]\` 的**最长相等「真前缀」和「真后缀」的长度**（真前缀/真后缀指不能等于整个子串本身）。例如 \`"abab"\` 的最长公共真前后缀是 \`"ab"\`，长度为 2，所以对应 \`next[3] = 2\`。
- **主串匹配时怎么回跳 j**：
  当 \`s.charAt(i) != p.charAt(j)\`（且 \`j > 0\`）时，说明前 j 个字符（\`p[0..j-1]\`）是匹配成功的！这 j 个字符中最长相等真前后缀长度为 \`next[j - 1]\`，意味着**模式串开头的那 \`next[j-1]\` 个字符和已匹配段末尾的 \`next[j-1]\` 个字符完全一样**！于是直接让 \`j = next[j - 1]\`（把模式串向右滑，让前缀对齐刚才已匹配的后缀），继续拿当前 \`s[i]\` 跟新的 \`p[j]\` 比较。如果 \`j == 0\` 还失配，说明第一个字符都对不上，此时才让主串指针 \`i++\` 往前走。
- **「主串指针在什么情况下回退」的标准答案**：**在标准 KMP 中主串指针 i 任何情况下都不会回退！** 唯一前进受阻的情况是 \`j == 0\` 且 \`s[i] != p[0]\` 时执行 \`i++\` 前进到下一位；回退的只有模式串指针 j。

### 原理剖析
为什么回跳到 \`next[j-1]\` 是安全的（不会漏掉正确匹配）？假设已匹配的 j 个字符末尾段在模式串里能与主串当前窗口对齐的其他长度存在，那么必然要求「模式串的某个前缀」等于「这 j 个字符的某个后缀」。如果某个对齐位置的前缀长度 L 比最长相等真前后缀 \`next[j-1]\` 还短却满足条件，在求 next 数组的过程中我们会通过 \`j = next[j - 1]\` 逐次尝试所有更短的公共前后缀——它本质上是在遍历「所有可能让模式串前缀与后缀重合的候选长度」，第一个不匹配的候选长度被跳过是数学上严格保证无需再检查的位置。

### 代码示例
\`\`\`java
public class KmpFull {
    public static int[] buildNext(String p) {
        int m = p.length();
        int[] next = new int[m]; // next[i] 对应前缀 p[0..i]
        int j = 0; // 已匹配的最长公共前后缀长度
        for (int i = 1; i < m; i++) {
            while (j > 0 && p.charAt(i) != p.charAt(j)) {
                j = next[j - 1]; // 用较短的公共前缀继续尝试
            }
            if (p.charAt(i) == p.charAt(j)) {
                j++;
            }
            next[i] = j;
        }
        return next;
    }

    public static int kmpSearch(String text, String pattern) {
        if (pattern.isEmpty()) return 0;
        int[] next = buildNext(pattern);
        int j = 0;
        for (int i = 0; i < text.length(); i++) { // 主串指针 i 全程只增不减
            while (j > 0 && text.charAt(i) != pattern.charAt(j)) {
                j = next[j - 1];
            }
            if (text.charAt(i) == pattern.charAt(j)) j++;
            if (j == pattern.length()) return i - pattern.length() + 1;
        }
        return -1;
    }

    public static void main(String[] args) {
        System.out.println(java.util.Arrays.toString(buildNext("ababaca"))); // [0, 0, 1, 2, 3, 0, 1]
        System.out.println(kmpSearch("ababcababacabc", "ababaca")); // 输出 5
    }
}
\`\`\`
`,
        relatedPointIds: ['algo-two-pointer-dp'],
        relatedDocs: [
          { text: 'KMP next 数组原理与手写', link: '/cs-basics/algorithm-advanced#kmp-rolling-hash' }
        ]
      },
      {
        id: 'cap-08',
        question: '一维差分数组和前缀和分别适合什么场景？给出航班预订统计（LC 1109）的差分数组解法，并说明差分数组为什么区间更新是 O(1)？',
        tags: ['差分数组', '前缀和', '区间更新'],
        difficulty: '高频',
        answer: `### 参考答案
- **适用场景区别（一句话区分）**：
  - **前缀和（Prefix Sum）**：适合**原数组元素不变、需要频繁进行区间查询**（如查 \`[l, r]\` 区间和）的场景。构建 O(n)，单次区间查询 **O(1)**（\`pre[r+1] - pre[l]\`）。
  - **差分数组（Difference Array）**：适合**需要频繁对原数组的某个连续区间 \`[l, r]\` 统一加减一个值（批量区间修改）、最后一次性还原完整数组**的场景。单次区间修改 **O(1)**，最后还原数组做一次前缀和累加 O(n)。（如果区间修改和单点查询交替高频出现且规模很大，才需要引入树状数组或线段树，普通差分仅用于「离线最后汇总」。）
- **差分数组定义**：原数组为 \`nums\`（长 n），定义差分数组 \`diff[i] = nums[i] - nums[i-1]\`（其中 \`nums[-1]\` 视为 0，即 \`diff[0] = nums[0]\`）。
- **为什么区间 \`[l, r]\` 加 v 只需 O(1)**：对差分数组只做两步：
  1. \`diff[l] += v\`（从下标 l 开始，每个元素的值都增加了 v）；
  2. 如果 \`r + 1 < n\`，执行 \`diff[r + 1] -= v\`（从终点后一格 r+1 开始把多出来的 v 减掉，抵消影响范围，保证区间外位置不变）。
  还原时执行前缀和累加 \`nums[i] = nums[i-1] + diff[i]\`（或 \`sum += diff[i]\`），在 \`[l, r]\` 区间内每个位置都加上了 \`+v\`，到 \`r+1\` 时 \`+v\` 与 \`-v\` 抵消恢复原始累加轨迹！
- **LC 1109 航班预订统计映射**：每条预订记录 \`[first, last, seats]\` 给闭区间 \`[first-1, last-1]\`（转为从 0 开始的下标）的座位占用统一加 \`seats\`。利用长度为 \`n + 1\` 的差分数组直接无脑写 \`diff[first-1] += seats; diff[last] -= seats;\`（因为 \`last <= n\`，而数组长度开到 \`n+1\`，\`diff[last]\` 下标最大为 n 绝不越界，省去 if 判断！），最后累加得到每个航班的总座位数。

### 原理剖析
差分数组的核心思想是把「对区间整体加一个标量」转化为「对边界点做两个点修改」：修改区间的左端点和右端点之外的临界点，把改变量的传播交给事后统一的前缀和扫描去扩散。因此 m 次区间修改只需 **2m 次数组单点赋值（O(m)）**，避免了朴素做法每次 for 循环遍历区间导致 O(n*m) 超时；最后只做一次 O(n) 扫描还原，总复杂度 **O(n + m)**。二维矩阵如果频繁区间加同样可用二维差分（在矩形四角做 \`+v, -v, -v, +v\` 四次差分更新）。

### 代码示例
\`\`\`java
public class FlightBookDiff {
    // bookings: [firstFlight, lastFlight, seats]，航班编号从 1 到 n（闭区间）
    public static int[] corpFlightBookings(int[][] bookings, int n) {
        // 多开 1 位空间到 n，消除 r+1 越界的 if 判断
        int[] diff = new int[n + 1];

        for (int[] b : bookings) {
            int l = b[0] - 1; // 转为 0 基下标起点
            int rPlus1 = b[1]; // 终点 r = b[1]-1，终点后一位就是 b[1]
            diff[l] += b[2];
            diff[rPlus1] -= b[2];
        }

        int[] result = new int[n];
        int sum = 0;
        for (int i = 0; i < n; i++) {
            sum += diff[i]; // 前缀和累加还原原数组
            result[i] = sum;
        }
        return result;
    }

    public static void main(String[] args) {
        int[][] bookings = {{1, 2, 10}, {2, 3, 20}, {2, 5, 25}};
        System.out.println(java.util.Arrays.toString(corpFlightBookings(bookings, 5)));
        // 输出 [10, 55, 45, 25, 25]
    }
}
\`\`\`
`,
        relatedPointIds: ['ds-array-list-hash', 'algo-two-pointer-dp'],
        relatedDocs: [
          { text: '一维差分与二维前缀和', link: '/cs-basics/algorithm-advanced#interval-diff-prefix' }
        ]
      },
      {
        id: 'cap-09',
        question: '位运算中异或（^）有哪些经典解题套路？为什么 n & (n - 1) 能去掉最低位的 1？布隆过滤器的位数组为什么有误判率且不支持直接删除？',
        tags: ['位运算', '异或', 'lowbit', '布隆过滤器'],
        difficulty: '基础',
        answer: `### 参考答案
**异或（XOR）三大性质与套路**
异或运算定义：相同位得 0，不同位得 1（二进制无进位加法）。性质：满足交换律、结合律，且 \`a ^ a = 0\`、\`a ^ 0 = a\`。
1. **找只出现一次的数（LC 136，其他均出现两次）**：把数组所有元素从头到尾异或一遍，所有出现两次的数两两结合成 \`a ^ a = 0\` 抵消，最终剩下的就是只出现一次的数。时间 O(n)、额外空间 **O(1)**（不需要哈希表）。
2. **交换两个变量（炫技/无临时变量）**：\`a ^= b; b ^= a; a ^= b;\`（注意 \`a\` 与 \`b\` 引用同一内存地址时会被清零，工程代码不推荐，用普通变量交换可读性更好）。
3. **不用加减法求两数之和 / 判断奇偶**：\`n & 1\` 判断奇偶（奇数最低位是 1），二进制加法的无进位和是 \`a ^ b\`、进位是 \`(a & b) << 1\`。
4. **状态压缩 DP（State Compression DP）**：用整数的第 \`i\` 位表示第 \`i\` 个物品「选没选」，通过 \`mask ^ (1 << i)\` 翻转某一位状态，用于 n ≤ 20 的小规模 TSP、棋盘覆盖等。

**n & (n - 1) 为什么能消掉最低位的 1？**
设 \`n\` 的二进制最低位 1 在第 \`k\` 位（形如 \`...1 0...0\`，k 后面全是 0）。那么 \`n - 1\` 发生时会产生借位：第 k 位的 1 变成 0，而它后面原本的 k 个 0 全部变成 1（变成 \`...0 1...1\`）。再用 \`n & (n - 1)\` 按位与：高位公共部分保留不变，第 k 位 \`1 & 0 = 0\` 被抹掉，第 k 位以下的部分 \`0 & 1 = 0\` 也全变成 0！循环执行 \`n &= (n - 1)\` 直到 n=0 所需的次数就等于二进制里 1 的个数（汉明重量，LC 191）。另外 \`n & (-n)\`（补码定义）叫 **lowbit**，可提取最低位那个 1 本身的数值，是树状数组的核心公式。

**布隆过滤器（Bloom Filter）原理与两个局限**
结构：一个长度为 m 的**二进制位数组（全是 0）+ k 个不同的哈希函数**。
- **写入元素 x**：用 k 个哈希函数算出 k 个数组下标，把这 k 个位置的 bit 都置为 1。
- **查询元素 x**：算出这 k 个位置，检查是否**全部为 1**。如果有任何一位是 0，**x 一定不在集合里（零漏判）**；如果全是 1，x 只是**「可能存在」**。
- **为什么有误判（False Positive）**：因为哈希函数会发生**碰撞**——别的 N 个不同元素写入时可能恰好把你这个元素对应的 k 个 bit 位置也全占成了 1。所以你查询一个从未加入过的元素时，也可能查出「所有位都是 1」的假象。元素装得越满、哈希函数越少，误判率越高；位数组长度 m 和哈希个数 k 需按预期容量和容忍误判率设计。
- **为什么不能直接删除元素（把 1 改回 0）**：因为其他已经加入的元素很可能**共享了其中某几个 bit 位**！你把某一个 bit 位置 0，可能导致其他正常存在的元素在查询时该位变成 0，从而出现**漏报（把真实存在的元素判成不存在）**——这违背了布隆过滤器「绝不漏判」的基本承诺！要支持删除需改用**计数布隆过滤器**（每个槽位存一个小整数计数器，写入 +1、删除 -1、查询检查计数器 > 0），但内存开销也会变大。

### 原理剖析
在 Redis 缓存穿透防护场景中，布隆过滤器正好利用了它「绝不漏判、允许少量误判」的特性：把数据库所有存在的 ID 放进布隆过滤器，请求先查过滤器——过滤器说「不存在」就直接拦截返回（挡住 99% 以上的恶意不存在 ID 穿透到数据库的请求，省内存省数据库压力）；过滤器说「可能存在」再回源查 Redis/数据库确认，少量误判请求落到数据库完全可以接受。位数组本身可用 \`long[]\` 或 \`byte[]\` 紧凑存储，1 亿个 bit 仅占约 **12MB** 内存。

### 代码示例
\`\`\`java
import java.util.BitSet;

public class BitAndBloomDemo {
    // 找唯一出现一次的数
    public static int singleNumber(int[] nums) {
        int ans = 0;
        for (int n : nums) ans ^= n;
        return ans;
    }

    // 统计二进制中 1 的个数
    public static int hammingWeight(int n) {
        int count = 0;
        while (n != 0) {
            n &= (n - 1); // 每次消去最低位的 1
            count++;
        }
        return count;
    }

    // 简易布隆过滤器（演示 k=3 个哈希种子）
    static class SimpleBloomFilter {
        private final BitSet bits = new BitSet(1024 * 1024);
        private static final int[] SEEDS = {31, 131, 313};

        public void add(String key) {
            for (int seed : SEEDS) {
                int idx = Math.floorMod(hash(key, seed), bits.size());
                bits.set(idx);
            }
        }

        public boolean mightContain(String key) {
            for (int seed : SEEDS) {
                int idx = Math.floorMod(hash(key, seed), bits.size());
                if (!bits.get(idx)) return false; // 有 0 则绝对不存在
            }
            return true; // 全为 1 则可能存在
        }

        private int hash(String key, int seed) {
            int h = seed;
            for (int i = 0; i < key.length(); i++) h = 31 * h + key.charAt(i);
            return h;
        }
    }
}
\`\`\`
`,
        relatedPointIds: ['ds-array-list-hash'],
        relatedDocs: [
          { text: '位运算技巧与布隆过滤器', link: '/cs-basics/algorithm-advanced#bit-manipulation' }
        ]
      },
      {
        id: 'cap-10',
        question: '最长递增子序列（LIS）如何用贪心 + 二分做到 O(n log n)？为什么普通 O(n²) DP 的大数组数据规模下会超时，维护的 tails 数组是真实的 LIS 吗？',
        tags: ['最长递增子序列', 'LIS', '二分查找', '贪心'],
        difficulty: '进阶',
        answer: `### 参考答案
- **LIS 定义**：求原数组 \`nums\` 中严格递增（若题目允许非严格递减则允许等于）且下标递增的最长子序列长度（子序列不要求元素连续，但要求相对先后顺序不变）。例如 \`[10, 9, 2, 5, 3, 7, 101, 18]\` 的 LIS 是 \`[2, 3, 7, 18]\` 或 \`[2, 5, 7, 18]\`，长度为 4。
- **为什么 O(n²) 会超时**：朴素 DP 定义 \`dp[i]\` 为「以 \`nums[i]\` 结尾的最长递增子序列长度」，状态转移为 \`dp[i] = max(dp[j] + 1)\`（遍历所有 \`j < i\` 且 \`nums[j] < nums[i]\`），外层 i 和内层 j 两重循环时间 O(n²)。当 n = 10⁵（十万级数据，对应 LC 300 进阶要求）时计算量达 10¹⁰ 级别，必定超时；O(n log n) 只有约 1.7 × 10⁶ 次基本比较操作，毫秒级跑完。
- **贪心 + 二分 O(n log n) 解法（维护 tails 数组）**：
  - 定义数组 \`tails\`，其中 **\`tails[k]\` 表示「当前长度为 k+1 的递增子序列的最小结尾值」**。例如长度为 1 的最小结尾是 tails[0]，长度为 2 的最小结尾是 tails[1]。
  - **不变量：tails 数组是严格单调递增的**（长度更长的子序列结尾一定比长度短的同尾大，所以最小结尾之间也严格递增）。
  - 依次遍历每个元素 \`x\`：
    1. 在 \`tails\` 中用**二分查找第一个 \`>= x\` 的下标 \`pos\`**。
    2. 若找不到（所有已有最小结尾都比 x 小），说明 x 可以接在当前最长递增序列末尾创造新长度 → **尾部追加 \`tails.add(x)\`**。
    3. 否则执行 **\`tails.set(pos, x)\`** 替换该位置。含义：我们用更小的结尾 x 刷新了「长度为 pos+1 的子序列」的最低门槛记录，接下来后面的新元素更容易接在它后面形成更长递增序列。
  - 遍历结束后 **\`tails.size()\` 就是 LIS 的长度**。
- **「tails 数组本身是真实 LIS 吗？」——不一定！**
  因为我们在替换中间某个位置（例如把 \`tails[pos]\` 从 8 换成 4）时，并没有同步修改 \`tails\` 中排在它后面的元素（后面那些元素是在基于旧的 8 构造出来的序列上接的，并不是接在新的 4 后面的真实连续子序列）。因此 \`tails\` 只是「各个长度下的最优门槛记录表」，其**长度精确等于真实 LIS 长度**，但其内容按顺序拼出来不一定是原数组中一个合法子序列！若题目要求输出具体的某一个 LIS 序列，需退回 O(n²) DP 记录前驱下标 parent[] 回溯，或另存元素对应长度层级的索引链表维护。

### 原理剖析
贪心选择的正确性依赖**「同长度下结尾越小越优」的支配关系**：假设序列 A（结尾为 4，长度 2）和序列 B（结尾为 8，长度 2），对于后面来的任何一个元素 x，只要 x 能接在 B 后面（x > 8），那么 x 一定也能接在 A 后面（x > 8 > 4）；反之 x 能接在 A 后面（比如 x=5）时却未必能接在 B 后面！因此「同样长度的递增子序列，用更小的结尾替代更大的结尾」**只会增加未来的可选空间、绝不会损失最优解**，所以替换 tails[pos] 是严格保持最优性的贪心决策。

### 代码示例
\`\`\`java
import java.util.ArrayList;
import java.util.List;

public class LisBinarySearch {
    public static int lengthOfLIS(int[] nums) {
        List<Integer> tails = new ArrayList<>();
        for (int x : nums) {
            int left = 0, right = tails.size() - 1;
            // 标准 lower_bound：找第一个 >= x 的下标
            while (left <= right) {
                int mid = left + ((right - left) >>> 1);
                if (tails.get(mid) >= x) {
                    right = mid - 1;
                } else {
                    left = mid + 1;
                }
            }
            // 循环结束时 left 就是第一个 >= x 的位置（找不到则为 tails.size()）
            if (left == tails.size()) {
                tails.add(x);
            } else {
                tails.set(left, x);
            }
        }
        return tails.size();
    }

    public static void main(String[] args) {
        int[] nums = {10, 9, 2, 5, 3, 7, 101, 18};
        System.out.println(lengthOfLIS(nums)); // 输出 4
    }
}
\`\`\`
`,
        relatedPointIds: ['algo-two-pointer-dp'],
        relatedDocs: [
          { text: 'LIS 贪心二分 O(n log n)', link: '/cs-basics/algorithm-advanced#dp-advanced' }
        ]
      }
    ]
  }
];
