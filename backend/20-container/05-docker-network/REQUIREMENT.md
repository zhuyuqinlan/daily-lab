# Docker 网络

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

容器网络是"Linux 网络虚拟化的活教材"：bridge/veth/iptables NAT/SNAT 在 docker0 上同时上演。看懂一个端口映射背后的 netfilter 规则，就理解了容器与外界通信的全部路径；跨主机网络（overlay/macvlan）则是进阶话题。

本任务解剖 Docker 网络模型并完成自定义网络与排障实验。

## 目标

完成本任务后，你将能够：
- 解释 bridge 网络下容器收发包全路径（DNAT/转发/容器内 eth0）
- 熟练管理默认与自定义 bridge 网络（隔离性/DNS 差异）
- 用 host/none/macvlan 网络各完成一例并说明适用场景
- 排查容器网络问题（抓包+iptables 观察）

## 功能需求

1. **模型解剖（network-anatomy.md）**
   - ip link/docker0/veth 对（宿主侧与容器侧）、brctl 或 ip 桥观察
   - iptables -t nat -L DOCKER 与 -L DOCKER-USER：端口映射的 DNAT 规则定位
   - tcpdump 在 docker0 与容器内 eth0 双侧抓包还原"外部请求→容器响应"路径图
2. **网络模式实验**
   - 默认 bridge：容器间只能 IP 互通（无内嵌 DNS 的行为验证）
   - 自定义 bridge：服务名 DNS 解析、内置 DNS 服务器（127.0.0.11）观察、隔离性实验（两个自定义网络互不可达）
   - host：与宿主共享网络栈的验证；none：纯隔离场景
3. **跨主机网络（cross-host.md，可选容器内模拟）**
   - macvlan 或 overlay（两台虚拟机/docker swarm）各一例最小配置与连通验证
4. **排障演练（network-troubleshoot.md）**
   - 三类故障注入：DNS 失败（别名写错）、端口未映射、防火墙 DOCKER-USER 拦截——各完成"现象→抓包/规则→根因→修复"

## 输入

- Docker 24+ 环境（root）
- 两个测试容器 + nginx

## 输出

- 网络解剖文档、各模式实验记录、排障报告

## 约束

1. iptables 规则只观察不手改（DOCKER-USER 链实验除外）
2. 抓包文件保留（tcpdump -w）并附读取说明
3. 自定义网络实验后清理网络资源

## 性能要求

- 自定义 bridge 容器间 ping/HTTP 延迟记录（对照 host 模式）

## 异常情况

- iptables 被宿主 firewall 管理接管时的规则合并问题记录
- macvlan 与宿主通信的限制（默认隔离）现象说明

## 验收标准

1. 收发包路径图与抓包证据一致
2. 默认/自定义 bridge 的 DNS 差异实验完整
3. 四种网络模式各有一例可复现
4. 三类故障排障闭环（根因明确）
5. 环境清理完整（网络/容器/iptables 恢复）

## 测试要求

1. 容器访问外网的 SNAT 源地址转换验证（对端看到的来源 IP）
2. 端口映射 0.0.0.0 vs 127.0.0.1 绑定的外部可达性差异
3. 自定义网络 join/leave 的 DNS 生效时延

## 交付要求

1. `network-anatomy.md`、`network-troubleshoot.md`
2. 实验脚本与 pcap 文件
3. 路径图（文本/图示）

## 提示

- veth 成对出现：一端在容器命名空间（eth0），一端插在 docker0 网桥
- 外部访问容器 = DNAT 到容器 IP；容器访问外网 = SNAT 伪装成宿主 IP
- 自定义网络的内置 DNS 是"服务名解耦 IP"的关键，也是 compose 服务互访的基础
- DOCKER-USER 链是官方留给用户的持久规则入口，别去改 DOCKER 链
