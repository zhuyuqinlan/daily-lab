---
title: 操作系统、网络与 Linux / Git / Docker
updated: '2026-12-29'
description: 进程线程、死锁、虚拟内存、TCP/UDP、HTTP/HTTPS/TLS、Linux 排查命令、Git 分支协作、Docker 与 Nginx 反向代理。
---

# 操作系统、网络与 Linux / Git / Docker

本篇把面试最高频的操作系统与网络核心概念，以及后端日常部署运维工具链浓缩在一起。

## 操作系统核心 {#操作系统核心}

### 进程与线程

- **进程（Process）**：资源分配的基本单位（每个进程有独立的虚拟地址空间、文件描述符表、堆内存空间）。两个进程默认相互隔离，一个崩了通常不影响另一个。
- **线程（Thread）**：CPU 调度的基本单位，同一进程内多个线程共享进程的堆、方法区和文件句柄，每个线程只拥有独立的程序计数器 PC、虚拟机栈和本地方法栈（这也解释了为什么 Java 中需要 `volatile` 和 `synchronized` 来协调线程共享内存）。
- **通信方式（IPC）**：进程间用管道（Pipe）、命名管道（FIFO）、消息队列、共享内存（最快，因为不用拷贝到内核缓冲区，但要加同步锁）、Socket 网络套接字、信号（Signal）。线程间直接共享堆内存对象加锁通信，或用 `wait/notify`、`BlockingQueue`、Condition 协作。
- **用户态与内核态**：CPU 特权级别隔离。读文件、发网络包（`send`/`recv`）、创建线程等操作需要从用户态陷入（trap）内核态，由操作系统内核执行后返回。BIO 一次读写可能伴随多次上下文切换（Context Switch，需保存寄存器、PC、栈指针现场），所以高并发下追求减少切换次数（NIO epoll）。

### 进程状态、调度与死锁

进程经典五状态：新建 → 就绪（Ready，万事俱备只欠 CPU）→ 运行（Running）→ 阻塞（Blocked/Waiting，等 IO 或锁）→ 终止。注意 **就绪 ≠ 阻塞**：时间片用完被抢占回就绪态，而等网络数据没回来进阻塞态。

**死锁产生的四个必要条件（缺一不可）**：
1. **互斥条件**：资源同一时刻只能被一个进程/线程占用（如一把锁）。
2. **请求并保持（持有并等待）**：持有至少一个资源的同时又在请求被其他线程持有的新资源。
3. **不可剥夺条件**：别人已经持有的资源不能被强行抢走，只能等对方主动释放。
4. **循环等待条件**：存在一组线程 T1→T2→T3→T1 首尾相接的环形等待链（A 拿锁 1 等锁 2，B 拿锁 2 等锁 1）。

**破坏死锁与排查**：破坏其中任意一个条件即可预防（工程上最常用的是破坏循环等待——**所有线程按固定全局顺序加锁**，例如规定先锁 userA 再锁 userB，按 ID 大小顺序加锁）；破坏持有并等待可一次性申请所有资源；避免死锁也可用银行家算法（Dijkstra，预先估算资源需求上限判断分配后系统是否仍处于安全状态）。Java 死锁排查：`jps` 找进程 PID → `jstack <PID>` 直接在输出里搜 `Found one Java-level deadlock`，它会明确告诉你两个线程分别在哪个类哪一行持有和等待哪个锁。

### 内存管理与虚拟内存

