# Kubernetes 基础

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

K8s 把容器编排成"声明式资源系统"：你描述期望状态（YAML），控制循环持续把实际状态向期望收敛。Pod/Deployment/Service/ConfigMap/Secret/namespace 六个资源是入门地基，kubectl 是操作入口。

本任务搭建集群并完成六大核心资源的实操。

## 目标

完成本任务后，你将能够：
- 部署 kind/minikube 集群并配置 kubectl 上下文
- 理解 Pod 生命周期与多容器 Pod 的协作
- 用 Deployment 管理副本与滚动更新
- 用 ConfigMap/Secret 注入配置与敏感信息

## 功能需求

1. **集群搭建（cluster-setup.md）**
   - kind（或 minikube）单节点集群；kubectl get nodes/cluster-info 验证
   - kubectl 上下文管理（config get-contexts/use-context）
2. **Pod 实验（pod-lab.md）**
   - 手写 Pod YAML：单容器与 sidecar（日志收集模拟）双容器 Pod
   - 生命周期观察：Pending→Running→CrashLoopBackOff（故意坏镜像）的排障（describe/logs/events）
   - exec 进容器、port-forward 访问
3. **Deployment 实验（deploy-lab.md）**
   - 创建 3 副本 Deployment；扩缩容 scale
   - 滚动更新（改镜像 tag）：maxSurge/maxUnavailable 效果、rollout status/history/undo
   - 资源 requests/limits 设置与驱逐观察（内存超限 OOMKilled）
4. **配置注入**
   - ConfigMap：env 注入与文件挂载两种方式；更新 ConfigMap 后 Pod 的感知方式（env 不热更 vs 挂载延迟热更）
   - Secret：base64 意识（非加密）说明与挂载使用
5. **namespace 与清单组织**
   - 创建业务 namespace、资源归属、resourcequota（可选）体验
   - kustomize 或 helm 的最小化组织（选一，仅做目录结构组织）

## 输入

- kind 0.20+/k8s 1.28+；04 任务的 Java 应用镜像（导入 kind）
- 全部资源以 YAML 文件交付（k8s/ 目录）

## 输出

- 集群搭建文档、各实验记录、YAML 清单库

## 约束

1. 全部资源声明式管理（YAML+kubectl apply），禁止 --dry-run 生成的资源只存在命令行历史
2. Pod 排障必须走 describe→events→logs 顺序记录
3. 实验资源集中在 lab namespace，最后清理

## 性能要求

- 滚动更新全程业务不中断（port-forward 下的连续请求成功率 100%）

## 异常情况

- 镜像拉取失败（ImagePullBackOff）的三种原因排查记录
- 资源限制过小导致的启动失败案例

## 验收标准

1. 集群搭建文档可复现
2. Pod 生命周期与排障三件套记录完整
3. 滚动更新/回滚/扩缩容全部验证
4. ConfigMap 两种注入方式的热更新差异实验清晰
5. YAML 库结构规范（按资源分文件）

## 测试要求

1. liveness/readiness 探针的失败注入与自愈观察
2. OOMKilled 的重启次数统计与 limits 调整
3. 跨 namespace 的服务访问规则（DNS 全名）

## 交付要求

1. `cluster-setup.md`、`pod-lab.md`、`deploy-lab.md`
2. k8s/ YAML 目录（namespace/pod/deploy/cm/secret）
3. 滚动更新时间线记录

## 提示

- kubectl describe 里的 Events 是排障金矿，九成问题答案就在那
- Deployment 的滚动更新靠 ReplicaSet 新旧交替，rollout undo 就是切回旧 RS
- env 注入的 ConfigMap 更新不会重启容器——文件挂载+reloader 思路才是热更
- requests 影响调度，limits 影响运行上限：两者分离是 K8s 资源模型精髓
