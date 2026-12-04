# 异步函数

## 学习目标
- 设计异步任务的受理与状态查询函数对
- 实现任务生命周期（pending/running/succeeded/failed/timeout）管理
- 实现完成回调（把结果推回模型循环）与轮询两种模式
- 处理任务堆积与背压