- **为什么需要虚拟内存**：让每个进程都看到自己独占的连续 4GB（32 位示意）地址空间，隔离安全（进程 A 不能随意读写进程 B 内存）+ 解决物理内存碎片 + 逻辑内存可大于物理内存（通过磁盘 Swap 交换）。
- **分页机制（Paging）**：虚拟地址分为「页号（VPN）+ 页内偏移」，通过页表（Page Table）映射到物理内存的「页框号（PFN）+ 偏移」。加速地址翻译的硬件缓存是 **TLB（快表）**（TLB 命中直接出物理页框，省去多级页表遍历内存）。缺页中断（Page Fault）指访问的页不在物理内存而在磁盘 Swap 中，OS 需把它调入内存。
- **页面置换算法**：内存满需要淘汰页时，FIFO（先进先出，可能出现 Belady 异常——分配的物理块增多反而缺页次数增多）；**LRU（最近最久未使用 Least Recently Used）**，核心思想是「最近刚访问过的页很可能马上还要用」，用双向链表 + 哈希表实现 O(1) 查找移动（LeetCode 146 原题）；LFU（最不经常使用，统计访问频次淘汰最少的，用两个哈希表维护频次桶实现 O(1)）。

## TCP / UDP 与可靠传输 {#tcp-udp}

### TCP 与 UDP 核心区别（必考）

| 维度 | TCP（面向连接的可靠字节流协议） | UDP（无连接的用户数据报协议） |
| --- | --- | --- |
| 连接 | 三次握手建立，四次挥手释放 | 无连接，直接发包 |
| 可靠性 | **可靠交付**：确认重传、有序到达、去重、不丢失 | 尽最大努力交付（Best Effort），可能丢包、乱序、重复 |
| 数据边界 | **字节流**（无消息边界，会产生「**粘包/拆包**」问题） | **数据报**（保留消息边界，发一包收一包） |
| 开销与速度 | 首部开销至少 20 字节，状态维护与重传机制开销大 | 首部仅 8 字节，轻量延迟低 |
| 应用场景 | HTTP/HTTPS、数据库连接、RPC、文件传输、IM 消息投递 | 实时音视频通话（晚到的旧帧不如丢弃重发）、直播推流、DNS 查询、DHCP、在线游戏位置同步、QUIC 底层承载 |

**TCP 粘包与拆包**：因为 TCP 是面向流的，三次发「hello」「world」对方一次 `read()` 可能读到「helloworl」，剩下 'd' 下次读（Nagle 算法合并小包减少网络开销导致粘包，或接收缓冲区读取不及时导致拆包）。解决方式本质是**在应用层自定义消息边界**：① 固定消息长度；② 特殊分隔符（如 `\n`，HTTP 报文头部就是这样，读遇到 `\r\n\r\n` 结束头解析）；③ **固定长度消息头 + 消息体**（头里写 body 长度 `Content-Length`，最标准，Netty 的 `LengthFieldBasedFrameDecoder` 就是干这个的）。

### 三次握手（为什么是三次而不是两次？）

过程（默认客户端主动发起）：
1. 客户端 → 服务端：SYN=1，序列号 `seq = x`（客户端进入 SYN_SENT 状态）。
2. 服务端 → 客户端：SYN=1，ACK=1，确认号 `ack = x + 1`（确认收到你的 x），自己的初始序列号 `seq = y`（服务端进入 SYN_RCVD 状态）。
3. 客户端 → 服务端：ACK=1，确认号 `ack = y + 1`，自己的序列号 `seq = x + 1`（双方进入 ESTABLISHED 连接建立状态）。

**为什么必须三次**：
- 核心是**同步双方的初始序列号（Initial Sequence Number）** 并**互相确认对方收到了自己的 ISN**。第一次握手客户端告诉服务端自己的 x（服务端知道了客户端序列号 x，但**客户端还不知道服务端是否知道自己的 x，也完全不知道服务端的序列号 y**）；第二次握手服务端回复确认 x+1 并告知自己的 y（此时服务端知道客户端在线且收到了 y 会再确认，但**服务端仍不知道客户端收没收到自己的 y**！）；第三次握手客户端发 `ack = y + 1` 才彻底让服务端确认「客户端收到了我的 ISN y」。
- 两次握手的致命缺陷（历史连接初始化问题）：假设客户端发出 SYN 报文后在网络里卡了很久才到服务端，而客户端早已超时放弃并重新发起了新连接甚至释放端口，服务端收到迟到的旧 SYN 后两次握手就直接进入 ESTABLISHED 并分配资源等待，客户端却因不是新连接的 ACK 而忽略——服务端白白挂着一个永远收不到数据的「半开死连接」浪费资源。第三次握手让客户端有机会对不认识的连接回 RST 拒绝。

