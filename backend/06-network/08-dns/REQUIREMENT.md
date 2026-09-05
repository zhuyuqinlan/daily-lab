# DNS

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

DNS 把域名翻译成 IP，是互联网的"电话簿"。服务发现、CDN 调度、故障切换都依赖 DNS。后端排查"域名解析慢""解析结果不对"必须懂 DNS 记录类型、递归与缓存机制。

本任务用命令行工具观察真实解析过程，并实现一个 UDP 层面的 DNS 报文解析器。

## 目标

完成本任务后，你将能够：
- 说明递归查询与迭代查询的区别及完整解析链路
- 区分 A、AAAA、CNAME、MX、NS、TXT 记录
- 解释 TTL 与多级缓存的生效机制
- 解析真实 DNS 响应报文的二进制结构

## 功能需求

1. **解析链路实验（dns-notes.md）**
   - 用 `dig +trace example.com` 记录从根到权威的完整链路
   - 对比 `dig example.com`、`dig @8.8.8.8 example.com` 结果差异并解释缓存来源
   - 记录 A、CNAME、MX、TXT 各至少一条真实查询结果
2. **DNS 报文解析器（DnsParser.java）**
   - `DnsResponse parse(byte[] raw)`：解析 DNS 响应报文头部（ID、QR、RCODE、QDCOUNT、ANCOUNT）
   - 解析 Question 与 Answer 区，支持含 CNAME 链的响应
   - 正确处理报文中"指针压缩"（0xC0 开头的域名指针）
3. **真实抓包对照**
   - dig 查询同时用 tcpdump port 53 抓包，把抓到的响应字节交给解析器解析并比对 dig 输出

## 输入

- 解析器输入：原始 DNS 响应报文字节（来自 tcpdump 保存或 hexdump 粘贴）

## 输出

- 解析出的域名、类型、TTL、记录值列表
- 头部标志位的结构化解释

## 约束

1. 使用 Java 8 或更高版本，只用标准库；只要求解析响应，不要求构造查询
2. 实验基于真实域名（如 example.com、github.com）
3. tcpdump 抓包转二进制后用 xxd/od 提取报文片段

## 性能要求

- 无特殊性能要求，重点在于理解报文结构

## 异常情况

- 报文过短（不足头部 12 字节）抛 `IllegalArgumentException`
- 遇到不支持的记录类型时跳过该记录并计数，不中断解析
- 指针成环时抛 `IllegalArgumentException` 防死循环

## 验收标准

1. dig +trace 记录完整并解释各级服务器角色
2. 解析器对至少两条真实响应解析出与 dig 一致的记录值
3. CNAME 链与指针压缩均正确处理
4. 笔记能解释本地缓存、hosts、递归服务器三者关系
5. 编译运行无错误

## 测试要求

1. 单 A 记录、A+CNAME 混合、多 Answer 记录的响应
2. 指针指向报文前部与后部的两种压缩形式
3. 非法长度与指针环的异常测试

## 交付要求

1. `DnsParser.java`
2. `dns-notes.md` 实验记录
3. 抓包样本文件与提取说明

## 提示

- DNS 报文头 12 字节固定，随后是 Question/Answer 区，结构严格按 RFC 1035
- 域名指针高两位是 11，后 14 位是从报文开始的偏移
- 先用 dig 让你"预知答案"，再逐字节对照解析，调试效率最高
- tcpdump -X 可同时看到十六进制与 ASCII，方便定位偏移
