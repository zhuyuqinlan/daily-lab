# 微任务

## 难度: ★★★☆☆ | 预计时间: 2-3小时

## 背景

微任务是"插队特权"：每次栈清空后立即清空整个微任务队列，渲染都排在它后面。Promise.then/queueMicrotask/MutationObserver 是三大来源。微任务让 Promise 链"原子化"，也能制造最深的卡死。

## 目标
完成本任务后，你将能够：
- 验证微任务的执行时机（栈清空即清空微任务队列）
- 区分三大微任务来源的行为
- 解释"微任务风暴"的卡死机制
- 用 queueMicrotask 做合法应用（批处理/观察者）

## 功能需求
1. **时机实验（labs/microtask-lab.html）**
   - 经典四行输出题（setTimeout/Promise/async 混排）——预测与验证
   - "同步代码中途的 Promise.then 何时执行"：同步脚本最后一行前插入的实验（栈清空才执行验证）
2. **来源对比**
   - queueMicrotask vs Promise.then vs MutationObserver 的顺序与触发时机
3. **微任务风暴实验**
   - 递归微任务（then 里再 then 无限）的页面冻结复现（沙盒页）；与 setTimeout 递归（可渲染）的对照——"为何一个是死锁一个是正常"
4. **合法应用**
   - 批量状态更新：多次 setData 用 queueMicrotask 合并一次渲染（微任务批处理模式）
   - MutationObserver 监听 DOM 变化的防抖应用
5. **笔记（microtask-notes.md）**

## 输入
- 沙盒实验页

## 输出
- 实验记录、批处理应用

## 约束
1. 风暴实验在独立沙盒页（可关闭）
2. 批处理实现保持语义等价（最终状态一致）
3. 预测题先预测后验证（诚实记录）

## 性能要求
- 批处理把 N 次渲染合并为 1 次（计数证据）

## 异常情况
- async 函数的多层 await 与微任务队列的关系实验
- MutationObserver 回调的批量记录（mutations 数组）语义
- 微任务中同步抛错的 unhandledrejection 行为

## 验收标准
1. 时机实验全部预测记录并验证
2. 三来源行为差异清晰
3. 风暴 vs 定时器对照解释正确
4. 批处理应用落地且有计数证据
5. 笔记模型图完整

## 测试要求
1. 预测题对照表
2. 风暴复现记录
3. 批处理渲染计数

## 交付要求
1. `labs/microtask-lab.html` + 批处理接入
2. `microtask-notes.md`
3. 计数证据

## 提示
- 微任务的特权一句话："栈一空就全清微任务，渲染都得靠边"——所以 Promise 链之间插不进渲染
- 微任务风暴是"礼貌的死锁"：它不报错不崩溃，页面就是永久无响应——比死循环更阴险
- queueMicrotask 的正当用途：状态合并批处理——"这一轮的所有修改，攒到微任务里一次渲染"
- MutationObserver 是 DOM 的观察者模式：批量回调（一次给全部变更）天然适合防抖
