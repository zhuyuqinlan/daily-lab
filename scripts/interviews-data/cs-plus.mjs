// 计算机基础补强题库（ESM）：计网传输进阶 + Linux/Git 实战排障

export const sets = [
  {
    slug: 'cs-network-os-plus',
    title: '计算机网络与操作系统进阶补强',
    category: 'cs-basics',
    description: '补齐 HTTP/2 与 HTTP/3 队头阻塞、拥塞控制、半连接/全连接队列、长连接保活、IO 多路复用与 epoll、零拷贝、协程对比、Linux 排障命令组合与 Git 分支回滚高频考点。',
    questions: [
      {
        id: 'cs-plus-01',
        question: 'HTTP/1.1、HTTP/2、HTTP/3 的核心演进是什么？为什么 HTTP/2 多路复用还有队头阻塞，HTTP/3 怎么解决？',
        tags: ['HTTP2', 'HTTP3', 'QUIC', '队头阻塞'],
        difficulty: '高频',
        answer: `### 参考答案
- **HTTP/1.1**：文本协议，默认 Keep-Alive 长连接；开启管线化（Pipelining）理论可并发发请求但浏览器默认关闭且仍有响应按序返回的队头阻塞。每个域名浏览器限制约 6 个并发 TCP 连接（同源并发受限），头部重复携带（Cookie、UA 每次全量发文本）开销大。
- **HTTP/2**（基于 TCP）：
  - 二进制分帧（Binary Framing）：把 HTTP 报文拆成帧（Frame），帧归属到流（Stream），流多路复用（Multiplexing）在同一 TCP 连接上交错收发多个流的数据帧，不再按请求响应顺序排队 → 解决 **HTTP 应用层**队头阻塞。
  - HPACK 头部压缩：客户端与服务端维护静态表 + 动态表 + Huffman 编码，重复头部用索引代替明文传输。
  - 服务端推送（Server Push，后因实现复杂少用）、流优先级。
  - **仍存传输层队头阻塞**：HTTP/2 的所有 Stream 底层共享同一条 TCP 字节流。TCP 协议只认「字节序号连续」不认识 Stream，只要某个 TCP 段在网络中丢包，接收端内核缓冲区后续的段即使已经到达且属于别的 Stream，TCP 也不会把后续数据交给应用层——必须等丢包段重传成功按序交付 → 所有 Stream 一起卡住。
- **HTTP/3（QUIC）**：基于 UDP 构建 QUIC 协议栈（用户态实现，集成 TLS 1.3 加密）：
  - 独立的 Stream 流控与重传：QUIC 在每个 Stream 内部维护偏移量 Offset，丢包只重传丢失的那个 Stream 的包，**其他 Stream 的数据可以立即交给应用层处理**，彻底解决传输层队头阻塞。
  - 连接迁移（Connection Migration）：通过 Connection ID（CID）标识连接而非四元组（源 IP/端口/目标 IP/端口），手机从 Wi-Fi 切到 4G/5G IP 变了连接不断无需重新握手。
  - 握手更快：TLS 1.3 集成进 QUIC，首次建连 1-RTT（HTTP/2 TCP+TLS1.2 通常 2～3 RTT），会话复用可 0-RTT 发送早期数据（0-RTT 数据有重放风险需服务端防重放，只适合幂等请求）。
  - 局限与代价：QUIC 跑在用户态 CPU 软实现加解密与协议栈比内核 TCP 开销略高；部分企业防火墙/运营商对 UDP 限速或封禁，客户端会自动回退到 HTTP/2（Alt-Svc 响应头告知客户端支持 h3）。

### 原理剖析
TCP 字节流抽象是 HTTP/2 队头阻塞的根源：应用层以为发的是多个独立的「流」，内核 TCP 看到的是一条「不可插队的字节河」。UDP 本身不保证可靠也不保序，QUIC 在应用层（用户态）重新实现了可靠传输、拥塞控制、丢包恢复和流多路复用，并且把「流」这个概念下沉到了传输协议 QUIC 的帧格式里（QUIC 帧本身带 Stream ID 和该 Stream 内的字节偏移量），所以接收端知道丢掉的字节只属于 Stream 5，不影响先到的 Stream 3 数据直接按偏移拼接交付。拥塞控制在 QUIC 中也是按每个 Stream 独立计算恢复进度的。

### 代码示例
\`\`\`nginx
# Nginx 开启 HTTP/3 (QUIC) + HTTP/2 回退配置片段
server {
    listen 443 quic reuseport;
    listen 443 ssl;
    http2 on;

    ssl_certificate     /etc/nginx/ssl/server.crt;
    ssl_certificate_key /etc/nginx/ssl/server.key;

    # 通过 Alt-Svc 响应头告诉浏览器本域支持 HTTP/3，下次访问优先尝试 QUIC
    add_header Alt-Svc 'h3=":443"; ma=86400';
}
\`\`\`
\`\`\`java
// 后端 RestTemplate/WebClient/OkHttp 调用外部 HTTP/3 服务时一般不需要业务改代码，
// 现代客户端（如基于 Cronet / OkHttp QUIC）会自动根据 Alt-Svc 升级，失败回退 HTTP/2。
// 排查线上 HTTP/3 是否生效可用 curl（带 http3 支持）：
// curl -I --http3 https://example.com
\`\`\`

### 常见追问
「HTTP/2 多路复用和 HTTP/1.1 开 6 个 TCP 连接比有什么好处？」——6 个 TCP 连接各自有独立的慢启动拥塞窗口（冷启动慢）、各自占内存与文件描述符，且下载大文件仍受单连接窗口限制；HTTP/2 单连接多流共享拥塞窗口可更充分利用带宽，调度小资源优先级避免大文件阻塞小 CSS。`,
        relatedPointIds: ['net-http-https', 'net-tcp-udp'],
        relatedDocs: [
          { text: '阅读：HTTP / HTTPS 与 TLS', link: '/cs-basics/os-network#http-https' }
        ]
      },
      {
        id: 'cs-plus-02',
        question: 'TCP 的流量控制（滑动窗口）和拥塞控制（慢启动、拥塞避免）有什么区别？各自怎么工作？',
        tags: ['TCP', '滑动窗口', '拥塞控制', '慢启动'],
        difficulty: '高频',
        answer: `### 参考答案
- 一句话区分：**流量控制（Flow Control）保护的是「接收方」**（防止发送太快把接收方缓冲区撑爆）；**拥塞控制（Congestion Control）保护的是「网络链路」**（防止注入太多包把中间路由器队列挤爆丢包）。
- 流量控制：接收方在 ACK 包里通过 **rwnd（接收窗口）** 字段告知自己当前还能接收多少字节；发送方维护发送窗口不能超过 rwnd 和已发未确认数据的差值。当 rwnd = 0（零窗口）时发送方停止发数据，并周期性发送**零窗口探测包（ZWP）**询问接收方缓冲是否腾出空间，防止「接收方发的非零窗口更新 ACK 丢了导致双方永久死锁」。另外还有糊涂窗口综合征（SWS）：窗口很小就立即发小包导致网络全是小报文，用 Clark 算法（接收方等缓冲腾出至少 MSS 或一半空间才通告）与 Nagle 算法（发送方有未确认数据时攒够 MSS 再发，互动低延迟场景可 TCP_NODELAY 关闭）解决。
- 拥塞控制：发送方维护 **cwnd（拥塞窗口）**，实际可发未确认数据上限 = \`min(rwnd, cwnd)\`。核心算法：
  1. **慢启动（Slow Start）**：初始 cwnd 很小（现代 TCP 初始约 10 MSS），每收到 1 个 ACK 就 cwnd += 对应确认大小（相当于每 RTT 翻倍，指数增长）。当 cwnd 超过慢启动阈值 **ssthresh** 时，进入拥塞避免。
  2. **拥塞避免（Congestion Avoidance）**：cwnd 每 RTT 只线性增加约 1 MSS（cwnd += MSS*MSS/cwnd），缓慢试探网络容量。
  3. **超时重传（严重拥塞，丢包且没收到后续 ACK）**：判定网络严重拥塞，**ssthresh = cwnd / 2**，**cwnd 直接重置为初始值重新慢启动**。
  4. **快重传（Fast Retransmit）**：接收方每收到乱序包立即重发对期望序号的 ACK（重复 ACK / Dup ACK）；发送方**收到 3 个重复 ACK**说明后续包已到达只是当前包丢了，不必等 RTO 超时立即重传丢失包。
  5. **快恢复（Fast Recovery，配合 Reno 算法）**：收到 3 个重复 ACK 时不把 cwnd 降回 1，而是 **ssthresh = cwnd / 2，cwnd = ssthresh + 3MSS**（进入快恢复），随后线性增长（因为还有数据在管道里流动，降一半即可，不必猛烈回退）。

### 原理剖析
拥塞窗口增长曲线是「指数 → 线性 → 减半/回退」的锯齿状（经典 TCP Reno）。为什么 3 个重复 ACK 和超时重传惩罚力度不同？因为收到 3 个 Dup ACK 意味着「丢的那个包之后的包都已经被对方收到了」，说明网络还在通、管道还没完全空，只是中间丢了一个包，属于轻度拥塞，所以只需降窗一半（快恢复）；而超时重传说明连续超一个 RTO 都没有任何 ACK 回来，网络可能已严重堵塞，所以直接回退慢启动探底。现代 BBR（Bottleneck Bandwidth and RTT）算法不再把「丢包」当成唯一拥塞信号，而是测量链路瓶颈带宽（BtlBw）和最小往返时延（RTprop），主动把发送速率贴合带宽时延积（BDP），在高丢包率无线/弱网环境下吞吐远高于基于丢包的 CUBIC/Reno。

### 代码示例
\`\`\`bash
# 查看当前 Linux 内核拥塞控制算法与可用算法列表
sysctl net.ipv4.tcp_congestion_control
sysctl net.ipv4.tcp_available_congestion_control
# 如支持 bbr，可查看 qdisc 配置（BBR 通常建议配合 fq 队列调度）
sysctl net.core.default_qdisc

# 查看某条 TCP 连接的拥塞窗口 cwnd、慢启动阈值 ssthresh、重传次数 rtt
ss -ti dst 10.0.0.12
\`\`\`
\`\`\`text
典型拥塞控制阶段示意（cwnd 随 RTT 轮次变化）：
初始 cwnd = 1 MSS, ssthresh = 16
慢启动（指数）：1 -> 2 -> 4 -> 8 -> 16 (到达 ssthresh)
拥塞避免（线性）：16 -> 17 -> 18 -> ... -> 24
发生超时重传（重度惩罚）：ssthresh = 12, cwnd = 1 重新慢启动 1 -> 2 -> 4 -> 8 -> 12 -> 线性
收到 3 个重复 ACK（轻度惩罚，快恢复）：ssthresh = 12, cwnd = 12 (+3) 随后线性恢复
\`\`\`

### 常见追问
「为什么公网高带宽大延迟（跨洲）链路 TCP 吞吐差？」——CUBIC 一旦轻微随机丢包就把 cwnd 砍半，恢复到之前窗口需要很长 RTT（高 BDP 管道需要大窗口保持满载），这是高丢包跨洲专线常切换 BBR 的原因。`,
        relatedPointIds: ['net-tcp-udp'],
        relatedDocs: [
          { text: '阅读：TCP / UDP 与可靠传输', link: '/cs-basics/os-network#tcp-udp' }
        ]
      },
      {
        id: 'cs-plus-03',
        question: 'TCP 半连接队列（SYN Queue）和全连接队列（Accept Queue）是什么？服务器偶尔会丢连接或建连超时怎么排查？',
        tags: ['半连接队列', 'Accept队列', 'SYN洪泛', 'somaxconn'],
        difficulty: '进阶',
        answer: `### 参考答案
- 内核 TCP 三次握手过程中维护两个队列：
  1. **半连接队列（SYN Queue）**：服务端收到客户端 SYN 包、回复 SYN+ACK 并把状态置为 SYN_RECV 时，连接进入半连接队列，等待客户端最后那个 ACK。
  2. **全连接队列（Accept Queue）**：服务端收到客户端第三次握手的 ACK 后，连接建立完成（ESTABLISHED），从半连接队列移入全连接队列，排队等待**应用程序调用 \`accept()\` 取走**。注意：**全连接队列里的连接对客户端来说早已三次握手成功了**，只是服务端应用还没 accept。
- 队列满了会发生什么：
  - 半连接队列满：开启 \`tcp_abort_on_overflow\` 时直接拒绝；默认（0）会丢弃 ACK 或忽略新 SYN（靠客户端超时重传 SYN，客户端表现为建连变慢）；SYN 洪泛攻击就是伪造海量源 IP 发 SYN 不回复 ACK 把半连接队列塞满。核心防御是 **SYN Cookies**（队列满时不存状态，把序列号编码进 SYN-ACK 序号中，收到合法 ACK 再还原建连）。
  - 全连接队列满（Accept Queue Overflow）：如果应用 accept 太慢或干脆阻塞不调用 accept，全连接队列积满后，新到的三次握手 ACK 会被丢弃（部分内核按配置忽略或重发 SYN-ACK），结果是：**客户端 SYN-ACK 收到了认为自己连上了，但服务端没把它交给应用，客户端发数据后超时或收到 RST**，排查极其迷惑人。
- 三个 backlog 参数关系：实际全连接队列容量上限 = \`min(应用程序 listen(backlog) 传入值, /proc/sys/net/core/somaxconn, 各 Socket 特定配置)\`（Linux 内核计算长度为 backlog+1）。Nginx/Tomcat 默认 backlog 已很大，但 Java Socket 默认 listen backlog 是 **50**，若用裸 Java ServerSocket 不指定 backlog 且并发高时容易溢出。
- 排查命令：\`ss -lnt\` 查看 LISTEN 端口的 **Recv-Q（当前全连接队列已排队未 accept 的连接数）** 和 **Send-Q（全连接队列最大容量上限）**，若 Recv-Q 长期接近 Send-Q 说明应用 accept 处理不过来；\`netstat -s | grep -i -E "listen|drop|overflow"\` 或 \`ss -s\` 查看 ListenDrops / TCPBacklogDrop 累计计数是否在增长。

### 原理剖析
SYN Cookies 思想巧妙在于把原本要存在服务端 SYN Queue 里的状态（客户端 ISN、MSS 协商结果、时间戳）编码进服务端自己的初始序列号 ISN 的加密哈希中发给客户端。真正的客户端会在第 3 步回 ACK（ack = ISN+1）把编码值原样带回来，服务端解码校验合法性后直接重建连接进入 Accept Queue，从而无需在半连接队列给伪造 IP 分配内存。全连接队列则对应 accept() 从内核已完成三次握手的队列里摘链表节点，若 accept 在 Java 主线程里执行同步慢逻辑（例如 accept 后直接在当前线程处理完整个业务再 accept 下一个），队列立刻积压——必须 accept 后立刻丢给线程池/IO 多路复用器异步处理。

### 代码示例
\`\`\`java
// 显式指定 backlog，不要用无参 listen() 默认的 50
ServerSocket serverSocket = new ServerSocket();
serverSocket.setReuseAddress(true);
serverSocket.bind(new InetSocketAddress(8080), 1024); // backlog = 1024

// accept 循环必须极轻量，业务立刻丢给线程池处理
while (running) {
    Socket socket = serverSocket.accept(); // 全连接队列中弹出一个连接
    executor.execute(() -> handleConnection(socket));
}
\`\`\`
\`\`\`bash
# 实时观察监听端口的 Recv-Q / Send-Q（Rece-Q 为当前 accept 队列堆积数）
watch -n 1 'ss -lnt sport = :8080'
# 检查 SYN/ListenDrop 统计是否持续上涨
nstat -az TcpExtListenDrops TcpExtTCPBacklogDrop TcpExtListenOverflows
# 内核参数调整（需同时调整 somaxconn 与应用程序 listen backlog）
sysctl -w net.core.somaxconn=4096
sysctl -w net.ipv4.tcp_max_syn_backlog=4096
# 开启 SYN Cookies 防半连接洪泛（默认一般已开启）
sysctl net.ipv4.tcp_syncookies
\`\`\`

### 常见追问
「Nginx 反向代理出现大量 499 或客户端超时但后端 Tomcat 没收到请求日志，可能是什么原因？」——除了上游连接池满，很可能就是 Nginx 到 Tomcat 之间的 TCP Accept Queue 溢出导致握手后连接未及时被 accept 或 SYN-ACK 重传耗时过长。`,
        relatedPointIds: ['net-tcp-udp', 'linux-git-basic'],
        relatedDocs: [
          { text: '阅读：TCP / UDP 与可靠传输', link: '/cs-basics/os-network#tcp-udp' },
          { text: '阅读：Linux、Git 与容器部署基本功', link: '/cs-basics/os-network#linux-git' }
        ]
      },
      {
        id: 'cs-plus-04',
        question: '长连接保活与心跳怎么做？为什么有了 TCP Keepalive 还要在应用层（WebSocket / Netty / 业务）做心跳？',
        tags: ['心跳机制', 'TCP Keepalive', 'WebSocket', 'NAT超时'],
        difficulty: '高频',
        answer: `### 参考答案
- 为什么 TCP Keepalive 不能替代业务心跳：
  1. **时间太长**：Linux 默认 \`tcp_keepalive_time = 7200s\`（2 小时空闲才发第一个探测包），改小又是整机全局生效影响所有连接。
  2. **感知不到应用层假死**：Keepalive 是内核协议栈自动回 ACK，只要服务端操作系统内核还活着、TCP 端口还在 LISTEN，内核就会回 ACK——哪怕后端 Java 进程已经 Full GC 卡死、业务线程死锁或阻塞在业务逻辑上，客户端依然认为「连接很健康」。
  3. **跨不过 NAT 空闲超时与代理空闲超时**：客户端在手机 4G/办公网通过 NAT 出口访问服务端公网 IP，运营商 NAT 路由器为节省映射表资源，UDP/TCP 空闲映射表一般 **60s～300s 无数据就老化删除**。一旦 NAT 映射被悄悄删掉，后续服务端主动推消息发给旧公网端口会被 NAT 丢弃或回 ICMP 不可达，客户端收不到任何报错直到自己发数据才发现断线。同理 Nginx 默认 \`proxy_read_timeout 60s\`（若上游 60s 无数据直接切断连接）。
- 应用层心跳正确姿势：
  - 客户端主动发轻量心跳（如每 **15～30s** 发一次 \`ping\` 应用消息），迫使 NAT 映射与 Nginx/SLB 空闲计时器持续刷新保持活跃。
  - 客户端维护「读空闲超时」计时器：连续超过一定周期（如 2～3 个心跳周期，即 60s）**没收到服务端任何业务数据或 pong 响应** → 判定连接已假死 → 主动 close 连接并立即发起重连（不要等 TCP 重传十几分钟的超时）。
  - 服务端也开启读空闲检测（如 Netty \`IdleStateHandler(readerIdleTimeSeconds=90)\`）：超过 N 秒没收到客户端任何消息（包含业务消息）主动关闭空闲连接，清理无效 Channel 释放资源。
  - 重连必须加**指数退避 + 随机抖动（Jitter）**（如 1s、2s、4s、8s 最大封顶 60s，再加 ±20% 随机偏移）：避免服务端故障恢复瞬间百万客户端同一秒同时重连把服务再次打挂（重连惊群/雷群效应）。
  - 心跳内容要带「业务语义」：例如 WebSocket 协议自带 Ping/Pong 控制帧（比自定义 JSON 更轻），或者业务自定义 \`{"type":"heartbeat","ts":...}\`；若跨企业防火墙注意有些防火墙会拦截协议控制帧，文本业务消息穿透性更好。

### 原理剖析
TCP 重传机制（\`tcp_retries2\` 默认 15 次，在公网 RTT 和指数退避下理论上最长可持续重试 **15～30 分钟**才放弃连接返回 ETIMEDOUT）对实时通信来说慢得不可接受——等你检测到断线，用户早走了。所以应用层超时必须主动设得远短于 TCP 重传放弃时间。在浏览器 WebSocket API 中，**前端 JS 无法直接发送协议层的 Ping 帧**（浏览器只开放 close/send 接口，Pong 由浏览器内核自动回复服务端 Ping），因此浏览器前端做心跳必须用业务文本消息（如 send('ping')）配合 onmessage 检查超时；只有原生 Netty / Go / Java 服务端才能直接收发 Ping/Pong 帧或利用 IdleStateHandler。

### 代码示例
\`\`\`java
// Netty 服务端典型心跳 Pipeline 配置
pipeline.addLast(new IdleStateHandler(90, 0, 0, TimeUnit.SECONDS)); // 90s 读空闲触发事件
pipeline.addLast(new SimpleChannelInboundHandler<String>() {
    @Override
    protected void channelRead0(ChannelHandlerContext ctx, String msg) {
        if ("ping".equals(msg)) {
            ctx.writeAndFlush("pong"); // 回复心跳保活
            return;
        }
        handleBusiness(ctx, msg);
    }

    @Override
    public void userEventTriggered(ChannelHandlerContext ctx, Object evt) {
        if (evt instanceof IdleStateEvent idle && idle.state() == IdleState.READER_IDLE) {
            // 超过 90 秒未收到客户端任何字节，判定僵尸连接主动关闭
            ctx.close();
        } else {
            ctx.fireUserEventTriggered(evt);
        }
    }

    @Override
    public void exceptionCaught(ChannelHandlerContext ctx, Throwable cause) {
        ctx.close(); // 连接异常兜底关闭，释放资源
    }
});
\`\`\`
\`\`\`js
// 浏览器端 WebSocket 心跳与带抖动指数退避重连核心骨架
let ws, heartbeatTimer, checkTimer, retryCount = 0, alive = true
function connect() {
  ws = new WebSocket('wss://example.com/ws')
  ws.onopen = () => {
    retryCount = 0
    alive = true
    heartbeatTimer = setInterval(() => { alive = false; ws.send('ping') }, 20000)
    checkTimer = setInterval(() => {
      if (!alive) ws.close() // 40 秒未收到任何回包，主动断开重连
    }, 20000)
  }
  ws.onmessage = (e) => { alive = true } // 任何业务或 pong 消息都刷新存活标志
  ws.onclose = () => {
    clearInterval(heartbeatTimer); clearInterval(checkTimer)
    const delay = Math.min(60000, 1000 * 2 ** retryCount++) * (0.8 + Math.random() * 0.4)
    setTimeout(connect, delay)
  }
}
\`\`\`

### 常见追问
「为什么 WebSocket 重连时不能在 onclose 里立即无限制 while 循环重连？」——遇到服务端宕机瞬间产生每秒数千次连接冲击，必须使用退避和封顶间隔；另外页面隐藏（document.visibilityState === 'hidden'）时可降低心跳频率省电，回到前台立即校验一次连接。`,
        relatedPointIds: ['net-tcp-udp', 'net-http-https'],
        relatedDocs: [
          { text: '阅读：HTTP / HTTPS 与 TLS', link: '/cs-basics/os-network#http-https' },
          { text: '阅读：TCP / UDP 与可靠传输', link: '/cs-basics/os-network#tcp-udp' }
        ]
      },
      {
        id: 'cs-plus-05',
        question: 'IO 多路复用是什么？select、poll、epoll 有什么区别？LT 和 ET 模式该怎么用？',
        tags: ['IO多路复用', 'epoll', 'select', 'LT/ET'],
        difficulty: '高频',
        answer: `### 参考答案
- 一句话理解 IO 多路复用：让**一个线程同时监视成千上万个 Socket（文件描述符 fd）的就绪状态**（哪些 Socket 可读、可写），有事件发生时再处理对应 Socket，避免「一个连接配一个线程阻塞 read」导致线程爆炸；本质是同步 IO（多路复用器返回后，read 数据从内核拷贝到用户空间通常仍需当前线程执行，只是由操作系统通知哪个连接已准备好）。
- select / poll / epoll 三者对比：
  | 维度 | select | poll | epoll (Linux) |
  | --- | --- | --- | --- |
  | fd 数量上限 | 受 \`FD_SETSIZE\` 限制，通常 **1024** | 无固定上限（数组长度动态） | 无固定上限（受系统文件句柄总数限制，百万级） |
  | 每次调用传入 | 每次把所有 fd 位图重新传给内核，返回后被内核改写，下次要重置 | 每次传整个 fd 数组，返回后遍历整个数组找 revents | 监听器注册一次（\`epoll_ctl\` 增量增删改 fd），等待时只调 \`epoll_wait\` |
  | 时间复杂度 | O(n) 每次遍历全部 fd | O(n) 每次轮询全部 fd | O(1) 近似获取就绪事件（红黑树管 fd，就绪链表维护活跃事件），内核只返回就绪的 fd，无需扫描空闲连接 |
  | 内存拷贝 | 每次用户态与内核态来回拷贝位图 | 每次拷贝 fd 数组 | 只在 epoll_ctl 注册/修改时拷贝一次，epoll_wait 通过共享/映射就绪链表直接写出结果 |
- epoll 数据结构（面试加分点，纠正常见误区）：epoll 内部用**红黑树（rb_root）**存储所有被监听的 fd 节点（epitem），负责高效查找与增删；再用**双向链表（rdllist 就绪队列）**串起当前已经就绪的事件；当网卡收到数据 DMA 到内存并触发**硬中断/软中断**处理协议栈时，内核回调函数把对应的 epitem 挂入就绪链表并唤醒阻塞在 \`epoll_wait\` 上的线程。注意：epoll 不是「靠 mmap 零拷贝实现」的（常见网络传言误导），它靠**持久化内核 fd 树 + 就绪链表**避免了每次重复全量拷贝与扫描，mmap 是 select/poll 对比时网上以讹传讹的说法。
- LT（Level Triggered，水平触发，**默认模式**）：只要缓冲区里还有数据没读完，每次 epoll_wait 都会重复通知你这个 fd 可读。编程简单不容易丢数据，适合一般业务。
- ET（Edge Triggered，边缘触发）：**只在状态变化的那一瞬间通知一次**（例如缓冲区从空变为有数据），如果你只 read 了一次没把缓冲区读完，后续不再通知你，数据留在缓冲区直到下次又有新数据到来才被触发。优点是可减少 epoll_wait 触发次数与就绪队列重复入队；**坑**：ET 模式下必须将 fd 设为非阻塞（O_NONBLOCK），并在收到通知后用 while 循环一直 read 到返回 \`EAGAIN / EWOULDBLOCK\`（读空）为止——如果阻塞 read 读完最后一包后下一次 read 没有数据会直接把整个工作线程永久阻塞卡死！

### 原理剖析
为什么 epoll 在连接数 10 万但活跃连接只有 100 时性能碾压 select/poll，而在「连接数 1 万但全部 1 万都极其活跃（高频全忙）」时优势缩小甚至 select 也不慢？因为 select/poll 是每次全量扫描所有 n 个 fd，成本固定是 O(n)，不管空闲还是活跃；epoll_wait 只返回就绪链表里的 m 个就绪 fd，复杂度 O(m)——当绝大多数连接长时间空闲（如 WebSocket 长连接挂机）时 m 远小于 n，优势巨大。Java NIO 的 Selector 在 Linux 下底层就是通过 JNI 调 epoll（epoll_create1 / epoll_ctl / epoll_wait）实现的，Netty 更直接封装了 EpollEventLoop 原生实现减少 JDK NIO 包装开销（如 epoll ET 支持、原生类少一次数组拷贝）。

### 代码示例
\`\`\`bash
# C 语言风格 epoll 原生调用步骤（Java 开发理解 3 个核心系统调用即可）
# 1. int epfd = epoll_create1(0); 创建 epoll 实例，返回文件描述符 epfd
# 2. struct epoll_event ev; ev.events = EPOLLIN | EPOLLET; ev.data.fd = client_fd;
#    epoll_ctl(epfd, EPOLL_CTL_ADD, client_fd, &ev); 注册监听新连接
# 3. int nfds = epoll_wait(epfd, events, MAX_EVENTS, -1); 阻塞等待，只返回就绪事件数组

# 查看当前进程允许打开的最大文件句柄数（高并发网关必须调大，否则报 Too many open files）
ulimit -n
cat /proc/sys/fs/file-max
\`\`\`
\`\`\`java
// Java NIO Selector 核心循环（底层自动用 Linux epoll）
Selector selector = Selector.open();
ServerSocketChannel server = ServerSocketChannel.open();
server.bind(new InetSocketAddress(8080));
server.configureBlocking(false);
server.register(selector, SelectionKey.OP_ACCEPT);

while (true) {
    selector.select(); // 底层 epoll_wait，阻塞直到有就绪事件
    Iterator<SelectionKey> it = selector.selectedKeys().iterator();
    while (it.hasNext()) {
        SelectionKey key = it.next();
        it.remove(); // 注意必须手动移除已处理的 key，否则下次 select 还会取到旧 key！
        if (key.isAcceptable()) {
            SocketChannel client = server.accept();
            client.configureBlocking(false);
            client.register(selector, SelectionKey.OP_READ);
        } else if (key.isReadable()) {
            SocketChannel client = (SocketChannel) key.channel();
            ByteBuffer buf = ByteBuffer.allocate(1024);
            int n = client.read(buf); // 非阻塞读
            if (n == -1) client.close();
        }
    }
}
\`\`\`

### 常见追问
「Java 里的 NonBlocking IO（NIO）是真的异步 IO（AIO）吗？」——严格区分：NIO 是同步非阻塞 IO（数据从内核拷到应用内存这一步还是发起 read 的线程同步完成，IO 多路复用只是让线程能盯多个连接），真正的异步 IO（AIO，内核完成所有数据拷贝到用户 Buffer 后才回调通知应用，Linux 对应原生 io_uring / POSIX AIO，Java NIO2 的 AsynchronousSocketChannel 在 Linux 上很多实现也是用 epoll 模拟的）。`,
        relatedPointIds: ['java-io-nio', 'net-tcp-udp', 'os-process-thread-memory'],
        relatedDocs: [
          { text: '阅读：IO / NIO 模型', link: '/java/core#io-nio' }
        ]
      },
      {
        id: 'cs-plus-06',
        question: '什么是零拷贝（Zero Copy）？传统文件下载和 sendfile 的内核态用户态拷贝流程差在哪？',
        tags: ['零拷贝', 'sendfile', 'mmap', 'DMA'],
        difficulty: '高频',
        answer: `### 参考答案
- 澄清误区：「零拷贝」不是指完全没有内存拷贝，而是指**尽量减少「内核缓冲区 ↔ 用户进程缓冲区」之间不必要的 CPU 数据拷贝，以及减少用户态与内核态之间的上下文切换次数**。
- 传统 \`read(file) + write(socket)\` 方式（以普通 Java IO 把文件发给客户端为例）：经历 **4 次上下文切换**（read 陷入内核、read 返回用户、write 陷入内核、write 返回用户）和 **4 次数据拷贝**：
  1. **DMA 拷贝**：磁盘 → 内核 Page Cache（DMA 控制器直接搬，不耗 CPU）。
  2. **CPU 拷贝**：内核 Page Cache → 用户进程缓冲区（\`read\` 拷给 Java byte[]）。
  3. **CPU 拷贝**：用户进程缓冲区 → 内核 Socket 发送缓冲区（\`write\` 拷给内核 Socket Buffer）。
  4. **DMA 拷贝**：内核 Socket 缓冲区 → 网卡发送（DMA 搬）。
- 方案一：\`mmap\` + \`write\`（内存映射）：用 \`mmap\` 把文件映射到用户虚拟地址空间（FileChannel.map），内核 Page Cache 与用户空间**共享同一块物理内存页**：
  - 省掉了第 2 步「内核→用户」的 CPU 拷贝（直接操作映射地址就是操作 Page Cache），上下文切换仍然需要 4 次（mmap 初始化 2 次 + write 2 次），数据拷贝降为 **3 次**（DMA→Page Cache、CPU 把 Page Cache 拷到 Socket Buffer、DMA→网卡）。注意 mmap 建立映射本身有页表开销，小文件频繁映射不一定划算，**大文件随机读/共享内存**最香。
- 方案二：\`sendfile\`（Linux 2.1+，纯数据搬运不经过用户态，**真·无用户态拷贝**）：直接把文件描述符和 Socket 描述符交给内核 \`sendfile(out_socket, in_file, ...)\` 系统调用，数据在内核空间直接从 Page Cache 写到 Socket Buffer：
  - 传统 sendfile：**2 次上下文切换**（一次 sendfile 系统调用进去出来）+ **3 次数据拷贝**（DMA 磁盘到 Page Cache、CPU 拷贝 Page Cache 到 Socket Buffer、DMA 从 Socket Buffer 到网卡）。
  - sendfile + SG-DMA（Scatter-Gather DMA，网卡支持分散-聚集特性，Linux 2.4+ 支持）：内核 Socket Buffer 里只存放数据在 Page Cache 中的位置描述符（地址+长度），网卡 DMA 直接跨内存地址收集数据发出，连「Page Cache 到 Socket Buffer」那次 CPU 拷贝也省了，**只剩 2 次数据拷贝（纯 DMA）+ 2 次上下文切换**。
- 应用实例：**Kafka 消费消息**给客户端发送数据就用 sendfile（Broker 从 Page Cache 零拷贝直发网卡，用户进程甚至不用读消息内容因为 Broker 只做转发路由不做业务解析）；Netty 的 \`DefaultFileRegion\`（transferTo）底层封装 sendfile 实现文件高速传输；而**业务网关需要做接口报文加解密、压缩、协议转换时无法零拷贝**（因为必须进用户态 CPU 修改字节内容）。

### 原理剖析
为什么 Kafka 文件压缩后反而更高效，也解释了零拷贝适用边界：Producer 把压缩后的字节批次原样 append 到 Broker 磁盘日志，Broker 消费下发时用 sendfile 直接把磁盘上的压缩字节流原封不动发给 Consumer，解压发生在 Consumer 侧——全链路 Broker 不拆包不改内容，sendfile 直接直达网卡，减少了中间反序列化与内存分配 GC。而 RocketMQ 早期采用 mmap 映射文件（MappedByteBuffer）写入 CommitLog，是因为它写入前需要修改文件头 Magic/长度等字段，mmap 允许像操作本地字节数组一样修改文件内容而无需多次系统调用，顺序写页缓存+异步刷盘同样极快（RocketMQ 也有 TransientStorePool 堆外内存写加速可选）。

### 代码示例
\`\`\`java
// Java 零拷贝 FileChannel.transferTo 示例（底层在 Linux 上直接调用 sendfile64）
try (RandomAccessFile file = new RandomAccessFile("data.tar", "r");
     FileChannel fileChannel = file.getChannel();
     SocketChannel socketChannel = SocketChannel.open(new InetSocketAddress("127.0.0.1", 9000))) {

    long position = 0;
    long count = fileChannel.size();
    // transferTo 将 FileChannel 数据直接传输到目标可写通道（SocketChannel）
    // 底层内核执行 sendfile，绕过用户空间 byte[] 缓冲区
    while (position < count) {
        long transferred = fileChannel.transferTo(position, count - position, socketChannel);
        position += transferred;
    }
}
\`\`\`
\`\`\`java
// 对比：mmap 适合对文件进行随机读写的场景（注意 mmap 内存回收由 GC Cleaner 清理 MappedByteBuffer，
// 不要映射超大几十 G 文件后立刻 delete 文件以为马上释放磁盘——Windows 下可能锁文件，Linux 下延迟释放）
RandomAccessFile raf = new RandomAccessFile("big-index.bin", "rw");
MappedByteBuffer mapped = raf.getChannel().map(FileChannel.MapMode.READ_WRITE, 0, raf.length());
// mapped.position(1024); int v = mapped.getInt(); 直接按内存偏移读写，由内核缺页机制按需换入物理页
\`\`\`

### 常见追问
「mmap 映射了 100GB 文件会把堆内存撑爆 OOM 吗？」——MappedByteBuffer 映射的是虚拟内存地址空间，受的是进程虚拟地址空间和页缓存限制，不会直接计入 JVM -Xmx 堆内存，访问页面时触发缺页中断由内核加载进 Page Cache；不过大 MappedByteBuffer 对象本身若被强引用不释放，Cleaner 未执行会导致堆外映射长期占用无法 unmap。`,
        relatedPointIds: ['java-io-nio', 'mq-rabbitmq-kafka', 'os-process-thread-memory'],
        relatedDocs: [
          { text: '阅读：IO / NIO 模型', link: '/java/core#io-nio' },
          { text: '阅读：消息队列核心模型（RabbitMQ 与 Kafka）', link: '/java/middleware#mq' }
        ]
      },
      {
        id: 'cs-plus-07',
        question: '协程（Coroutine）、线程（Thread）和 Java 虚拟线程是什么关系？有栈协程和无栈协程有什么区别？',
        tags: ['协程', '线程', 'Go goroutine', '虚拟线程'],
        difficulty: '进阶',
        answer: `### 参考答案
- 核心维度对比：
  - **内核线程（Thread）**：OS 内核调度的最小执行单位，上下文切换需要陷入内核态（保存 CPU 寄存器、切换页表/TSS 等），调度时机由 OS 抢占式决定；栈大小通常固定几 MB。
  - **协程（Coroutine）**：运行在**用户态**的轻量级执行流，协程之间的切换由应用程序/语言运行时（Runtime）在用户空间完成，**不陷入内核态、OS 完全无感知**；初始栈极小（如 Go goroutine 初始仅 2KB，且支持按需动态扩缩容）。
- 有栈协程 vs 无栈协程：
  - **有栈协程（Stackful Coroutine）**：每个协程有自己独立的调用栈（保存函数调用层级、局部变量、指令指针 PC），可以在**任意深层函数调用内部**发起挂起（yield / 阻塞 IO 挂起）并把控制权交回调度器，之后从断点恢复栈现场继续执行。代表：Go 的 goroutine、Lua coroutine、Java 虚拟线程（Continuation 实现）、libco。
  - **无栈协程（Stackless Coroutine）**：借用外层线程的调用栈，只能在协程体**顶层或编译器改写后的特定挂起点（await / yield）**挂起，不能深入子函数调用栈内部挂起；本质上是编译器把 async 函数拆成一个**有限状态机（State Machine）类**，局部变量变成类的成员变量保存在堆对象里，恢复时通过 switch(state) 跳到上次断点继续执行。代表：Python asyncio 协程、C# async/await、JavaScript async/await、Rust async/.await、Kotlin suspend 编译态（Kotlin 基于 CPS 状态机改写）。
- 与 Java 虚拟线程的关系：Java 21 的虚拟线程本质上是 JVM 平台层实现、**由 JVM 自动调度的有栈协程**——对开发者完全透明（无需 await/async 关键字染色，方法签名不用改），你在普通同步 Java 代码里任何地方阻塞 IO 都可以被 JVM 挂起并在恢复时接着执行。
- 「函数着色（Function Coloring）」痛点：无栈协程（如 Python asyncio / JS async/await）存在 async 函数只能被 async 函数 await 的传染性问题（接口一旦改成异步，从 Controller 到 Service 到 DAO 所有调用链签名都要加 async）；虚拟线程没有这个痛点，老 Spring MVC 代码几乎不改一行就能获得异步非阻塞的调度收益（但要注意 JDBC 连接池物理连接数限制仍在，虚拟线程再多，数据库连接池只有 20 个连接也只能并发查 20 个）。

### 原理剖析
协程切换开销小是因为省掉了内核态切换：内核调度线程要切换 TLB（页表缓存）、刷新部分 CPU 缓存并做权限级检查，开销在微秒级；而用户态有栈协程切换只需保存几个被调用者保存寄存器（Callee-saved registers）和栈指针 SP，切换到目标协程栈指针并恢复寄存器跳转 PC，开销仅几十纳秒。但协程不会凭空变快 CPU 计算——单个协程若在纯 CPU 死循环中不主动 yield（用户态协作式调度非抢占），同一线程上的其他协程都会被饿死；只有遇到阻塞 IO（被 Runtime 拦截接管到底层 epoll/IOCP 多路复用器）或显式让出时才会调度走。

### 代码示例
\`\`\`go
// Go goroutine：在任意深度函数内部发起 IO，语言 runtime 自动挂起协程并调度其他协程
package main

import (
	"fmt"
	"net/http"
	"sync"
)

func fetch(url string) string {
	resp, err := http.Get(url) // 内部网络阻塞时 goroutine 被 runtime 挂起，不占内核线程
	if err != nil {
		return "error"
	}
	defer resp.Body.Close()
	return resp.Status
}

func main() {
	var wg sync.WaitGroup
	for i := 0; i < 100; i++ {
		wg.Add(1)
		go func(id int) { // 启动一个轻量协程，开销远小于 OS 线程
			defer wg.Done()
			fmt.Println(id, fetch("https://example.com"))
		}(i)
	}
	wg.Wait()
}
\`\`\`

### 常见追问
「Go 的 goroutine 和 Java 虚拟线程调度器有什么异同？」——两者底层都是 M:N 调度（M 个用户协程映射到 N 个 OS 线程），Go 早期用全局队列后来改为每个逻辑处理器 P 维护本地队列 + 工作窃取（Work Stealing）与网络轮询器 netpoller；Java 虚拟线程调度器基于 ForkJoinPool（work-stealing）作为载体线程池，同样内部有专门的 Poller 线程组接管 JDK NIO 非阻塞 Socket 事件。`,
        relatedPointIds: ['concurrent-virtual-thread', 'os-process-thread-memory', 'java-io-nio'],
        relatedDocs: [
          { text: '阅读：Java 并发进阶：虚拟线程（JDK 21）', link: '/java/jvm-concurrency#modern-concurrency' },
          { text: '阅读：进程与线程基础', link: '/cs-basics/os-network#操作系统核心' }
        ]
      },
      {
        id: 'cs-plus-08',
        question: '线上 Linux 服务器常用排障命令组合：统计访问 Top IP、找大文件、查端口进程、查文件句柄泄漏怎么敲？',
        tags: ['Linux命令', 'awk', '日志分析', 'lsof'],
        difficulty: '基础',
        answer: `### 参考答案
- 日志实时追踪与过滤（Java 日志文件常很大，禁止直接 vim/cat 打开 10GB 文件导致内存暴涨）：
  - \`tail -n 200 -f app.log\` 实时滚动；管道过滤 \`tail -f app.log | grep --line-buffered "ERROR"\`（加 \`--line-buffered\` 防 grep 块缓冲导致半天不输出新日志！）。
  - 按时间段截取日志用 sed：\`sed -n '/2026-12-29 14:00:00/,/2026-12-29 14:10:00/p' app.log\`（要求日志每行都有固定时间戳前缀，多行堆栈可能漏尾部）。
- 分析 Nginx 访问日志（access.log）统计热点与异常：
  - Top 10 访问 IP：\`awk '{print $1}' access.log | sort | uniq -c | sort -nr | head -10\`。
  - Top 10 慢接口或状态码分布：\`awk '{print $9}' access.log | sort | uniq -c | sort -nr\`（$9 是 HTTP 状态码列，具体列号以实际日志格式为准，面试官更喜欢听你「先确认日志分隔列下标」的细节）。
  - 统计状态码非 200 的 IP 来源。
- 磁盘空间满（\`No space left on device\`）排查：
  - 先看分区容量 \`df -h\`，再逐级定位大目录 \`du -h --max-depth=1 /data | sort -hr | head -20\`（du 统计目录递归真实占用块，df 看文件系统总体剩余）。
  - **df 显示满了但 du 加起来远小于 df**——经典「已删除但仍被进程占用的文件」：进程打开了某日志文件后外部执行了 \`rm\` 删除，文件名消失但 inode 和磁盘块未释放，直到进程关闭句柄才释放空间。用 \`lsof | grep deleted\` 找到占用进程，重启对应进程或 \`truncate -s 0 /proc/<PID>/fd/<fd号>\` 安全清空内容释放空间（不要直接 kill 重要业务前先确认）。
- 端口与进程互查：
  - \`lsof -i :8080\` 或 \`ss -lntp | grep 8080\` 查看哪个进程占用 8080 端口；\`netstat -ano | findstr 8080\` 是 Windows 下对应命令。
  - 查看某进程打开了哪些文件/网络连接：\`lsof -p 12345\`。
  - 文件句柄泄漏检查：\`ls /proc/12345/fd | wc -l\` 统计进程当前打开的 fd 数量，配合 \`lsof -p 12345 | awk '{print $5}' | sort | uniq -c\` 看是 socket 泄漏还是普通文件未 close 泄漏，并与系统上限 \`cat /proc/12345/limits | grep "open files"\` 对比。

### 原理剖析
Linux 一切皆文件：磁盘文件、Socket 连接、管道、终端设备在进程内部都表现为文件描述符（File Descriptor，本质是一个非负整数索引，指向进程 fd 表，再指向内核 open file table）。每个进程打开文件数默认软限制常为 1024（ulimit -Sn），不关闭 FileInputStream / Socket 的程序跑久了会报 \`Too many open files\`——面试经常跟「Tomcat 报 Too many open files 怎么查」结合考。sort 排序大文件默认在内存排序，数据量极大时 sort 会用 /tmp 临时磁盘文件分治合并（可用 -T 指定临时目录防 /tmp 小分区写满）。

### 代码示例
\`\`\`bash
# 1. 实时输出 ERROR 日志并保留行缓冲，避免看不到最新日志
tail -F app.log | grep --line-buffered -E "ERROR|Exception"

# 2. Nginx access.log 统计访问最频繁的前 10 个 IP（假设第 1 列是 remote_addr）
awk '{print $1}' access.log | sort -k1,1 | uniq -c | sort -nr | head -n 10

# 3. 统计非 200 请求的状态码分布
awk '$9 != 200 {print $9}' access.log | sort | uniq -c | sort -nr

# 4. 找出 /data 目录下超过 500MB 的大文件并按大小倒序排列
find /data -type f -size +500M -exec ls -lh {} + | awk '{print $5, $9}' | sort -hr | head -20

# 5. 查看被进程占用但已删除的大文件（解决 df 满 du 不满）
lsof -nP | grep '(deleted)'

# 6. 按端口查进程并看该进程 fd 使用数
PID=$(ss -lntp | grep ':8080' | grep -oP 'pid=\\K[0-9]+' | head -1)
echo "PID=$PID, open fds=$(ls /proc/$PID/fd | wc -l)"
cat /proc/$PID/limits | grep "Max open files"
\`\`\`

### 常见追问
「\`grep -C 10\`、\`-A 20\`、\`-B 5\` 参数分别什么意思？」——查异常堆栈极常用：-A（After）打印匹配行及其后 N 行，-B（Before）前 N 行，-C（Context）前后各 N 行（如 \`grep -A 30 "Exception" app.log\` 看完整异常栈）。`,
        relatedPointIds: ['linux-git-basic', 'os-process-thread-memory'],
        relatedDocs: [
          { text: '阅读：Linux、Git 与容器部署基本功', link: '/cs-basics/os-network#linux-git' }
        ]
      },
      {
        id: 'cs-plus-09',
        question: 'Git merge 和 rebase 区别是什么？reset 三种模式、已推送代码回滚为什么用 revert 而不是 reset？',
        tags: ['Git', 'merge vs rebase', 'reset', 'revert'],
        difficulty: '高频',
        answer: `### 参考答案
- merge vs rebase：
  - \`git merge\`：把两个分支历史合并，生成一个合并提交（merge commit），完整保留真实分支拓扑与开发轨迹；多人协作的公共分支（main / develop）合并特性分支用 merge 安全。
  - \`git rebase\`（变基）：把当前特性分支上的一系列提交「摘下来」，以目标分支最新提交为新的基底**重新逐个重演生成新的提交对象（commit hash 会变！）**，历史呈一条干净的直线。
  - 黄金法则：**绝不对自己已经 push 到公共远程仓库、别人可能已基于它开发的提交执行 rebase 后强推（git push -f）**——改写公共提交哈希会让所有协作者的本地历史与远程分叉，强推甚至覆盖队友代码。只有自己的私有分支推上去前想整理提交记录（如 squash 合并多个临时 fix 提交）才用 rebase -i（交互式变基）。
- git reset 三种模式（移动当前分支指针指向目标 commit）：
  | 模式 | 提交历史 HEAD | 暂存区 Staging Area | 工作区 Working Directory |
  | --- | --- | --- | --- |
  | \`git reset --soft <commit>\` | 回退移动 | 不变（保留） | 不变（保留） | → 适合「刚提交发现少提交一个文件，想撤回 commit 重新合并一次提交」 |
  | \`git reset --mixed <commit>\`（默认） | 回退移动 | **重置回目标状态** | 不变（保留） | → 适合「刚 commit 还没 add 的状态重新改代码」 |
  | \`git reset --hard <commit>\` | 回退移动 | **强制清空重置** | **强制覆盖丢弃修改！** | → 危险，会丢掉未提交代码（只能借助 git reflog 找回已提交部分） |
- 为什么已 push 的代码回滚线上版本用 \`git revert <commit>\` 而不是 \`git reset --hard\` + force push：
  - \`git revert\` 的原理是**生成一个新的「反向提交（inverse commit）」**，内容是把指定提交引入的改动反向抵消掉，**不改变原有公共提交历史**。推送到远程只需要正常 push，队友 pull 时也能干净合并，不会引发历史分叉或代码丢失。
  - \`git reset --hard\` + \`git push -f\` 直接抹掉远程分支上的某次提交历史（改写共享历史），如果队友本地还有该提交，下次 pull 会把旧代码又 merge 回来（鬼故事：回滚的代码又复活了）。
- cherry-pick：\`git cherry-pick <commitHash>\` 把别的分支上的某个或某几个指定提交单独摘到当前分支（同样生成新 commit hash），常用于「hotfix 分支修了 bug，单独合到 release 分支，但不把特性分支其他半成品功能带过去」。Git Flow 与 Trunk-Based Development（主干开发、短生命周期特性分支）中 cherry-pick 都很常见。

### 原理剖析
为什么 rebase 会改变 commit hash？因为 Git 提交对象的哈希计算包含：树对象 tree（文件快照）、父提交哈希 parent 指针、作者/提交者信息、时间戳和提交说明 message。rebase 把提交放到新的 base 上重演时，parent 指针变了（提交内容和冲突解决后的 tree 也可能微调），所以 commit hash 必然改变，Git 内部其实是创建了一串全新的 commit 然后把当前分支标签移到最后一个 commit。而 revert 只是创建一个「diff 取反」的全新 commit 接在当前分支末尾，原 commit 及其后代依然完好无损地留在 DAG（有向无环图）里。

### 代码示例
\`\`\`bash
# 场景 1：刚提交了一次代码，发现忘加了一个配置文件，想合并进上一个 commit（未 push）
git add application.yml
git commit --amend --no-edit

# 场景 2：本地有 3 次临时提交想整理成 1 个干净提交（仅私有分支未 push 或 force-with-lease）
git rebase -i HEAD~3
# 在弹出的编辑器里把后两个 pick 改为 s (squash) 保存

# 场景 3：线上版本要紧急回滚某个已经在 main 上的坏提交 abc1234（安全可推送）
git checkout main
git pull origin main
git revert --no-edit abc1234
# 如果是 merge 产生的提交，revert 需要指定主线 -m 1：
# git revert -m 1 <merge_commit_hash>
git push origin main

# 场景 4：万一真的误执行了 git reset --hard 把本地提交弄丢了，用 reflog 救命（90 天内有效）
git reflog --date=iso
git reset --hard HEAD@{2}   # 按 reflog 记录恢复到之前的提交位置

# 安全强推替代 force（若一定要强推自己的特性分支，避免覆盖队友刚推的提交）
git push --force-with-lease origin feature/login
\`\`\`

### 常见追问
「rebase 过程中发生冲突怎么处理或放弃？」——解决冲突文件后 \`git add\`，然后 \`git rebase --continue\` 继续重演下一个提交；想回到 rebase 之前状态随时执行 \`git rebase --abort\`（只要还没继续到不可逆或手动 reset 就不会丢原分支引用，分支原位置在 reflog 里都有记录）。`,
        relatedPointIds: ['linux-git-basic'],
        relatedDocs: [
          { text: '阅读：Linux、Git 与容器部署基本功', link: '/cs-basics/os-network#linux-git' }
        ]
      },
      {
        id: 'cs-plus-10',
        question: '从输入一个后端接口 URL 到接口返回 JSON，后端视角完整经历了哪些核心环节？',
        tags: ['全链路', 'DNS', 'CDN', 'Tomcat', 'Spring MVC'],
        difficulty: '高频',
        answer: `### 参考答案
按链路顺序拆成六步（面试时画链路图，每层提一句「我负责或关注什么」）：
1. **DNS 解析（找 IP）**：浏览器先查自身缓存 → 本机 hosts 文件与系统 DNS 缓存（\`ipconfig /displaydns\`）→ 向运营商 Local DNS 发起递归查询 → Local DNS 若未缓存则依次向根服务器（Root，告知 .com 在哪）、顶级域服务器（TLD）、权威 DNS 发起**迭代查询**获取 A 记录（IPv4）或 AAAA（IPv6）。若域名接了 CDN，返回 CNAME 指向 CDN 调度域名，由 CDN GSLB（全局负载均衡）按用户地理位置/运营商返回最近的**边缘节点 IP**。
2. **网络连接建立**：若静态资源在 CDN 命中缓存直接由 CDN 返回（无需回源到源站）；动态 API 请求穿透到源站 SLB（负载均衡器，如 LVS 四层转发 + Nginx 七层转发）。客户端与 SLB 建立 TCP 三次握手 + HTTPS TLS 握手（公网 HTTPS 链路可能由 SLB/Nginx 卸载 SSL，内网 SLB 到后端 Tomcat 走明文 HTTP，也可全链路 HTTPS）。
3. **Nginx / 网关层**：反向代理按 location / upstream 转发到后端 Spring Boot 服务实例（负载均衡策略轮询/权重/ip_hash/least_conn）；网关层做统一鉴权（校验 JWT 签名与过期）、限流、黑白名单、跨域头处理。
4. **Servlet 容器层（Tomcat 内嵌）**：Tomcat Connector（默认 NIO 协议）监听端口接受 TCP 连接，acceptor 线程接收连接注册到 Poller（epoll），数据可读时交给 Tomcat Worker 工作线程池执行；将 HTTP 请求报文解析封装成 \`HttpServletRequest\`、响应封装成 \`HttpServletResponse\`。
5. **Spring 框架层**：进入 Servlet 入口（DispatcherServlet / Spring MVC）→ 经过 FilterChain（Tomcat 过滤器链，如 Spring Security 过滤器链就是一串 Filter 做认证授权）→ DispatcherServlet 通过 HandlerMapping 找到目标 Controller 方法 → HandlerAdapter 处理参数解析（@RequestBody 走 HttpMessageConverter 用 Jackson 反序列化 JSON 为 Java 对象；@Valid 触发参数校验抛 MethodArgumentNotValidException）→ 调用 Service 业务逻辑（事务代理、查 Redis/DB、RPC 调用）→ 结果对象经 HttpMessageConverter 序列化为 JSON → 经过 @ControllerAdvice 若中途抛异常则统一拦截转成统一错误响应。
6. **响应回程**：Tomcat 将 JSON 字节写入 HTTP 响应体返回 → Nginx 原样回传 → 若前面走了 CDN/代理按 HTTP Cache-Control 决定是否缓存 → 客户端接收响应渲染或处理。

### 原理剖析
这道题面试官主要考察「你是否分得清容器线程、框架组件、网络层级」，最容易丢分的点有三个：
- 把 Servlet Filter 和 Spring Interceptor（HandlerInterceptor）混为一谈：Filter 属于 Servlet 容器规范，DispatcherServlet **之前**执行，能拦下所有请求（包括静态资源，如果映射到 /*）；Interceptor 属于 Spring MVC 规范，在 DispatcherServlet **之后**、目标 Controller 方法执行前后执行，无法拦截不经过 Spring MVC 的请求。Spring Security 本质是 Filter 链（DelegatingFilterProxy → FilterChainProxy → 十几个 Security Filter），不是 MVC Interceptor。
- Tomcat NIO 连接器并不等于应用层业务不阻塞：Tomcat NIO 的 Poller 线程只做网络读写多路复用，业务方法依然在 Worker 工作线程池里**同步阻塞**执行 JDBC 查询（JDBC 驱动本身主流是阻塞 Socket IO），所以慢 SQL 占满 Tomcat 线程池时 Tomcat maxThreads（默认 200）打满，新请求在 Accept Queue / 队列里等待。
- 反向代理缓冲（Nginx proxy_buffering）：Nginx 默认开启 proxy_buffering on，会先把后端完整响应读下来存内存/临时文件再慢慢发给慢速客户端，保护后端 Tomcat 线程不会被慢客户端拖死；但对 SSE 大模型流式输出，必须对 SSE 接口关闭缓冲（Nginx 配置 \`proxy_buffering off\` 或响应头 \`X-Accel-Buffering: no\`），否则 token 全攒在 Nginx 缓冲里最后一次性吐出来，流式打字机效果就没了！

### 代码示例
\`\`\`java
// 自定义 Filter（Servlet 规范，执行时机早于 Interceptor）
@Component
@Order(1)
public class TraceIdFilter extends OncePerRequestFilter {
    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res,
                                    FilterChain chain) throws ServletException, IOException {
        String traceId = UUID.randomUUID().toString().replace("-", "");
        MDC.put("traceId", traceId); // 日志链路追踪埋点，配合 finally MDC.remove 防 ThreadLocal 泄漏
        try {
            chain.doFilter(req, res);
        } finally {
            MDC.remove("traceId");
        }
    }
}
\`\`\`
\`\`\`nginx
# Nginx 反代 Spring Boot 标准配置（含 SSE 流式透传防缓冲设置）
location /api/ {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_read_timeout 300s; # SSE 长连接超时调大，防止 60s 无新 token 被 Nginx 切断

    # AI 流式接口建议关闭代理缓冲（也可让后端返回 X-Accel-Buffering: no 自动关掉 Nginx 缓冲）
    proxy_buffering off;
}
\`\`\`

### 常见追问
「Nginx 的 proxy_buffering 和 proxy_cache 区别是什么？」——proxy_buffering 是把单个请求的响应暂存起来保护慢客户端连接，跟缓存命中无关；proxy_cache 是真正把响应缓存到磁盘/内存供后续多个不同用户的相同请求直接复用。`,
        relatedPointIds: ['net-http-https', 'net-tcp-udp', 'nginx-gateway-proxy', 'springmvc-rest'],
        relatedDocs: [
          { text: '阅读：HTTP / HTTPS 与 TLS', link: '/cs-basics/os-network#http-https' },
          { text: '阅读：Spring MVC 与 RESTful API', link: '/java/spring-data#springmvc' }
        ]
      }
    ]
  }
]
