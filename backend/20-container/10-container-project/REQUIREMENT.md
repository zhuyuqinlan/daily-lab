# 容器项目

## 难度: ★★★★☆ | 预计时间: 6-8小时

## 背景

本任务是容器阶段的毕业设计：把 Dockerfile、Compose、K8s 全部知识组装成一条生产级 CI/CD 交付流水线——代码提交自动构建镜像、部署到 K8s、健康验收、可一键回滚。完成它意味着具备"应用上云"的完整工程能力。

## 目标

为 04 任务的 Java 应用搭建"本地→CI→K8s 生产"完整交付体系，并通过演练验收。

## 功能需求

1. **镜像体系（build/）**
   - 生产 Dockerfile（复用 03 v3 标准：多阶段+非 root+healthcheck）
   - 镜像标签策略：git-sha + 语义版本双标签；CI 中推送到本地 registry（registry 容器）
2. **本地环境（local/）**
   - compose 一键起：app+mysql+redis+ingress（nginx），含种子数据与健康检查
   - dev/prod 两 profile（复用 04 要求）
3. **K8s 清单（k8s/）**
   - 完整生产清单：namespace、deployment（三探针+资源+反亲和）、hpa、svc、ingress（TLS）、configmap/secret
   - 用 kustomize 组织 overlays：dev（1 副本/宽松）/prod（3 副本/严格）
4. **CI/CD 流水线（.github/workflows/ci.yml 或本地脚本流水线）**
   - 流水线阶段：单测→构建镜像→推送 registry→kubectl apply（kustomize set image 用 sha）→滚动验收（探针+冒烟测试）→失败自动回滚
   - 本地无 GitHub 时提供 run-pipeline.sh 等效脚本
5. **验收演练（delivery-report.md）**
   - 全流程演练：代码改动→提交→自动发布→验证
   - 故障演练：坏镜像发布→健康检查失败→自动回滚的时间线
   - 灰度演练：金丝雀部署（新旧 Deployment 并行+Ingress 权重或简单 90/10 切分）

## 输入

- 04 任务应用源码与镜像经验
- kind 集群、本地 registry 容器

## 输出

- 完整工程目录、流水线配置、演练报告

## 约束

1. 全程禁止 latest 标签；发布镜像必须可追溯（sha 与代码 commit 对应）
2. K8s 清单必须通过 kustomize build 与 kubectl apply --dry-run=server 双验证
3. 回滚必须"一条命令/自动触发"，不允许手工找镜像

## 性能要求

- 从代码提交到 K8s 新版本就绪 ≤5 分钟（记录分阶段耗时）
- 回滚耗时 ≤60 秒

## 异常情况

- registry 不可用时的构建失败处理与重试
- 冒烟测试误报（依赖服务未就绪）的等待策略

## 验收标准

1. 三套环境（compose dev/prod、k8s dev/prod）一键可起
2. 流水线端到端跑通且产物可追溯
3. 坏镜像自动回滚演练成功（时间线完整）
4. 金丝雀发布演练流量比例符合设计
5. 全部脚本 shellcheck/manifest 校验通过

## 测试要求

1. 流水线在单测失败阶段的中止与产物不发布验证
2. K8s 资源在 namespace 重建后的可重放部署
3. 镜像 sha 与运行版本的对应检查（kubectl describe 镜像 digest）

## 交付要求

1. build/、local/、k8s/、流水线文件
2. `delivery-report.md`
3. 证书、registry 配置与冒烟测试脚本

## 提示

- "构建一次、到处部署"：dev/prod 用同一镜像不同配置，不要环境间重构建
- 发布验收三关：探针绿→冒烟接口通→错误率正常，三关过了才算发布成功
- kustomize 的 set image 由 CI 注入 sha，是镜像与清单解耦的关键
- 金丝雀最简实现：同 selector 两个 Deployment 按副本数 9:1 分流，成本最低