补充 **SYN 洪泛攻击（SYN Flood）**：攻击者伪造大量源 IP 发送 SYN 后收到第二次握手回复却不发第三次 ACK，把服务端的半连接队列（SYN Queue）塞满导致正常用户连不上。防御：开启 `syncookies`（收到 SYN 时不立即分配连接资源入队，而是在第二次握手返回的序列号里编码加密校验信息，等收到合法第三次 ACK 验证通过再真正创建连接）+ 调大 `tcp_max_syn_backlog` 队列 + 缩短半连接超时。

### 四次挥手（为什么是四次？）

主动关闭方（如客户端）：
1. 客户端发 `FIN=1, seq=u`：我没有数据要发了（进入 FIN_WAIT_1）。
2. 服务端回 `ACK=1, ack=u+1`：你的 FIN 我收到了（客户端进入 FIN_WAIT_2；服务端进入 CLOSE_WAIT）。
3. 服务端把剩下没发完的数据继续发完后，发 `FIN=1, seq=v, ack=u+1`：我也发完了（服务端进入 LAST_ACK）。
4. 客户端回 `ACK=1, ack=v+1`：知道了（客户端进入 **TIME_WAIT**，等待 `2MSL` 后彻底关闭 CLOSED；服务端收到该 ACK 立即 CLOSED）。

**为什么不能三次（为什么 ACK 和 FIN 不能合并一次发）**：TCP 是**全双工**的（双向独立通道，各关各的）！收到对方 FIN 只代表对方不给你发数据了，但**你这边可能还有没发完的数据要继续发给对方**（半关闭状态 half-close）。第二步服务端先回 ACK 确认「我不收你的了」，然后等应用层业务把响应处理发送完才执行第三步发自己的 FIN，因此两步必须拆开。

**TIME_WAIT 为什么需要等待 2MSL（Maximum Segment Lifetime，最长报文段寿命，一般 30s～2min）**：
1. **确保最后一个 ACK 能可靠到达对方**：如果客户端最后发的这个 ACK 在路上丢了，服务端会超时重发它的 FIN（LAST_ACK 状态），客户端只有在 TIME_WAIT 期间存活才能收到重发的 FIN 并重发 ACK。如果发完 ACK 立刻关闭，服务端重发 FIN 会收到 RST 报文导致服务端异常关闭，无法优雅释放。
2. **让本次连接产生的所有迷途报文段在网络中自然消亡**：等待 2MSL（一来一回最大时间）保证旧连接的迟到重复包不会在新复用相同四元组（源 IP、源端口、目的 IP、目的端口）的新连接里出现造成数据错乱。

**大量 TIME_WAIT 状态怎么处理**（服务端一般不会主动关闭大量短连接而是客户端先关，但反向代理/爬虫服务端主动关闭时也会遇到）：开启 `tcp_tw_reuse`（仅对作为客户端主动发起连接时复用 TIME_WAIT 套接字，开启时间戳 `tcp_timestamps` 时安全）+ 调低 MSL 时间 + 长连接复用（Keep-Alive）减少频繁建连拆连，根本方案是别频繁短连接。CLOSE_WAIT 堆积则是**代码 bug（应用层收到 FIN 后忘了 close socket）**。

### TCP 可靠传输机制与拥塞控制

四个基石：**确认应答（ACK，累计确认按序字节流）+ 超时重传（RTO 动态估算 RTT 计算超时时间）+ 滑动窗口（流量控制 Flow Control，接收方通过窗口字段 `rwnd` 告诉发送方自己缓存还能收多少字节，防接收方被撑爆）+ 拥塞控制（Congestion Control，防止网络主干道堵车，算法控制 `cwnd` 拥塞窗口）**。

