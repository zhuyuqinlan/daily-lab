# Actuator

## 学习目标
- 启用 Actuator 并按需暴露端点（默认仅 health，手动放开 info/metrics/env）
- 访问 /actuator/health 及其细节（DOWN 时聚合状态与组件明细）
- 实现 MICrometer 自定义指标（Counter/Gauge/Timer）并在 /actuator/metrics 查询
- 编写自定义 HealthIndicator 并验证 UP/DOWN 聚合逻辑
- 配置 liveness/readiness 探针端点（K8s 场景）
- 理解端点暴露（exposure）与启用（enabled）两层开关的区别
