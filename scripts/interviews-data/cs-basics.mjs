// 计算机基础方向面试题库数据（ESM）
// 导出命名常量 sets：题库对象数组，每个元素包含 slug、title、category、description、questions。
// questions 元素结构：{ id, question, tags, difficulty, answer(Markdown 模板字符串), relatedPointIds, relatedDocs }

export const sets = [
  {
    slug: 'network-os',
    title: '计算机网络与操作系统八股',
    category: 'cs-basics',
    description: '覆盖 TCP 三次握手/四次挥手/可靠传输、HTTPS 与 HTTP 缓存跨域、进程线程与死锁、虚拟内存 LRU、Linux 线上排障、Docker 与 Nginx。',
    questions: [
      {
        id: 'cs-tcp-handshake-01',
        question: 'TCP 三次握手全过程及为什么不是两次或四次？SYN 洪泛攻击原理与防御手段有哪些？',
        tags: ['TCP', '三次握手', 'SYN 洪泛'],
        difficulty: '基础',
        answer: `### 参考答案
- 三次握手：1) 客户端发 SYN（seq=x）进入 SYN_SENT；2) 服务端回 SYN+ACK（seq=y, ack=x+1）进入 SYN_RCVD；3) 客户端回 ACK（ack=y+1），双方进入 ESTABLISHED。握手过程同步了双方初始序列号 ISN 和最大报文段参数，并确认双向通道可达。
- 为什么不是两次：若两次，服务端发出 SYN+ACK 后直接就认为连接建立并分配资源，但客户端可能因网络超时重发过“历史残留”的旧 SYN：客户端收到迟到的旧 SYN 回复会回复 RST 拒绝，而服务端资源已经白白分配且误以为连接有效。第三次握手是客户端明确确认“我收到了你的序列号”的唯一途径。
- 为什么不是四次：服务端回复的 SYN 和 ACK 没有数据依赖（不像挥手时可能有未发完的数据），可以合并在一个报文里，合并能减少一个 RTT。
- SYN 洪泛攻击：攻击者用伪造源 IP 发送海量 SYN，服务端回 SYN+ACK 后收不到 ACK，大量半连接（SYN_RCVD）堆积在 backlog/半连接队列耗尽内存与槽位，导致正常用户无法握手。
- 防御：开启 syncookies（SYN 队列满时不立即分配连接资源，把状态编码进序列号 cookie 返回，收到合法 ACK 再重建连接）、增大半连接队列 tcp_max_syn_backlog、减少 SYN+ACK 重传次数 tcp_synack_retries、防火墙/云清洗限流过滤伪造 IP。

### 原理剖析
ISN（初始序列号）不能固定为 0，否则同一四元组旧连接的迟到报文可能与新连接序列号重叠而被误接收，因此现代内核使用时间戳/随机化初始序列号。服务端维护两个关键队列：半连接队列（SYN Queue，存 SYN_RCVD 状态套接字）和全连接队列（Accept Queue，已完成三次握手等待 accept() 取走的连接）。如果全连接队列满了且 tcp_abort_on_overflow=0，服务端通常会忽略后续 ACK 让客户端重传 ACK，但极端溢出时也会发送 RST（这就是为什么有时服务端日志丢连接或客户端报 connection reset）。syncookies 本质把 MSS 索引、时间戳、端口哈希与密钥哈希编码到 SYN-ACK 的序列号中，实现无状态验证，代价是无法使用部分 TCP 高级选项扩展信息（现代内核已通过 timestamp 编码缓解）。

### 代码示例
\`\`\`text
客户端                                         服务端
  |  SYN, seq = x            (SYN_SENT)           |
  | ------------------------------------------->  | 收到后分配或暂存状态，进入 SYN_RCVD
  |                                              |
  |  SYN = 1, ACK = 1, seq = y, ack = x + 1      |
  | <------------------------------------------- |
  |                                              |
  |  ACK = 1, seq = x + 1, ack = y + 1           |
  | ------------------------------------------->  | 收到后进入 ESTABLISHED，放入 accept 队列
  | (ESTABLISHED)                                |
\`\`\`

\`\`\`bash
# Linux 查看/调整 SYN 防护相关内核参数
sysctl net.ipv4.tcp_syncookies            # 1 表示开启 syncookies
sysctl net.ipv4.tcp_max_syn_backlog       # 半连接队列最大长度
sysctl net.ipv4.tcp_synack_retries        # 服务端 SYN+ACK 最大重传次数（默认 5）
ss -s                                     # 查看当前 TCP 连接各状态统计（SYN-RECV 暴涨警惕攻击）
\`\`\``,
        relatedPointIds: ['net-tcp-udp'],
        relatedDocs: [
          { text: '阅读：TCP 与 UDP 核心', link: '/cs-basics/os-network#tcp-udp' }
        ]
      },
      {
        id: 'cs-tcp-wait-01',
        question: 'TCP 四次挥手过程？为什么 TIME_WAIT 要等待 2MSL？线上出现大量 TIME_WAIT 如何处理？',
        tags: ['四次挥手', 'TIME_WAIT', '2MSL'],
        difficulty: '高频',
        answer: `### 参考答案
- 四次挥手（以主动关闭方 A 与被动关闭方 B 为例）：1) A 发 FIN(seq=u)，进入 FIN_WAIT_1；2) B 收到回 ACK(ack=u+1)，进入 CLOSE_WAIT，A 收到后进入 FIN_WAIT_2（半关闭状态，B 仍可继续发数据）；3) B 数据发完后发 FIN + ACK(seq=v, ack=u+1)，进入 LAST_ACK；4) A 收到 FIN 回 ACK(ack=v+1)，进入 TIME_WAIT，B 收到 ACK 立即关闭进入 CLOSED。A 在 TIME_WAIT 等满 2MSL 后彻底关闭。
- 为什么可能只有三次挥手：被动关闭方若没有剩余数据要发，ACK 和 FIN 可以合并在一个包里发（同时关闭），就变成三次。
- 为什么 TIME_WAIT 等 2MSL（Maximum Segment Lifetime，最大报文生存时间，Linux 中通常定义为 30s，2MSL=60s）：1) 确保最后一个 ACK 能到达对端——若最后一个 ACK 丢失，B 会重传 FIN，A 在 TIME_WAIT 期间收到重传 FIN 可重发 ACK；如果 A 直接 CLOSED，B 重传 FIN 只会收到 RST 导致异常。2) 让本次连接所有迷路的旧报文在网络中自然消亡，避免残留报文干扰紧接着复用相同四元组的新连接（2MSL 覆盖“一去一回”的最大存活时间）。
- 大量 TIME_WAIT：主动关闭方（如短连接的 HTTP 代理、频繁新建短连接的客户端）才会大量处于 TIME_WAIT。优先改为长连接/连接池（keep-alive、HTTP/2 多路复用）减少连接创建销毁；运维参数调优如 tcp_tw_reuse=1（只允许客户端侧复用 TIME_WAIT 套接字发起新外连，需配合 tcp_timestamps 开启）、适当开启 tcp_max_tw_buckets、服务端可考虑负载均衡源地址/端口范围（SO_REUSEADDR 不能复用 TIME_WAIT 端口给同四元组，Linux 客户端 connect 会自动避开 TIME_WAIT 四元组或靠 tcp_tw_reuse）。不要盲目设置 tcp_tw_recycle（NAT 环境下会导致连接异常且 Linux 4.12+ 已移除该参数）。

### 原理剖析
CLOSE_WAIT 大量堆积和 TIME_WAIT 大量堆积原因完全不同：CLOSE_WAIT 在被动关闭方（通常是服务端）上，表示对端已经发 FIN 了，而本机应用程序没有调用 close()（常见原因是业务代码忘记关闭 Socket、连接池连接泄漏、线程卡在业务处理没走到关闭逻辑），这属于代码/资源泄漏问题而非内核 TIME_WAIT 问题。TIME_WAIT 期间内核仍保留该四元组的控制块（timet wait 不包含完整 tcp_sock 开销时较小，但依然占用 conntrack 表项和本地临时端口资源，若客户端 ephemeral 端口耗尽且 TIME_WAIT 未过期会导致 connect 失败 Cannot assign requested address）。2MSL 的本质是“协议状态机容错窗口”，不应随意在应用层绕过。

### 代码示例
\`\`\`text
主动关闭方 A                                     被动关闭方 B
   |                  FIN (seq=u)                  |
   | --------------------------------------------> | (CLOSE_WAIT)
   | (FIN_WAIT_1)                                  |
   |                  ACK (ack=u+1)                 |
   | <-------------------------------------------- |
   | (FIN_WAIT_2)       ... B 继续发送剩余数据 ...   |
   |                  FIN,ACK (seq=v, ack=u+1)      |
   | <-------------------------------------------- | (LAST_ACK)
   |                  ACK (ack=v+1)                 |
   | --------------------------------------------> | (CLOSED)
   | (TIME_WAIT 持续 2MSL 后转 CLOSED)              |
\`\`\`

\`\`\`bash
# 统计各 TCP 状态数量，区分 TIME-WAIT 与 CLOSE-WAIT
ss -tan | awk 'NR>1 {print $1}' | sort | uniq -c | sort -nr

# 查看 Linux 内核连接跟踪/复用配置（谨慎修改）
sysctl net.ipv4.tcp_tw_reuse              # 建议 1（仅客户端主动发起连接复用 TIME_WAIT）
sysctl net.ipv4.tcp_timestamps            # 需为 1（配合时间戳防序列号回绕）
sysctl net.ipv4.tcp_max_tw_buckets        # TIME_WAIT 桶上限，超过会直接销毁最旧的 TW
\`\`\``,
        relatedPointIds: ['net-tcp-udp'],
        relatedDocs: [
          { text: '阅读：TCP 连接管理', link: '/cs-basics/os-network#tcp-udp' }
        ]
      },
      {
        id: 'cs-tcp-udp-reliable-01',
        question: 'TCP 与 UDP 区别、TCP 如何保证可靠传输？什么是粘包拆包以及如何解决？',
        tags: ['可靠传输', '滑动窗口', '粘包拆包'],
        difficulty: '高频',
        answer: `### 参考答案
- TCP 面向连接、可靠字节流、有拥塞与流量控制、开销较大（头部至少 20 字节）；UDP 无连接、面向数据报（保留消息边界）、不保证到达与顺序、头部仅 8 字节、延迟低，适合音视频实时流、DNS、QUIC（QUIC 在 UDP 之上自研可靠与拥塞控制）。
- TCP 可靠传输四大机制：1) 序号与确认应答 ACK（累积确认，接收方确认“下一个期望收到的字节序号”）；2) 超时重传（RTO 根据 RTT 动态计算且指数退避）与快速重传（收到 3 个重复 ACK 不等超时立即重传丢失段）；3) 流量控制（接收方通过 rwnd 窗口通告自身接收缓冲剩余空间，防接收方被打爆，零窗口探测持续询问）；4) 拥塞控制（慢启动 cwnd 指数增长 → 拥塞避免 cwnd 线性增长 → 超时则 ssthresh 减半 cwnd 归 1 → 3 个重复 ACK 触发快重传与快恢复 ssthresh 减半 cwnd=ssthresh 后线性增长）。发送窗口 = min(cwnd, rwnd)。
- 粘包/拆包根因：TCP 是字节流协议，没有消息边界！发送方因 Nagle 算法合并小包、接收方因滑动窗口与缓冲读取时序，可能一次 read 读到多个业务包或半个业务包。
- 解决方案：固定长度包（不足补齐）、分隔符（如换行符 \n，需转义内容中的分隔符）、长度字段前缀（4 字节 int 表示包体长度，Header+Body，最通用）。

### 原理剖析
Nagle 算法的作用是提高链路利用率：当上一个已发数据尚未被 ACK 时，后续产生的小数据先攒在发送缓冲区，直到收到 ACK 或攒够一个 MSS 再发。这在交互式实时场景（如 Telnet）或低延迟 RPC 中可能引入 40ms 延迟，故低延迟服务通常设置 TCP_NODELAY=1 禁用 Nagle（注意禁用 Nagle 后发送端小包频率增高，接收端若读取太频繁仍会粘包，说明粘包本质是应用层协议问题，跟 Nagle 无因果依赖）。拥塞控制 cwnd 维护在发送端内核，慢启动并不是真的很慢（cwnd 初始一般 10 个 MSS），而是指数增长速度太快容易迅速填满网络。除了流量控制与拥塞控制，接收缓冲区满会触发零窗口，发送端通过窗口探测报文（Window Probe）定期发送避免双方永久死锁。

### 代码示例
\`\`\`java
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.net.Socket;
import java.nio.charset.StandardCharsets;

public class LengthPrefixDemo {
    // 发送端：写 4 字节长度 + UTF-8 消息体
    static void send(Socket socket, String msg) throws Exception {
        DataOutputStream out = new DataOutputStream(socket.getOutputStream());
        byte[] body = msg.getBytes(StandardCharsets.UTF_8);
        out.writeInt(body.length); // 固定 4 字节长度头
        out.write(body);
        out.flush();
    }

    // 接收端：循环先读满 4 字节长度，再精确读满 length 字节消息体，解决拆包/粘包
    static String receive(Socket socket) throws Exception {
        DataInputStream in = new DataInputStream(socket.getInputStream());
        int len = in.readInt(); // readInt 内部循环直到读满 4 字节或 EOF
        if (len < 0 || len > 10 * 1024 * 1024) throw new IllegalArgumentException("非法包长: " + len);
        byte[] body = in.readNBytes(len); // 必须读满 len 字节
        return new String(body, StandardCharsets.UTF_8);
    }
}
\`\`\``,
        relatedPointIds: ['net-tcp-udp', 'java-io-nio'],
        relatedDocs: [
          { text: '阅读：TCP 可靠传输机制', link: '/cs-basics/os-network#tcp-udp' }
        ]
      },
      {
        id: 'cs-https-tls-01',
        question: 'HTTPS 工作原理：TLS 1.2 握手流程、为什么结合非对称与对称加密、什么是前向保密？',
        tags: ['HTTPS', 'TLS 握手', '前向保密'],
        difficulty: '高频',
        answer: `### 参考答案
- HTTPS = HTTP over TLS，提供机密性（对称加密）、完整性（MAC/AEAD 防篡改）与身份认证（CA 数字证书防中间人）。
- TLS 1.2 握手流程（以 ECDHE 密钥交换为例）：1) ClientHello（支持的密码套件、随机数 Random_C、扩展 SNI 域名）；2) ServerHello（选定套件、随机数 Random_S）+ Certificate（服务端证书链）+ ServerKeyExchange（服务端椭圆曲线公钥，用私钥签名）+ ServerHelloDone；3) 客户端验证证书有效性与域名/信任链，生成随机椭圆曲线私钥与公钥，发送 ClientKeyExchange（客户端公钥）+ ChangeCipherSpec + Finished（用协商密钥加密的握手校验）；4) 服务端回 ChangeCipherSpec + Finished，握手完成开始加密传输。
- 为什么混合加密：非对称加密（RSA/ECDSA）运算慢、密钥管理不便，但解决身份认证和密钥安全交换；对称加密（AES-GCM / ChaCha20-Poly1305）加解密极快（支持 CPU AES-NI 硬件指令加速），适合海量业务数据传输。所以非对称用于认证身份并协商出会话密钥，后续数据用会话密钥对称加密。
- 前向保密（PFS）：如果直接用 RSA 公钥加密预主密钥（RSA 密钥交换套件），一旦服务端 RSA 私钥日后泄露，攻击者用保存的历史抓包流量可以解密出所有历史会话密钥。ECDHE 每次握手生成临时的椭圆曲线密钥对（ephemeral），会话密钥由 ECDH(ClientPriv, ServerPub) 与双方 Random 通过 PRF 派生，即使服务端长期私钥泄露也只能伪造未来的签名、无法推算历史会话临时私钥，从而保护历史通信安全。TLS 1.3 直接废弃了静态 RSA 密钥交换，强制 ECDHE 且握手缩短为 1-RTT（会话恢复 0-RTT）。

### 原理剖析
证书信任链验证包含：证书链逐级验签到根 CA（浏览器/OS 预装根证书）、证书是否在有效期内、域名是否匹配 CN 或 SAN（ Subject Alternative Name ）、证书是否被吊销（CRL/OCSP Stapling）。对称加密套件中现代推荐 AEAD 模式（如 TLS_ECDHE_AES_128_GCM_SHA256），同时提供加密与完整性认证，避免早期 CBC 模式面临的 padding oracle 攻击（如 BEAST/Lucky13）。密钥派生最终生成四个密钥：客户端写加密密钥、服务端写加密密钥、客户端 MAC/IV 参数、服务端 MAC/IV 参数（双向不同密钥避免反射攻击）。TLS 1.2 完整握手需要 2 个 RTT，HTTPS 首包延迟较高，生产环境可通过 Session Resumption（Session Ticket）或升级 TLS 1.3 降到 1-RTT / 0-RTT，并在 Nginx 开启 OCSP Stapling 避免客户端向 CA 发起 OCSP 查询卡顿。

### 代码示例
\`\`\`text
Client                                                  Server
  | -- ClientHello (Random_C, 支持的密码套件, SNI) -----> |
  | <- ServerHello (Random_S, 选定 ECDHE_RSA_AES_GCM) --- |
  | <- Certificate (证书链) + ServerKeyExchange(签名) -- |
  | <- ServerHelloDone -------------------------------- |
  | (本地校验证书信任链/域名/有效期)                       |
  | -- ClientKeyExchange (客户端临时公钥) -------------> |
  | -- ChangeCipherSpec + Finished (加密握手摘要) ------> |
  | <- ChangeCipherSpec + Finished --------------------- |
  | ========== 应用数据使用对称会话密钥 AES-GCM 加密 ==========
\`\`\`

\`\`\`bash
# 查看服务端支持的 TLS 协议与握手详情、证书链
openssl s_client -connect example.com:443 -servername example.com -tls1_2
# 使用 openssl 验证证书有效期与签发者
openssl s_client -connect example.com:443 -servername example.com </dev/null 2>/dev/null | openssl x509 -noout -issuer -dates
\`\`\``,
        relatedPointIds: ['net-http-https'],
        relatedDocs: [
          { text: '阅读：HTTP 与 HTTPS', link: '/cs-basics/os-network#http-https' }
        ]
      },
      {
        id: 'cs-http-status-cache-01',
        question: 'HTTP 常见状态码（401/403、301/302、304、502/504）、强缓存与协商缓存（ETag/Cache-Control）及 CORS 预检原理？',
        tags: ['HTTP 状态码', 'HTTP 缓存', 'CORS'],
        difficulty: '高频',
        answer: `### 参考答案
- 401 vs 403：401 Unauthorized 指“未认证”（没登录/Token 过期，需重新登录或刷新 Token）；403 Forbidden 指“已识别身份但无权限访问”（如普通用户访问管理员接口，重登也无用，除非换账号）。
- 301 vs 302：301 永久重定向（搜索引擎会把权重转移到新 URL，浏览器可能缓存重定向）；302 临时重定向（资源只是临时换地址，后续仍请求旧地址，常用于活动页跳转/登录跳转）。注意非幂等方法在 301/302 下浏览器可能改为 GET，语义严格可用 307/308。
- 304 Not Modified：协商缓存命中，服务端告诉浏览器“资源未变，直接用本地缓存”，不传输响应体，大幅节省带宽。
- 502 vs 504：502 Bad Gateway 指网关从上游收到无效响应（如后端进程崩溃、连接被拒绝、返回非 HTTP 协议内容）；504 Gateway Timeout 指网关连得上上游但等待响应超时（如慢 SQL、下游服务卡死）。
- 强缓存 vs 协商缓存：强缓存看 Cache-Control: max-age=秒数（HTTP/1.1，优先于 Expires），命中时直接读浏览器本地不发请求；过期后走协商缓存：请求带 If-None-Match（对应上次 ETag）与 If-Modified-Since（对应 Last-Modified），服务端判断未变返回 304。ETag 基于文件内容哈希生成，比秒级精度的 Last-Modified 更准（能识别一秒内多次修改或修改时间变了但内容没变）。
- CORS 预检：浏览器同源策略限制跨源读写，简单请求（GET/HEAD/POST 且仅表单类 Content-Type 等有限头部）浏览器直接发请求并根据响应头 Access-Control-Allow-Origin 决定 JS 能否读响应；非简单请求（如自定义头 X-Token、application/json 的 POST、PUT/DELETE）浏览器会先自动发 OPTIONS 预检请求询问服务端允许的方法和请求头，预检通过才发真实请求。预检返回 Access-Control-Allow-Methods、Access-Control-Allow-Headers、Access-Control-Max-Age（缓存预检结果秒数）以及 Access-Control-Allow-Credentials（允许携带 Cookie 时 ACAO 不能为 *）。

### 原理剖析
CORS 是浏览器安全机制，服务端到服务端（如 Postman、curl、后端 RestTemplate）跨域调用完全不受限制——因为跨域请求实际上已经发出并到达了服务端，只是浏览器把响应拦截不给前端 JS！所以“CORS 报错”不等于“后端接口不通”。生产中 Nginx 反代时若直接在后端处理 OPTIONS 而不在 Nginx 层短路返回 204，或网关与后端都重复设置了 Access-Control-Allow-Origin 导致值重复为两个 origin，浏览器同样报错。强缓存中文件名带 hash（如 app.a1b2c3.js）可以大胆设置 max-age=31536000, immutable，而 HTML 入口文件设置 no-cache（每次都走协商验证）是前端部署防白屏/版本不一致的标准实践。

### 代码示例
\`\`\`text
# 1. 首次响应：强缓存 1 小时 + 返回 ETag
HTTP/1.1 200 OK
Cache-Control: max-age=3600
ETag: "5f3a9b-2c4d"

# 2. 缓存过期后浏览器发起协商缓存请求：
GET /static/app.js HTTP/1.1
If-None-Match: "5f3a9b-2c4d"
Host: api.example.com

# 若内容未变，服务端返回（无 body）：
HTTP/1.1 304 Not Modified
ETag: "5f3a9b-2c4d"

# 3. CORS 预检请求与响应：
OPTIONS /api/order HTTP/1.1
Origin: https://web.example.com
Access-Control-Request-Method: POST
Access-Control-Request-Headers: content-type,authorization

HTTP/1.1 204 No Content
Access-Control-Allow-Origin: https://web.example.com
Access-Control-Allow-Methods: GET,POST,PUT,DELETE
Access-Control-Allow-Headers: Content-Type,Authorization
Access-Control-Max-Age: 86400
\`\`\``,
        relatedPointIds: ['net-http-https', 'nginx-gateway-proxy'],
        relatedDocs: [
          { text: '阅读：HTTP 协议核心', link: '/cs-basics/os-network#http-https' }
        ]
      },
      {
        id: 'cs-process-thread-01',
        question: '进程与线程的区别是什么？常见进程间通信（IPC）方式有哪些？线程上下文切换有哪些开销？',
        tags: ['进程与线程', 'IPC', '上下文切换'],
        difficulty: '基础',
        answer: `### 参考答案
- 进程是资源分配的最小单位（拥有独立虚拟地址空间、文件描述符表、堆内存），线程是 CPU 调度执行的最小单位（共享所属进程的地址空间、堆、全局变量、打开的文件句柄）。
- 线程私有部分：线程栈（局部变量、栈帧）、程序计数器 PC、寄存器组、线程本地存储 TLS（如 Java 的 ThreadLocal）。同一进程线程间切换开销小于跨进程切换，但数据共享方便的同时也带来并发安全问题，需要加锁同步。
- 常见 IPC 方式：管道 Pipe（无名管道用于亲缘进程、命名管道 FIFO 可用于任意进程）、消息队列（内核维护的消息链表，有边界）、共享内存（最快，多块进程直接映射同一物理页，但需要配合信号量互斥）、信号量 Semaphore（同步计数而非大量传数据）、信号 Signal（异步通知事件）、套接字 Socket（支持跨主机网络通信，本机 Unix Domain Socket 开销更低）。
- 上下文切换开销：保存当前线程 CPU 寄存器/PC/栈指针到内核栈并加载新线程上下文（直接成本，微秒级）；更主要的是间接成本——TLB 缓存失效（跨进程切换导致页表缓存清空，内存访问变慢，线程切换同进程页表共享则无 TLB 抖动）、CPU L1/L2/L3 缓存污染/冷启动、内核态与用户态切换、调度器锁竞争。线程过多频繁竞争锁会导致上下文切换风暴。

### 原理剖析
Linux 中线程（轻量级进程 LWP）实际上也是通过 clone() 系统调用创建的 task_struct 结构，与 fork() 的区别在于 clone 传入 CLONE_VM、CLONE_FILES、CLONE_SIGHAND 等标志位共享地址空间、文件描述符与信号处理。fork() 创建进程时早期 Linux 也采用写时复制（COW），只有子进程写某内存页时才真正复制物理页，因此 fork 开销被大幅优化。共享内存效率最高是因为数据不需要像管道/消息队列那样在用户态与内核态缓冲区之间来回拷贝两次（写方写一次、读方直接读同一物理页）。线程切换如果发生在内核线程（如 Linux NPTL）切换时，调度器会选择下一个 task_struct；协程/虚拟线程（Project Loom）把调度放到用户态，避免了内核线程上下文切换和内核栈分配限制，适合高并发 IO 场景，但 CPU 密集计算无法靠协程提升并行度。

### 代码示例
\`\`\`java
// 验证：同进程不同线程共享堆与静态变量，但栈内局部变量与 ThreadLocal 相互隔离
public class ProcessThreadDemo {
    static int sharedCounter = 0; // 进程内所有线程共享的堆/方法区数据
    private static final ThreadLocal<Integer> local = ThreadLocal.withInitial(() -> 0);

    public static void main(String[] args) throws InterruptedException {
        Thread t1 = new Thread(() -> {
            int stackVar = 100; // 分配在 t1 的虚拟机栈，其他线程不可见
            sharedCounter += 1;
            local.set(50);      // 只存在 t1 的 ThreadLocalMap 中
            System.out.println("t1: stackVar=" + stackVar + ", local=" + local.get() + ", shared=" + sharedCounter);
        });
        Thread t2 = new Thread(() -> {
            System.out.println("t2: local=" + local.get() + "（独立副本为0）, shared=" + sharedCounter);
        });
        t1.start(); t1.join(); // 先执行完 t1 保证演示顺序
        t2.start(); t2.join();
        // 进程级资源（如 JVM 打开的 socket 文件描述符、堆内存）天然被 t1 和 t2 共同拥有
    }
}
\`\`\``,
        relatedPointIds: ['os-process-thread-memory'],
        relatedDocs: [
          { text: '阅读：操作系统核心', link: '/cs-basics/os-network#操作系统核心' }
        ]
      },
      {
        id: 'cs-deadlock-01',
        question: '死锁产生的四个必要条件是什么？如何预防、排查 Java 死锁？',
        tags: ['死锁', 'jstack', '并发排障'],
        difficulty: '高频',
        answer: `### 参考答案
- 死锁四个必要条件（同时成立才发生）：互斥（资源一次只能一个线程独占）、持有并等待（持有一个资源同时等待别人资源而不释放已持有的）、不可剥夺（资源不能被强行抢走，只能拥有者主动释放）、循环等待（存在线程-资源有向环，T1 等 T2，T2 等 T1）。
- 预防死锁（破坏四条件之一）：最常用破坏“循环等待”——给所有锁定全局加锁顺序（如先按对象 id/hash 排序，永远先锁小 id 再锁大 id），跨服务转账按账户 ID 大小顺序加锁；破坏“持有并等待”——一次性申请所有资源（如 Atomic 同步）；破坏“不可剥夺”——用 ReentrantLock.tryLock(timeout) 超时放弃并释放已拿锁（synchronized 无法超时主动放弃）。
- 避免死锁：银行家算法（预先判断分配后系统是否仍处于安全状态，理论经典但工程少用，开销大）。
- 排查工具：Java 程序卡死时用 jps -l 找 PID → jstack PID（或 jcmd PID Thread.print）导出线程快照，jstack 会自动检测 synchronized 与部分 AQS 死锁并在文件末尾输出 Found one Java-level deadlock 以及死锁线程栈和锁地址；Arthas 执行 thread -b 可一键找出阻塞其他线程最多的死锁线程。

### 原理剖析
synchronized 一旦进入阻塞（BLOCKED）等待 monitor 锁，JVM 只能等持有线程退出同步块才会释放，不能超时也不能被中断（Thread.interrupt() 对 BLOCKED 状态无效），因此持有 synchronized 时去远程调用接口、执行慢 IO 是高危死锁来源。jstack 检测死锁的原理是遍历所有线程构建“线程 → 等待的锁 → 持有锁的线程”有向图，检测图中是否存在强连通分量/环。对于 ReentrantLock（AQS），jstack 的输出格式会显示 Waiting on condition / java.util.concurrent.locks.AbstractQueuedSynchronizer 队列，复杂的跨节点分布式死锁（如数据库 InnoDB 死锁）需查数据库引擎状态：SHOW ENGINE INNODB STATUS 的 LATEST DETECTED DEADLOCK 段落会列出两个事务各自执行的 SQL 和持有的锁/等待的锁，InnoDB 默认开启 innodb_deadlock_detect 自动回滚undo 量较小的事务来解开死锁。

### 代码示例
\`\`\`java
public class DeadlockDemo {
    private static final Object LOCK_A = new Object();
    private static final Object LOCK_B = new Object();

    public static void main(String[] args) {
        new Thread(() -> {
            synchronized (LOCK_A) {
                sleep(100); // 确保另一个线程拿到 LOCK_B
                synchronized (LOCK_B) { System.out.println("thread1 done"); }
            }
        }, "thread-1").start();

        new Thread(() -> {
            synchronized (LOCK_B) {
                sleep(100);
                synchronized (LOCK_A) { System.out.println("thread2 done"); } // 死锁！
            }
        }, "thread-2").start();
    }
    static void sleep(long ms) { try { Thread.sleep(ms); } catch (InterruptedException ignored) {} }
}
\`\`\`

\`\`\`bash
# 1. 找到 Java 进程 PID
jps -l
# 2. 导出线程栈快照（重复 3 次间隔 3 秒可观察是否真死锁）
jstack -l <PID> > deadlock.log
# 3. 查看文件末尾是否有 Found one Java-level deadlock:
tail -n 60 deadlock.log
# 推荐修复：统一加锁顺序（先 LOCK_A 后 LOCK_B），或使用 tryLock 超时回退重试
\`\`\``,
        relatedPointIds: ['os-process-thread-memory', 'concurrent-synchronized-aqs'],
        relatedDocs: [
          { text: '阅读：操作系统与死锁', link: '/cs-basics/os-network#操作系统核心' }
        ]
      },
      {
        id: 'cs-vm-lru-01',
        question: '虚拟内存、分页机制与缺页中断原理是什么？LRU 与 FIFO 页面置换算法区别及实现？',
        tags: ['虚拟内存', '缺页中断', 'LRU 算法'],
        difficulty: '高频',
        answer: `### 参考答案
- 虚拟内存：给每个进程提供连续、独立、私有的虚拟地址空间，通过 MMU（内存管理单元）把虚拟地址映射到物理内存地址。好处：隔离进程内存安全、掩盖物理内存碎片、支持比物理内存更大的程序运行与按需分页加载、便于共享库代码映射。
- 分页机制：虚拟地址空间划分为固定大小页（Page，通常 4KB），物理内存划分为页框（Page Frame）；页表记录虚拟页号 VPN → 物理页框号 PPN 及权限位/有效位。TLB（快表）是 MMU 内缓存最近使用的页表项的高速硬件缓存，命中 TLB 无需访存页表。
- 缺页中断 Page Fault：CPU 访问的虚拟页不在物理内存（页表项有效位为 0）时触发硬件异常，陷入内核缺页处理程序：从磁盘 Swap 区或映射文件把页读入空闲页框（若无空闲页框则执行页面置换踢出一页），更新页表并重启刚才的访存指令（进程无感知，只是短暂阻塞）；若访问完全非法地址（如野指针越界）则触发 SIGSEGV 段错误（Java 表现为崩溃或访问违规内存）。
- LRU（最近最少使用）：淘汰最长时间未被访问的页，局部性原理好、命中率高于 FIFO，但精确 LRU 维护成本高（每次访问都需移动链表节点），OS 内核实际常用 Clock/近似 LRU（二次机会算法参考位 R 位扫描）降低开销。FIFO（先进先出）：淘汰最早进入内存的页，实现简单（队列），但存在 Belady 异常（增加物理块数反而缺页率上升）且可能把频繁使用的常驻热页淘汰掉。

### 原理剖析
x86-64 多级页表（通常 4 级或 5 级）避免为每个进程分配一张巨大的线性页表：32 位二级页表如果全量铺开每进程需 4MB 页表项空间，而多级页表只需为实际用到的虚拟地址区间分配下级页表页，大量未使用地址空间（如用户态与内核态之间的空洞）无需分配物理页表页。分页还引入了“内存超分”的基础：应用 malloc 或 Java 堆扩展向 OS 申请虚拟内存后，物理页在第一次写入（缺页中断）时才真正分配（匿名页惰性分配），因此 top 看到的 VIRT（虚拟内存）远大于 RES（常驻物理内存）非常正常。LRU 理想实现需要 O(1) 读写与 O(1) 移动到头部：哈希表 + 双向链表（LinkedHashMap 或手写 Node 链表）正好满足；Redis 的近似 LRU 并非维护精确链表，而是在 RedisObject 中存 24bit lru 时钟字段，淘汰时随机采样 N 个 key 选最久未访问的淘汰，兼顾内存和 CPU。

### 代码示例
\`\`\`java
import java.util.LinkedHashMap;
import java.util.Map;

public class LruCache<K, V> extends LinkedHashMap<K, V> {
    private final int capacity;

    public LruCache(int capacity) {
        // accessOrder = true：开启按访问顺序排列（每次 get/put 后把该节点移到链表尾部）
        super(capacity, 0.75f, true);
        this.capacity = capacity;
    }

    @Override
    protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
        return size() > capacity; // 超出容量时，自动移除链表头部最久未访问的节点
    }

    public static void main(String[] args) {
        LruCache<Integer, String> cache = new LruCache<>(3);
        cache.put(1, "A"); cache.put(2, "B"); cache.put(3, "C");
        cache.get(1);               // 访问 1，1 变为最新
        cache.put(4, "D");          // 触发淘汰最久未访问的 key=2
        System.out.println(cache);  // {3=C, 1=A, 4=D}（按访问先后排列）
    }
}
\`\`\``,
        relatedPointIds: ['os-process-thread-memory'],
        relatedDocs: [
          { text: '阅读：虚拟内存与分页', link: '/cs-basics/os-network#操作系统核心' }
        ]
      },
      {
        id: 'cs-linux-troubleshoot-01',
        question: 'Linux 线上排查实战：Java 服务 CPU 100%、内存溢出与端口占用分别怎么排查？',
        tags: ['Linux 排查', 'CPU 100%', 'jstack'],
        difficulty: '高频',
        answer: `### 参考答案
- 通用定位工具：top（看进程 CPU/内存与 load average 负载）、vmstat / iostat（系统级 CPU 上下文切换 cs、内存交换 si/so、磁盘 IO 等待 wa）、free -h（内存与 Swap 使用）。
- Java 进程 CPU 100% 排查四步：1) top 找到高 CPU 的 Java 进程 PID；2) top -H -p <PID>（或 ps -mp <PID> -o THREAD,tid,time）找到占用最高的线程 TID；3) 把十进制 TID 转十六进制 printf "%x\n" <TID>；4) jstack <PID> | grep -A 30 <nid_hex> 定位到具体 Java 线程名与业务代码行（若为大量 GC 线程占 CPU，则结合 jstat -gcutil 观察 Full GC 频率，说明是堆不足/内存泄漏导致频繁 GC，而非业务死循环）。
- 内存溢出 OOM 排查：启动参数务必加 -XX:+HeapDumpOnOutOfMemoryError -XX:HeapDumpPath=/logs/oom.hprof 自动导出堆快照；线上未加参数可用 jmap -dump:live,format=b,file=heap.hprof <PID>（注意会触发 Full GC 短暂停顿，生产慎用）；用 MAT（Eclipse Memory Analyzer）或 JProfiler 打开 .hprof 看 Leak Suspects 支配树（Dominator Tree），定位哪个大对象/集合持有引用导致 GC Roots 可达无法回收。如果 RSS 持续上涨但堆正常，排查堆外内存（Netty 直接内存、JNI 泄漏）用 jcmd <PID> VM.native_memory 或 pmap。
- 端口占用排查：ss -tulnp | grep :8080（查看 TCP 监听 socket、进程 PID/名，t=tcp, l=listen, n=不解析主机名, p=显示进程）或 lsof -i :8080；杀进程前确认 PID 身份（ps -fp <PID>）再 kill，优雅停机优先 kill -15，无效再 kill -9。

### 原理剖析
CPU 100% 的根因分为两类：用户态高（us 高）通常是业务死循环、正则回溯灾难（ReDoS）、频繁 hash 冲突或密集计算；系统态高（sy 高）通常是频繁系统调用、线程上下文切换风暴（cs 指标极高）或锁竞争激烈。top 里的 load average（1/5/15 分钟平均负载）统计的是处于可运行状态（R）加不可中断睡眠状态（D，通常是等磁盘 IO）的任务数，所以单核机器 load=4 说明任务排队严重；容器里要看 cgroup CPU 配额限制，不能只看宿主机核数（容器限制了 2 核配额但宿主机 32 核，Java 进程 CPU 到 200% 就会被 cgroup 节流 cpu.stat 中 nr_throttled 增长，导致接口响应抖动变慢）。排查内存问题注意区分 Java 堆内 OOM（java.lang.OutOfMemoryError: Java heap space）和操作系统 OOM Killer 直接 kill 进程（dmesg | grep -i oom 可查）。

### 代码示例
\`\`\`bash
# ====== 场景 1：CPU 100% 精确定位到线程 ======
top -b -n 1 | head -n 20                      # 找到 CPU 高的 Java PID，假设为 12345
top -H -b -n 1 -p 12345 | head -n 25          # 找到占用 CPU 最高的 TID，假设为 12399
printf "%x\\n" 12399                          # 输出十六进制 nid，例如 306f
jstack 12345 | grep -n -A 30 "nid=0x306f"      # 打印该线程 Java 调用栈
jstat -gcutil 12345 1000 5                    # 每秒采样一次 GC 利用率，看 FGC 是否暴涨

# ====== 场景 2：OOM 与内存排查 ======
jmap -heap 12345                              # 查看堆配置与各代使用
# 慎用：jmap -dump:live,format=b,file=/tmp/heap.hprof 12345  # 导出存活对象堆快照供 MAT 分析
dmesg -T | grep -i -E "out of memory|killed process" # 检查是否被 Linux OOM Killer 杀掉
jcmd 12345 VM.native_memory summary           # 查看堆外/本地内存（需启动加 -XX:NativeMemoryTracking=summary）

# ====== 场景 3：端口占用与网络连接 ======
ss -lntp | grep :8080                         # 查看谁占用了 8080 端口
lsof -i :8080                                 # 备选命令
ps -fp 12345                                  # 确认占用进程身份后再执行 kill -15 <PID>
\`\`\``,
        relatedPointIds: ['linux-git-basic', 'jvm-tuning-troubleshoot'],
        relatedDocs: [
          { text: '阅读：Linux 基础命令', link: '/cs-basics/os-network#linux-git' },
          { text: '阅读：JVM 调优与排障', link: '/java/jvm-concurrency#jvm-tuning' }
        ]
      },
      {
        id: 'cs-docker-nginx-01',
        question: 'Docker 核心原理（镜像分层、Namespace 与 Cgroups 与虚拟机区别）与 Nginx 反向代理配置要点？',
        tags: ['Docker', 'Nginx', '容器原理'],
        difficulty: '高频',
        answer: `### 参考答案
- Docker 本质是操作系统级虚拟化（共享宿主机内核，用隔离与限制包装普通 Linux 进程）：Namespace 实现“隔离”（PID namespace 隔离进程号视角，容器内 1 号进程独立；Mount namespace 隔离文件系统挂载点；Network namespace 隔离网卡/IP/端口；UTS 隔离主机名；IPC 隔离信号量队列；User namespace 隔离用户 ID 映射），Cgroups（Control Groups，v1/v2）实现“资源限制”（限制 CPU 配额 cpu.max/cfs_quota、内存上限 memory.limit_in_bytes/memory.max、块设备 IO 等）。
- 镜像分层：镜像由多个只读层（Read-only Layer）通过联合文件系统（OverlayFS / Overlay2）堆叠而成，容器启动时在最上层加一个可写层（Container Layer）。所有对文件的修改通过 copy-up（写时复制）复制到可写层修改，删文件只是标记 whiteout 白名单。同一基础镜像的多个容器共享底层镜像层，节省磁盘和内存；Dockerfile 每条 RUN/COPY/ADD 指令生成一层，因此把不常变的依赖安装放前面、代码 COPY 放后面能最大化利用构建缓存。
- 与虚拟机区别：虚拟机通过 Hypervisor 模拟完整硬件，内部跑独立 Guest OS 内核，启动慢（分钟级）、资源占用大、隔离安全性极强；Docker 共享宿主机内核（不能跨 OS 内核直接跑，如 Linux 容器不能直接跑在 Windows 内核上，Docker Desktop 底层是起了 Linux VM），秒级启动、接近原生性能。
- Nginx 反向代理要点：upstream 定义后端服务器池（支持 weight 权重、max_fails/fail_timeout 健康摘除、ip_hash/least_conn 负载均衡策略）；location 匹配转发 proxy_pass；注意 proxy_pass 结尾带不带 / 的路径拼接区别（location /api/ + proxy_pass http://backend/ 会把 /api/user 转发为 /user，不带末尾斜杠则原样转发 /api/user）；转发真实客户端 IP 需设置 proxy_set_header X-Real-IP $remote_addr 与 X-Forwarded-For $proxy_add_x_forwarded_for、Host 头；超时设置 proxy_connect_timeout、proxy_read_timeout，WebSocket 升级需配置 Upgrade/Connection 头。

### 原理剖析
Cgroups v2 采用统一层级树（unified hierarchy）管理进程资源，相比 v1 各子系统（cpu、memory、blkio）树分离更干净。容器内 1 号进程（PID 1）有特殊语义：默认情况下内核不会给 PID 1 发默认终止信号处理（必须程序自己显式注册 SIGTERM 处理逻辑），如果 Dockerfile 用 CMD java -jar app.jar 没有用 exec 形式数组写法（shell 形式 CMD java... 会启动 /bin/sh -c 作为 PID 1），那么 docker stop 发送的 SIGTERM 被子 shell 吞掉，Java 进程收不到优雅停机信号，10 秒后被 docker 强发 SIGKILL 杀掉，造成请求中断或数据未刷盘！因此必须用 JSON 数组 exec 形式（如 CMD ["java", "-jar", "app.jar"]）配合 Spring Boot graceful shutdown。镜像分层构建时尽量不要在单层 apt-get update 后不清理 apt 缓存（跨层删除文件不会减少最终镜像体积，因为下层文件依然存在，必须在同一 RUN 指令里更新并 rm -rf /var/lib/apt/lists/*）。

### 代码示例
\`\`\`dockerfile
# 多阶段构建减小最终运行镜像体积
FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B dependency:go-offline # 依赖层单独缓存，代码变更不破坏这层缓存
COPY src ./src
RUN mvn -B package -DskipTests

FROM eclipse-temurin:17-jre
WORKDIR /app
COPY --from=build /app/target/app.jar app.jar
EXPOSE 8080
# exec 数组格式让 java 成为 PID 1，直接接收 docker stop 的 SIGTERM
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-jar", "app.jar"]
\`\`\`

\`\`\`nginx
upstream java_backend {
    least_conn; # 最少连接数调度，适合请求耗时差异大的接口
    server 127.0.0.1:8081 max_fails=3 fail_timeout=10s;
    server 127.0.0.1:8082 max_fails=3 fail_timeout=10s;
    keepalive 64; # 与上游保持长连接池，减少频繁 TCP 握手
}

server {
    listen 80;
    server_name api.example.com;
    client_max_body_size 20m;

    location /api/ {
        proxy_pass http://java_backend/; # 末尾 / 会剥掉 location 前缀 /api/
        proxy_http_version 1.1;
        proxy_set_header Connection "";  # 配合 keepalive 清空 Connection 头
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_connect_timeout 3s;
        proxy_read_timeout 60s;          # 上游响应超时，超时返回 504
    }
}
\`\`\``,
        relatedPointIds: ['linux-docker-deploy', 'nginx-gateway-proxy'],
        relatedDocs: [
          { text: '阅读：Docker 与 Nginx', link: '/cs-basics/os-network#docker-nginx' }
        ]
      }
    ]
  }
];