- 发送方实际能发多少字节窗口 = **`min(rwnd 接收窗口, cwnd 拥塞窗口)`**。当发送方发了包后没收到 ACK 触发超时重传或收到 3 次重复 ACK（快速重传：不等超时，收到 3 个重复 ACK 说明后面包到了只丢了中间那个，立刻重传丢失报文），判定网络拥塞。
- **经典拥塞控制四阶段**：慢启动（Slow Start，初始 cwnd=1 MSS，每收到一轮 ACK 窗口**指数增长**翻倍直到阈值 ssthresh）→ 拥塞避免（Congestion Avoidance，超过阈值后每次窗口**线性加性增** +1 MSS）→ 快重传（收到 3 个重复 ACK 立即重传丢失段）→ **快恢复（Fast Recovery）**：3 个重复 ACK 代表只是个别丢包网络还没彻底堵死，将 ssthresh 减半（cwnd = ssthresh）后直接进入**线性增长**而非退回慢启动。这就是 TCP Reno 的 AIMD（加性增乘性减）思想。

## HTTP / HTTPS 与 TLS {#http-https}

### HTTP 版本演进与 HTTPS 安全

- **HTTP/1.1**：默认持久连接（Keep-Alive，TCP 连接复用不用每个请求建连）、管道化 Pipelining（理论连续发请求实际浏览器基本不开因存在队头阻塞 HoL Blocking：前一个响应没返回后面响应都得排队）。
- **HTTP/2**：**二进制分帧层**（不再传输纯文本而是二进制帧 Frame），单个 TCP 连接上开多个**流（Stream）**，多路复用多个请求响应帧可交错发送彻底解决 HTTP 层队头阻塞，Header 压缩 HPACK（静态表+动态表霍夫曼编码压缩 header），支持服务端推送。注意：HTTP/2 仍基于 TCP，TCP 层丢一个包所有流仍受影响（TCP 层队头阻塞）。
- **HTTP/3（QUIC）**：基于 **UDP** 传输，在 QUIC 协议内实现独立流的多路复用（一条流丢包重传只阻塞那条流，**彻底解决 TCP 队头阻塞**）、内置 TLS 1.3 加密（握手更快 0-RTT/1-RTT）、连接迁移（WiFi 切 4G 时源 IP 变了 TCP 四元组变了必须断连重建，QUIC 用 Connection ID 标识连接，切换网络 IP 变了连接照样不断）。

**HTTPS = HTTP + TLS**。它保证三要素：
- **机密性（防窃听）**：对称加密传输数据（性能快，如 AES-GCM、ChaCha20）。
- **完整性 + 身份认证（防篡改、防冒充）**：非对称加密 + 数字证书（CA 数字签名验证公钥真伪）+ MAC 校验。
- 为什么结合对称和非对称？非对称加密（RSA/ECDHE）计算慢，只用来在握手阶段**安全交换/协商出临时的对称会话密钥**（ECDHE 椭圆曲线 Diffie-Hellman 密钥交换 + 前向保密：即使服务端私钥未来泄露了，攻击者拿到之前的抓包记录也无法解密历史通信），后续海量数据传输用高效对称加密。

### TLS 1.2 握手过程（经典面试口述版）

