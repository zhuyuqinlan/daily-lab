# 计算属性

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

computed 是"派生状态"：从已有状态计算新状态并缓存。它与方法的差异（缓存）、与 watch 的分工（声明式派生 vs 命令式响应）是响应式设计的核心选择。

## 目标
完成本任务后，你将能够：
- 正确使用 computed（缓存/依赖收集/只读语义）
- 设计可写的 computed（get/set）
- 划分 computed vs method vs watch 的职责
- 处理计算属性的常见误用（副作用/异步）

## 功能需求
1. **缓存实验（labs/computed-lab）**
   - computed vs method：依赖不变时重复访问（计数器证明缓存命中）；依赖变更才重算
2. **菜谱站派生状态**
   - filteredRecipes（搜索+分类+难度三条件链式）、favoriteCount、groupedByCategory——全部 computed 化
   - 可写 computed：搜索词与 URL query 的双向（get 从路由读/set 写路由——复用 08 History 思想）
3. **职责划分（computed-vs-watch.md）**
   - 三者的决策表：派生值→computed、副作用→watch、事件→method
   - 反模式案例：computed 里发请求/改状态（副作用）——危害与正确改法
4. **链式 computed**
   - filteredRecipes → paginatedRecipes → pagedCount 的依赖链（缓存逐级生效验证）
5. **性能观察**
   - 大列表过滤的 computed 缓存收益（输入时重算次数计数）

## 输入
- 菜谱站列表

## 输出
- computed 化改造、实验记录

## 约束
1. computed 内零副作用（禁请求/禁改状态）——lint 式自查
2. 派生状态禁止"手动同步"（watch 复制数据是反模式案例）
3. 可写 computed 必须有明确语义（双向映射）

## 性能要求
- 输入 10 次：重算次数=依赖变化次数（非输入次数——缓存证据）

## 异常情况
- computed 内访问 Date.now（非响应式依赖，永不重算）的陷阱
- setter 中再改自身依赖的循环风险
- 大列表 computed 的重算成本（过滤复杂度）记录

## 验收标准
1. 缓存行为有计数证据
2. 菜谱站派生状态全部 computed 化
3. 可写 computed（路由双向）可用
4. 职责决策表与反模式清晰
5. 链式依赖缓存生效

## 测试要求
1. 缓存命中计数
2. 反模式案例复现
3. 链式重算验证

## 交付要求
1. 列表页 computed 化 diff
2. `computed-vs-watch.md`
3. 实验代码

## 提示
- computed 的黄金定义："声明数据是什么，而不是怎么变"——filteredRecipes 描述"过滤后的列表"，不描述"输入时要干什么"
- computed 缓存的依赖是"响应式追踪"：访问了谁就依赖谁——Date.now() 这种"隐士"依赖不到，结果永不更新
- computed 里发请求是新手最危险的错误：它可能被调用 N 次（缓存失效重算）——副作用请去 watch 或事件
- 可写 computed 的正当场景："外部状态的映射"（URL/表单双向）——它本质是 get/set 两个方向的声明
