# 任务队列

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

宏任务（task）是事件循环的"取件单位"：setTimeout/事件回调/网络回调各排成一队。本任务建立宏任务视角：任务来源、排队语义、延迟精度与长任务的代价。

## 目标
完成本任务后，你将能够：
- 列举宏任务的来源并验证排队顺序
- 解释 setTimeout 的最小延迟与 clamp 规则
- 实测长任务对交互的影响（INP 视角）
- 用任务化思路拆分工作

## 功能需求
1. **任务来源实验（labs/task-lab.html）**
   - 多来源排队：setTimeout/点击事件/MessageChannel/ Promise（微任务对照）的执行顺序实验
   - 同源 FIFO 验证：多个 setTimeout(0) 按注册序执行
2. **延迟精度实验**
   - setTimeout(fn, 0) 实际延迟测量（嵌套 5 层后的 4ms clamp 复现）
   - 后台标签页的节流（1s+）与密集定时器限流记录
3. **长任务与 INP（inp-lab.md）**
   - 长任务（>50ms）的标记与交互延迟：点击按钮后 500ms 才变灰的复现
   - Performance 面板 Long Task 标记与 PerformanceObserver（longtask）API 采集
4. **任务拆分实践**
   - 重计算拆成多个任务（每任务 ≤16ms）：响应性恢复对比（复用 05-05 衔接）

## 输入
- 测试页面与 Performance 工具

## 输出
- 实验记录、任务拆分实践

## 约束
1. 延迟测量用 performance.now 高精度计时（Date.now 的精度问题说明）
2. 长任务实验有 PerformanceObserver 采集数据（非目测）
3. 拆分保持结果等价

## 性能要求
- 拆分后 Long Task 数量归零（观察器证据）

## 异常情况
- setTimeout 传字符串参数的隐式 eval 陷阱
- 嵌套层级与 4ms clamp 的关系（第 5 层才开始？实验确认）
- MessageChannel 作为"最快宏任务"的现象与用途

## 验收标准
1. 任务来源与顺序实验结论正确
2. clamp 与后台节流实测记录
3. 长任务采集（观察器数据）与交互影响证据
4. 拆分实践达标
5. 高精度计时应用正确

## 测试要求
1. 顺序实验输出
2. 延迟测量数据表
3. Long Task 前后对比

## 交付要求
1. `labs/task-lab.html`
2. `task-lab.md`
3. 拆分实践 diff

## 提示
- 宏任务的家族很大：定时器、事件、网络回调、MessageChannel——同一队列按序执行，一轮只取一个
- setTimeout 的 0 不是 0：嵌套 5 层后被 clamp 到 4ms，后台标签页更是秒级——它从来不保证准时，只保证"至少这么久"
- 长任务（>50ms）是交互卡顿的元凶：PerformanceObserver('longtask') 让它无处遁形——INP 优化的第一步
- MessageChannel 是"最快的宏任务"：postMessage 直达，比 setTimeout 快——任务拆分的利器