一句话：**用非对称加密保护「交换对称密钥」的过程，用 CA 证书解决「公钥是不是真的是服务端的」的信任问题**。
1. 客户端发 `ClientHello`：支持的 TLS 版本、密码套件列表、客户端随机数 **Client Random**。
2. 服务端回 `ServerHello`：选定密码套件、服务端随机数 **Server Random**；随后发送**服务端数字证书（含 CA 签名的服务端公钥）**，最后发 `ServerHelloDone`。
3. 客户端验证证书（检查有效期、域名是否匹配、用操作系统内置的根 CA 公钥验证签名链是否合法）。验证通过后生成一个预主密钥（Pre-Master Secret / 或用 ECDHE 公钥参数），用证书里的**服务端公钥加密**后发给服务端（非 ECDHE 旧版流程）。
4. 双方结合 `Client Random + Server Random + Pre-Master Secret` 通过 PRF 伪随机函数计算出相同的**主密钥 Session Key（对称密钥）**。随后互发 `ChangeCipherSpec` 与 `Finished` 校验握手数据未被篡改，之后所有 HTTP 数据用对称密钥加密传输。
（TLS 1.3 优化：移除了 RSA 密钥传输等过时算法只保留前向保密的 ECDHE，握手从 **2-RTT 缩减到 1-RTT**，连接复用支持 0-RTT，握手次数减少，面试主动提 1.3 改进很加分。）

### HTTP 常用状态码与头部语义

| 分类 | 关键码与含义 |
| --- | --- |
| 2xx | `200 OK` 成功；`201 Created` 资源创建成功；`204 No Content` 成功但无返回体（如 DELETE 成功） |
| 3xx 重定向 | `301 Moved Permanently` 永久重定向（SEO 权重转移、永久换域名用）；`302 Found` 临时重定向；`304 Not Modified` **协商缓存命中**（浏览器发请求带 `If-None-Match` / `If-Modified-Since`，服务端比对 ETag / Last-Modified 没变直接回 304 不带响应体，浏览器直接用本地缓存，省带宽） |
| 4xx 客户端错 | `400 Bad Request` 参数格式错误；`401 Unauthorized` **未认证（未登录/token失效）**；`403 Forbidden` **无权限（已登录但角色权限不够）**；`404 Not Found` 资源不存在；`405 Method Not Allowed`；`409 Conflict` 状态冲突（如重复下单/乐观锁冲突）；`429 Too Many Requests` 触发限流 |
| 5xx 服务端错 | `500 Internal Server Error` 代码异常；`502 Bad Gateway` 网关从上游拿到无效响应（如后端服务挂了/重启中/超时无响应，Nginx 最常见）；`503 Service Unavailable` 服务过载或主动熔断暂不可用；`504 Gateway Timeout` 网关连上游超时（后端响应太慢） |

**HTTP 缓存：强缓存 vs 协商缓存**
- **强缓存**（不请求服务器直接用本地缓存）：`Cache-Control: max-age=3600`（优先级高于旧版 `Expires` 绝对时间戳，避免客户端本地时钟不准）。命中不发网络请求（状态码显示 200 from memory/disk cache）。
- **协商缓存**（问服务器变了没）：请求带 `If-None-Match`（值为上次响应的 `ETag`，ETag 优先级高于 `Last-Modified`，因为 Last-Modified 精度只到秒且可能内容没变 mtime 却变了），没变回 304，变了回 200 并返回新资源和新的 ETag。

**跨域（CORS）**：浏览器的同源策略（协议 + 域名/IP + 端口三者全相同才叫同源，任意一个不同即跨源）。CORS 靠服务端响应头放行：
- 简单请求（GET/POST `application/x-www-form-urlencoded` 等且自定义 header 有限）浏览器直接发真实请求，若响应头包含 `Access-Control-Allow-Origin: https://example.com`（或与前端来源一致）则放行给 JS；服务端写 `*` 时**不能配合 `Access-Control-Allow-Credentials: true`（携带 Cookie）使用**，必须明确指定白名单 Origin。
- 非简单请求（如 JSON `application/json` 的 POST、带自定义 Header 如 `Authorization`、PUT/DELETE）会先自动发一个 **`OPTIONS` 预检请求（Preflight）**，询问服务端允不允许该源、方法和 Header；服务端返回 `Access-Control-Allow-Methods`、`Access-Control-Allow-Headers` 后浏览器才发真正的请求。注意预检失败一般不是前端代码错，检查 Nginx/网关/Security 放行链里 OPTIONS 请求是否被拦截（Spring Security 里记得放行 `HttpMethod.OPTIONS`）。

