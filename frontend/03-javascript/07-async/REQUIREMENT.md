# 异步编程

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

JS 单线程却要处理 IO：事件循环+回调→Promise→async/await 的演进史就是可读性进化史。本任务吃透 Promise 三态与组合器，用 async/await 重写异步代码，理解错误传播。

## 目标
完成本任务后，你将能够：
- 解释事件循环与回调队列的基本模型
- 熟练使用 Promise（创建/then 链/composition）
- 用 async/await 写同步风格的异步代码并正确处理错误
- 使用 Promise.all/allSettled/race 组合器

## 功能需求
1. **事件循环初探（labs/async.html）**
   - console 输出顺序实验：同步→微任务→宏任务的基本排序（setTimeout vs Promise.then）
2. **Promise 实践**
   - 手写 `fetchRecipe(id)` Promise 封装（模拟延迟+失败）；then 链的值传递与错误跳转
   - 链式错误处理：一次 catch 捕获全链 vs 分段 catch 的语义
3. **async/await 重写**
   - 用 async/await 重写 then 链；try/catch 错误处理；串行 vs 并行的耗时对比（await 两个 vs Promise.all 两个）
4. **组合器实验**
   - all（全成）/allSettled（全跑）/race（抢跑）/any（首个成功）四组合器的行为矩阵
5. **实战接入（async-notes.md）**
   - 菜谱站搜索接入模拟 API（async 函数+加载态+错误态 UI 三态处理）

## 输入
- 模拟 API（Promise 化延迟函数）
- 菜谱站搜索 UI

## 输出
- 实验页面、实战接入、笔记

## 约束
1. 业务代码 async/await 优先（then 链仅在实验区）
2. 每个 await 都有错误处理策略（try/catch 或上层 catch——不允许裸奔）
3. 并行机会显式使用 Promise.all（串行借口要注明"有序依赖"）

## 性能要求
- 并行 vs 串行对比数据（两任务各 1s：并行 ≈1s，串行 ≈2s）

## 异常情况
- await 在非 async 函数的语法错误
- Promise.all 一败全败的语义（与 allSettled 对照）
- async 函数返回值是 Promise 的隐式包装（双层 await 的多余）

## 验收标准
1. 事件循环排序实验结论正确
2. Promise 封装与链式语义验证
3. async/await 重写与错误处理完整
4. 四组合器行为矩阵齐全
5. 搜索三态（加载/成功/错误）接入

## 测试要求
1. 输出顺序断言
2. 组合器矩阵（成功/失败组合）
3. 三态 UI 的状态切换

## 交付要求
1. `labs/async.html` + 实战 js
2. `async-notes.md`
3. 时序与对比数据

## 提示
- 事件循环排序口诀：同步代码 → 微任务（Promise.then）→ 宏任务（setTimeout）——一轮一轮来
- async/await 不是"同步化"，是"同步的写法"：它依然是 Promise，只是语法糖让你不晕
- Promise.all 的"一败全败"是特性不是缺陷：要全部结果就 allSettled——语义选对了代码就顺
- 两个独立请求先 await 再 await 是性能事故：能并行就 all——审代码时的高频问题
