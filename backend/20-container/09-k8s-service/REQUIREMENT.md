# K8s 服务

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

Pod 会死会换 IP，Service 用稳定的虚拟 IP + 标签选择器抽象一组 Pod，kube-proxy 把流量按策略分发；ClusterIP/NodePort/LoadBalancer/Ingress 四层入口各司其职。理解 Service 的 iptables/IPVS 实现与 Ingress 的七层路由是 K8s 网络的必修课。

本任务完成四种入口方式的部署与流量实验，并解剖 kube-proxy 实现。

## 目标

完成本任务后，你将能够：
- 解释 Service 的 selector/endpoints 机制与 iptables/IPVS 转发实现
- 配置四种入口并说明各自适用场景
- 用 Ingress 实现七层路由（路径/域名）与 TLS
- 完成服务发现 DNS 解析与流量均衡验证

## 功能需求

1. **Service 基础（service-lab.md）**
   - ClusterIP：selector→endpoints 自动维护（扩缩容后 endpoints 变化观察）
   - 无 selector Service（指向外部服务）的用法一例
   - sessionAffinity: ClientIP 的会话保持验证
2. **转发实现解剖（kube-proxy-anatomy.md）**
   - iptables 模式：KUBE-SERVICES/KUBE-SVC-*/KUBE-SEP-* 规则链解读（随机负载的概率规则）
   - 切换 IPVS 模式（kind 支持）：ipvsadm -Ln 观察虚拟服务器表
   - 两种模式的规则规模与性能差异讨论
3. **外部暴露三途径**
   - NodePort：端口范围与宿主访问；LoadBalancer：kind 的 cloud provider 模拟（或 MetalLB）
   - Ingress（nginx-ingress controller）：路径路由（/api→app、/static→另一服务）、域名路由（两个 Host）、TLS 证书（自签 + Secret tls 类型）
4. **DNS 与流量实验**
   - Pod 内解析 svc 名与全名（ns.svc.cluster.local）
   - 1000 次请求的均衡分布统计（iptables 随机 vs IPVS 的分布差异）
5. **故障与排障**
   - selector 错配（label 不匹配）→endpoints 空的经典故障复现
   - Ingress 404/503 的排查路径（controller 日志/规则检查）

## 输入

- kind 集群 + ingress-nginx 部署
- 两个演示服务（不同路径/版本）

## 输出

- service-lab、anatomy 文档、ingress 配置、排障报告

## 约束

1. 全部入口配置以 YAML 交付；Ingress 用 networking.k8s.io/v1 语法
2. TLS 用自签证书（openssl 生成），Secret 类型 kubernetes.io/tls
3. 流量统计实验记录原始计数

## 性能要求

- 记录 ClusterIP 下 1000 请求的均衡偏差（各 Pod 占比）
- Ingress 转发的额外延迟记录（对比 ClusterIP 直连）

## 异常情况

- NodePort 与 Ingress 并存时的访问路径差异说明
- endpoints 为空的 svc 的 curl 行为（无路由/超时）记录

## 验收标准

1. selector/endpoints 联动实验完整
2. iptables 与 IPVS 两种实现都有观察证据与解读
3. 四种入口全部可访问且路径/域名/TLS 生效
4. 均衡分布数据完整
5. 两类故障排障闭环

## 测试要求

1. Pod 删除后 endpoints 收缩与流量的无损切换（持续请求统计成功率）
2. Ingress 重写路径（rewrite-target）实验
3. 跨 namespace 的 svc 引用（全限定名）

## 交付要求

1. k8s/ YAML：svc/ingress/secret
2. `service-lab.md`、`kube-proxy-anatomy.md`、排障报告
3. 证书生成脚本与流量统计脚本

## 提示

- ClusterIP 是 iptables 里的"概率规则组"：三条 SEP 规则各 1/3 概率——这就是随机均衡
- IPVS 用哈希表存规则，大规模 Service 下性能显著更好（规则不随 Pod 数线性膨胀）
- Ingress 404 多半是"没有规则匹配该 Host/Path"，503 多半是后端 svc 无 endpoints
- kind 里 NodePort 需要 extraPortMappings 映射到宿主，setup 文档里写清楚