## Linux、Git 与容器部署基本功 {#linux-git}

### Linux 高频命令与线上排查

日常排查三板斧：**看进程 CPU/内存 → 看端口与网络连接 → 查日志定位异常**。

| 场景 | 常用命令 |
| --- | --- |
| 找 Java 进程 PID | `ps -ef \| grep java` 或 `jps -l` |
| 实时看 CPU 内存占用 | `top`（按 P 按 CPU 排序，按 M 按内存排序，按 1 展开多核）或 `htop` |
| 查某端口被谁占用 | `ss -lntp \| grep 8080`（推荐，现代 Linux）或 `netstat -ano`（Windows 下） |
| 看磁盘满了没 | `df -h`（看分区空间，磁盘写满 JVM 无法写日志/GC 异常）、`du -sh /var/log/*`（查哪个目录吃磁盘） |
| 实时跟踪日志 | `tail -n 200 -f app.log`（`-n 200` 先拉最后 200 行上下文再实时刷新） |
| 日志关键字过滤 | `grep -n -C 5 'Exception' app.log`（`-n` 显示行号，`-C 5` 把上下文前后 5 行一起打出来） |
| 看内存与 Swap | `free -h` |
| 测试接口连通性 | `curl -I https://api.example.com/health`（只看响应头状态码）或 `curl -v http://127.0.0.1:8080/api`（看详细握手与超时过程） |
| 后台不挂断运行 | `nohup java -jar app.jar > app.log 2>&1 &`（生产推荐 systemd 或 Docker 管理而非裸 nohup） |

### Git 核心概念与高频面试题

- **三区**：工作区（Working Directory）→ `git add` 暂存区（Stage / Index）→ `git commit` 本地仓库（Repository）→ `git push` 远程仓库。
- **`git reset` 与 `git revert` 区别**：`reset --soft/mixed/hard` 是**移动分支指针回退历史**（reset 掉的 commit 会从当前分支链上消失，**已 push 到远程共享分支不要 reset 强推**，会覆盖同事代码！`--hard` 还会直接清掉工作区未提交修改，极其危险）。`revert <commit>` 是**生成一个新的反向提交来抵消目标提交**，历史完整保留、不需要强推，团队共享分支回滚线上 bug 一律用 `revert`。
- **`git rebase` 与 `git merge` 区别**：`merge` 保留真实分叉历史，会产生合并提交节点（Merge Commit），分支图呈网状但历史最真实；`rebase`（变基）把当前分支的提交「摘下来」重新放到目标分支最新提交之后线性重演一遍，历史干净成一条直线，但**会改写 commit hash**（未推送的本地特性分支 rebase 整理历史很舒服，**绝对不要对已 push 的公共分支 rebase**）。
- **cherry-pick**：只把某一个 commit 挑出来应用到当前分支（比如线上 hotfix 修了一个 commit 想同步到另一个发布分支）。
- 冲突解决流程：pull 或 merge 冲突 → `git status` 看冲突文件 → 打开文件处理 `<<<<<<<` `=======` `>>>>>>>` 标记决定保留内容 → `git add` 标记已解决 → `git commit`（或 merge 中 `git merge --continue` / rebase 中 `git rebase --continue`）。

## Docker 与 Nginx 部署 {#docker-nginx}

### Docker 核心概念

