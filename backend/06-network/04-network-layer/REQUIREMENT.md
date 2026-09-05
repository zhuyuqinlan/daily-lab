# 网络层

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

网络层解决"跨网络的主机到主机"寻址与转发问题：IP 地址、子网划分、路由选择。后端工程师配置服务器、排查连通性问题、设计机房网络都绕不开它。子网划分与路由表是面试与实际运维的高频知识点。

本任务把 CIDR、路由匹配这些抽象规则变成可运行的程序，并用真实命令验证。

## 目标

完成本任务后，你将能够：
- 熟练进行 IPv4 地址与 CIDR 的子网划分计算
- 解释路由表的最长前缀匹配原则
- 用 traceroute/mtr 观察路径并解读每一跳
- 实现一个简化路由转发模拟器

## 功能需求

1. **子网计算器（SubnetCalculator.java）**
   - `SubnetInfo parse(String cidr)`：解析 "192.168.1.0/24" 形式输入
   - SubnetInfo 含网络地址、广播地址、可用主机数、掩码、第一个与最后一个可用 IP
   - `boolean isSameSubnet(String ip1, String ip2, String mask)`：判断两 IP 同网段
2. **路由模拟器（RouteSimulator.java）**
   - 支持添加路由规则 `add(String cidr, String nextHop)`
   - `String lookup(String ip)`：按最长前缀匹配返回 nextHop，无匹配返回 "0.0.0.0"
3. **路径观察实验**
   - 对公网某域名执行 traceroute（或 mtr），记录每一跳并解释中间路由为何可能不响应

## 输入

- CIDR 前缀长度范围 0~32；IP 为合法点分十进制
- 路由规则数量 ≤1000；查询次数 ≤100000

## 输出

- SubnetInfo 的各字段字符串
- lookup 返回命中的 nextHop；无命中返回默认路由标记

## 约束

1. 使用 Java 8 或更高版本，只用标准库，可使用 InetAddress 辅助解析但子网计算必须自己实现
2. 不使用第三方地址库（如 commons-net）
3. 实验命令输出需粘贴原始结果

## 性能要求

- 路由表 1000 条、查询 10 万次总耗时低于 1 秒

## 异常情况

- IP 或 CIDR 格式非法时抛 `IllegalArgumentException`
- 前缀长度越界（<0 或 >32）抛 `IllegalArgumentException`
- lookup 在空路由表时返回 "0.0.0.0" 而不是抛异常

## 验收标准

1. 对 192.168.1.130/26 计算出正确网络地址 192.168.1.128、广播地址 192.168.1.191、可用主机 62
2. isSameSubnet 能正确区分同段与跨段 IP
3. 路由模拟器在重叠前缀时始终命中最长前缀
4. traceroute 记录完整并逐跳解读
5. 性能达标；代码编译运行无错误

## 测试要求

1. 子网：/8、/24、/30、/32 边界；主机位全 0、全 1 的地址
2. 路由：插入 10.0.0.0/8 与 10.1.0.0/16 查 10.1.2.3 应命中 /16；等长冲突按添加顺序
3. 非法输入异常测试

## 交付要求

1. `SubnetCalculator.java`、`RouteSimulator.java`
2. `network-layer-notes.md` 含 CIDR 计算笔记与 traceroute 记录
3. 附编译运行命令与示例输出

## 提示

- 掩码取反加一即得块大小，网络地址 = IP 与掩码按位与
- 最长前缀匹配可先把规则按前缀长度排序或逐位建 Trie，二者选一并说明取舍
- traceroute 基于 TTL 递增原理，中间跳不响应通常因其不回 ICMP 超时
- 注意 IP 是 32 位无符号数，Java 中要用 int 位运算避免符号位问题
