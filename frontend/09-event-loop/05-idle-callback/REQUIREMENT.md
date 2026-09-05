# 空闲回调

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

requestIdleCallback（rIC）是"捡漏器"：浏览器空闲时才执行回调，且告诉你"本次还有多少空闲时间"。低优先级工作（埋点上报/预计算/日志清理）的正统归宿。

## 目标
完成本任务后，你将能够：
- 解释 rIC 的调度语义（空闲时机/deadline/timeout）
- 用 deadline 参数做可中断的分片处理
- 对比 rIC 与 rAF/setTimeout 的调度差异
- 处理 rIC 不可用环境的降级

## 功能需求
1. **语义实验（labs/idle-lab.html）**
   - 空闲时机验证：忙循环期间 rIC 不执行、空闲后执行；deadline.timeRemaining 的消耗观察
   - timeout 参数的行为（空闲一直不来时的强制执行）
2. **deadline 分片实践**
   - 大数组处理按 timeRemaining()>1 分片：处理中插入交互（按钮响应）验证——不被饿死的分片模式
   - 与 rAF 分帧的对比（rIC 会主动让路给交互）
3. **降级方案**
   - Safari 不支持 rIC 的降级：setTimeout(0) 版本的统一封装（`scheduleIdle`），行为差异记录
4. **应用：埋点与预计算**
   - 菜谱站浏览埋点用 rIC 批量上报（退出前的 flush——visibilitychange 兜底）
   - 搜索结果的预计算（空闲时预排下一页）
5. **笔记（idle-notes.md）**
   - 三个调度器选型表：rAF（渲染节拍）/rIC（有空再干）/setTimeout（尽量按时）

## 输入
- 菜谱站埋点场景

## 输出
- 实验页面、调度封装、埋点接入

## 约束
1. 降级封装统一入口（业务无感知调度器差异）
2. 埋点上报必须有退出兜底（visibilitychange/beforeunload flush）
3. 分片处理保持结果等价

## 性能要求
- 分片期间交互响应 <100ms（点击记录）
- 埋点上报不产生 Long Task（观察器验证）

## 异常情况
- rIC 的低频触发（Firefox 频率低）行为差异
- deadline 在回调内做同步长工作的失效（timeRemaining 不会中途更新）
- flush 与 rIC 竞争的重复上报防护

## 验收标准
1. 空闲时机与 deadline 实验正确
2. 可中断分片交互验证通过
3. 降级封装统一且行为差异记录
4. 埋点批处理+兜底 flush 落地
5. 三调度器选型表完整

## 测试要求
1. timeRemaining 消耗记录
2. 分片期间交互响应数据
3. 退出 flush 验证

## 交付要求
1. `labs/idle-lab.html` + scheduleIdle 封装
2. `idle-notes.md`
3. 埋点接入 diff

## 提示
- rIC 的契约："有空我叫你，每次告诉你还能干多久"——deadline.timeRemaining 是可中断分片的钥匙
- 三个调度器的性格：rAF 踩渲染节拍、rIC 见缝插针、setTimeout 尽力而为——把工作丢给对的调度器
- rIC 的头号坑：回调里一口气干太久，timeRemaining 就成了摆设——分片要"勤检查勤让路"
- 埋点上报的兜底（visibilitychange flush）是数据完整性保险：用户关页前那批数据别丢