- 为什么用 Docker？「在我电脑上明明能跑」的问题终结者：把应用代码 + 运行时 JDK + 依赖库打包成一个不可变**镜像（Image）**，在哪台机器上跑出来的容器行为都一样；不用在服务器上手动装 JDK、配环境变量，天然隔离、秒级启动。
- **镜像分层（UnionFS 联合文件系统）**：Dockerfile 每一行指令生成一个只读层（Layer），多个镜像共享基础层（如 `eclipse-temurin:17-jre` 基础镜像层只存一份）；容器启动时在只读层上挂一层可写容器层。写 Dockerfile 技巧：**把不常变动的指令放前面（先 COPY pom.xml 下载依赖，再 COPY src 编译代码）**，代码改动时前面依赖层直接命中缓存，不用每次重下 Maven 依赖。
- **容器（Container）**：镜像运行起来的实例（本质是宿主机 Linux 上被 Namespace 隔离了网络/文件系统/PID、被 Cgroup 限制 CPU 内存资源的一组进程，**不是完整虚拟机，没有独立内核**，共享宿主机内核）。
- 镜像 vs 容器 vs 数据卷：容器删掉可写层数据就没了，所以数据库数据、上传文件必须挂载 **Volume（`-v pgdata:/var/lib/postgresql/data`）** 持久化到宿主机目录。
- 网络：容器间通过同一 Docker Network 下的**服务名互相访问**（Compose 里最省心，如后端 `application.yml` 数据库 URL 直接写 `jdbc:postgresql://postgres:5432/gisdb`，不要写 `localhost`——容器里的 localhost 是容器自己，不是宿主机也不是隔壁数据库容器！新手最常踩的坑）。

一个精简实用的后端 Dockerfile 示例：
```dockerfile
# 运行阶段用 JRE 镜像减小体积（若多阶段构建可在前面加 maven:3.9-eclipse-temurin-17 编译）
FROM eclipse-temurin:17-jre
WORKDIR /app
COPY target/spatial-server-1.0.0.jar app.jar
ENV JAVA_OPTS="-Xms512m -Xmx1024m -XX:+UseG1GC"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar app.jar"]
```

Docker Compose 一键编排（Spring Boot 应用 + PostgreSQL/PostGIS 示例片段）：
```yaml
services:
  db:
    image: postgis/postgis:16-3.4
    environment:
      POSTGRES_USER: admin
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_DB: spatial
    volumes:
      - pgdata:/var/lib/postgresql/data
    ports:
      - "5432:5432"
  api:
    build: .
    environment:
      SPRING_DATASOURCE_URL: jdbc:postgresql://db:5432/spatial
    ports:
      - "8080:8080"
    depends_on:
      - db
volumes:
  pgdata:
```

### Nginx 反向代理与负载均衡

正向代理 vs 反向代理：**正向代理代理的是客户端**（客户端知道目标服务器是谁，服务器不知道真实客户端，如翻墙梯子/VPN）；**反向代理代理的是服务端**（客户端以为访问的是 Nginx，实际请求被 Nginx 转发给后面真正的 Java 服务，客户端不知道后端真实 IP 和有几台机器）。

典型 `nginx.conf` 配置（前后端分离 + 后端集群）：
```nginx
upstream backend_servers {
    least_conn; # 最少连接数策略（也可 ip_hash 会话保持、轮询默认、weight 权重）
    server 127.0.0.1:8081 weight=3;
    server 127.0.0.1:8082 weight=1;
}

server {
    listen 80;
    server_name gis.example.com;

    # 前端 Vue 打包 dist 静态资源托管（history 路由模式刷新不 404 的关键 try_files）
    location / {
        root /usr/share/nginx/html;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # 后端 API 反向代理
    location /api/ {
        proxy_pass http://backend_servers/; # 末尾带 / 会把 /api/ 前缀去掉转发（不带 / 则保留原 URI）
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr; # 传递真实客户端 IP 给后端日志和限流使用
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_read_timeout 60s;
        client_max_body_size 100m; # 上传栅格/地形文件大小限制（默认 1m，GIS 大文件上传必改！）
    }
}
```
`try_files` 这一行能顺带回答 Vue 面试常问「Vue Router history 模式部署刷新 404 怎么解决」：非真实文件路径回退交给前端 `index.html` 让前端路由接管。修改配置用 `nginx -t` 测试语法正确后执行 `nginx -s reload`（平滑重载不中断现有连接，无需 restart）。

相关面试题见 [计算机网络与操作系统八股](/interview/cs-basics/network-os)。
