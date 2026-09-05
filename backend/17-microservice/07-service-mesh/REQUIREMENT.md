# 服务网格

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

SDK 式微服务治理（熔断、限流、追踪）让每个语言团队重复建设且升级困难。服务网格把治理下沉到 Sidecar 代理：业务容器旁伴一个 Envoy，流量经它转发，治理能力与语言无关、与代码解耦。Istio 是其事实标准。

本任务部署最小 Istio 环境，完成流量治理实验，并客观评估 Sidecar 模式代价。

## 目标

完成本任务后，你将能够：
- 理解 Sidecar 数据面与控制面（Istiod）的分工
- 部署 Istio 并注入 Sidecar 到演示应用
- 用 VirtualService/DestinationRule 实现灰度与熔断
- 量化 Sidecar 引入的延迟与资源开销

## 功能需求

1. **环境搭建（istio-setup.md）**
   - kind/minikube 集群 + istioctl 部署（default profile）；演示服务两版本部署并注入 Sidecar
   - istioctl analyze 无错误；Kiali（可选）观察拓扑
2. **流量管理实验**
   - VirtualService 按 Header 灰度（v1:v2 = 90:10）并统计实际比例
   - DestinationRule 负载均衡策略切换（ROUND_ROBIN→LEAST_REQUEST）行为验证
3. **韧性实验**
   - Envoy 层熔断：DestinationRule connectionPool/http 连接数限制 + outlierDetection（异常点摘除）
   - 故障注入：VirtualService delay/abort 注入 500ms 延迟与 50% 500 错误，观察上游表现
4. **可观测性**
   - Envoy 访问日志开启；Istio 自带指标（istio_requests_total）Prometheus 查询
5. **代价量化（mesh-cost-report.md）**
   - 同一压测：注入 Sidecar 前后 P99 延迟、每 Pod 内存/CPU 开销对比表

## 输入

- Kubernetes 集群（kind 推荐）与演示服务镜像
- Istio 1.20+ 与流量规则 YAML

## 输出

- 搭建文档、各实验 YAML 与结果记录、代价报告

## 约束

1. Istio 1.20+，K8s 1.27+；资源有限时用 profile=minimal
2. 演示服务用 02/03 任务的后端镜像化（或极简 http server）
3. 每个流量规则记录 YAML 与验证证据（curl 计数）

## 性能要求

- 记录 Sidecar 引入的延迟增量（预期单跳 <1ms 量级，如实记录）

## 异常情况

- Sidecar 注入失败的排查（istioctl analyze/日志）记录
- 熔断实验中连接数参数过小导致的误伤（客户端重试风暴）现象记录

## 验收标准

1. Istio 环境部署成功且两版本服务网格内互通
2. 灰度比例实测与配置一致
3. 熔断与故障注入实验行为符合 Envoy 语义
4. 指标可查询（PromQL 样例给出）
5. 代价报告数据完整、结论客观（含适用边界）

## 测试要求

1. mTLS 默认开启的验证（peer authentication 状态）
2. 网格外服务（Sidecar 未注入）访问网格内的行为
3. 重启 Istiod 后流量规则持久性验证

## 交付要求

1. `istio-setup.md` + 全部 YAML 文件
2. `mesh-cost-report.md`
3. 实验证据（日志/计数输出）

## 提示

- 数据面 Envoy 管流量，控制面 Istiod 只下发配置——控制面挂了存量流量不受影响
- VirtualService 管路由，DestinationRule 管目的地的策略，两者配对使用
- 故障注入是混沌工程的最低成本入口，先在测试网格玩熟
- Sidecar 代价：每 Pod 额外 ~50-100MB 内存与一跳延迟，规模大后 AMBIRA/FourCubeMesh 是演进方向（笔记提及）
