# 网络配置

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

服务器网络排障是后端日常：端口通不通、路由走哪里、DNS 解析对不对、防火墙拦没拦。ip/ss/curl/dig/firewalld 是排障四件套。理解网卡、路由表、NAT 的配置方式才能处理跨机部署问题。

本任务完成网络配置与排查的完整实验链。

## 目标

完成本任务后，你将能够：
- 用 ip 命令查看与配置地址、路由
- 用 ss/curl/dig 完成连通性四步排查
- 配置 firewalld（或 iptables/nftables）端口规则并验证
- 在容器环境理解 NAT 与端口映射

## 功能需求

1. **地址与路由（net-lab.md）**
   - ip addr/ip route 解读（默认路由、直连网段）
   - 在实验环境添加/删除临时 IP 与路由（ip addr add、ip route add），验证后清理
2. **连通性四步排查（troubleshoot-flow.md）**
   - 对一个"不通"的服务构造排查链：ping（ICMP）→ss -tlnp（端口监听？）→curl -v（HTTP 层）→dig（DNS 层）
   - 三种故障注入各排障一次：端口未监听、防火墙拦截、DNS 错误
3. **防火墙实验**
   - firewalld（或 nftables）：开放/拒绝端口、按源 IP 限制、rich rule 一例
   - 验证：规则前后 curl 行为差异
4. **NAT 观察**
   - Docker 容器端口映射的 iptables/nat 表观察（docker-proxy 与 DNAT）
   - 容器访问外网的 SNAT 路径说明
5. **HTTP 层工具**
   - curl 常用项：-I/-o/-w（耗时分解）/--resolve（不依赖 DNS 指定 IP）
   - 用 -w 输出 DNS/连接/TTFB 三段耗时定位慢在哪层

## 输入

- 容器/虚拟机环境（root）
- nginx 或 python http.server 作为被测服务

## 输出

- net-lab.md、排查流程文档、防火墙规则清单

## 约束

1. 临时配置实验后必须清理（列出清理命令与验证）
2. 防火墙实验在实验机进行，禁止影响宿主网络
3. 每个结论附命令输出

## 性能要求

- 无特殊性能要求，重点在于排查方法论

## 异常情况

- firewalld 不可用时切换 nftables/iptables 的等效命令记录
- 容器内无 systemd 的防火墙管理差异

## 验收标准

1. 地址/路由增删实验成功且清理完整
2. 三种故障注入的排查链走通并定位根因
3. 防火墙规则生效证据（前后对比）
4. NAT 观察解读正确（DNAT/SNAT 链路）
5. curl 分段耗时实验完成

## 测试要求

1. ss 的 LISTEN 与 ESTABLISHED 状态区分
2. --resolve 绕过 DNS 验证"DNS 问题还是服务问题"
3. 路由不可达（无默认路由）时的报错形态

## 交付要求

1. `net-lab.md`、`troubleshoot-flow.md`
2. 实验脚本与防火墙命令清单
3. 清理记录

## 提示

- 排障顺序自底向上：链路→IP→端口→应用，每步用一条命令给出证据
- ss -tlnp 里没有你的端口，先怀疑服务没起或起错了网卡
- curl -w 的 time_namelookup 与 time_connect 差值≈建连耗时，time_starttransfer 前一段≈服务端处理
- Docker 的 -p 8888:80 本质是 nat 表 DNAT，iptables -t nat -L DOCKER 可见
