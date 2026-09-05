# K8s 部署

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

把应用"生产级"地跑在 K8s 上远不止一个 Deployment：探针决定自愈与流量接入，资源策略决定稳定性，HPA 决定弹性，调度约束决定拓扑。本任务把 07 的"能跑"升级为"生产可上"。

## 目标

完成本任务后，你将能够：
- 设计三层探针（startup/liveness/readiness）并验证行为差异
- 制定资源 requests/limits 与 QoS 策略
- 配置 HPA 基于 CPU/内存的自动扩缩容
- 使用亲和性/污点控制调度拓扑

## 功能需求

1. **探针体系（probes-lab.md）**
   - startup（慢启动保护）、liveness（自愈）、readiness（摘流量）三探针配置
   - 行为差异实验：liveness 失败→重启；readiness 失败→Service 摘除但不重启
   - 探针参数（period/timeout/failureThreshold）与误杀的权衡实验（注入慢接口）
2. **资源与 QoS（resources-lab.md）**
   - Guaranteed/Burstable/BestEffort 三档 QoS 的配置与 describe 验证
   - 节点内存压力下的驱逐顺序实验（限资源内模拟）
3. **HPA 弹性（hpa-lab.md）**
   - 部署 metrics-server；HPA min=2/max=10/cpu=60%
   - 压测触发扩容与缩容的时间线记录（含稳定窗口）
4. **调度控制（scheduling-lab.md）**
   - nodeSelector/亲和性（required/preferred）把应用调度到指定标签节点
   - 污点与容忍：给节点打污点，验证 Pod 被驱逐/不调度，配置容忍后恢复
   - Pod 反亲和：同服务多副本分散到不同节点的验证
5. **发布策略强化**
   - maxSurge/maxUnavailable 的组合对可用副本数的影响实验
   - 带版本标签的滚动更新 + rollout undo 回滚演练

## 输入

- kind 集群 + metrics-server
- 07 的应用镜像（/health 与 /slow 测试端点）

## 输出

- 各实验文档、YAML 清单、扩缩容时间线

## 约束

1. 探针端点区分：liveness 用轻量 /live，readiness 用含依赖检查的 /ready（代码实现）
2. HPA 实验记录kubectl get hpa 的 targets 变化时间线
3. 所有实验在 lab namespace，清理清单完整

## 性能要求

- HPA 扩容从触发到新副本 Ready ≤90 秒（记录）
- 慢接口注入时无 liveness 误杀（参数设计合理）或有明确权衡结论

## 异常情况

- readiness 失败期间的流量零损耗验证（连续请求无 502）
- metrics-server 未就绪时 HPA 的 unknown 状态排查记录

## 验收标准

1. 三探针行为差异实验证据齐全
2. 三档 QoS 配置正确并验证
3. HPA 扩缩容时间线完整（触发/新副本/缩容）
4. 调度四实验（亲和/污点/反亲和/选择器）全部生效
5. 滚动更新可用性达标（无中断）

## 测试要求

1. startupProbe 保护下大 JVM 慢启动不被 liveness 误杀
2. 反亲和在单节点集群的退化行为（kind 单节点）说明
3. HPA 与固定副本数的冲突场景（手动 scale 后被 HPA 拉回）

## 交付要求

1. k8s/ YAML：deploy（探针+资源）、hpa、调度实验各文件
2. `probes-lab.md`、`resources-lab.md`、`hpa-lab.md`、`scheduling-lab.md`
3. 压测脚本与时间线数据

## 提示

- 探针超时必须小于 period，且失败阈值×period 决定自愈速度——先算再配
- readiness 失败=暂时摘流量，liveness 失败=重启进程：把"能恢复"的交给 readiness
- HPA 缩容比扩容谨慎得多（stabilizationWindow 默认 5 分钟），防抖设计
- preferred 亲和是"尽量"，required 是"必须"——单节点 kind 上 required 反亲和会 Pending
