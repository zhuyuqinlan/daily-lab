# DOM 操作

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

DOM 增删改是交互的血肉：插入位置（before/after/prepend/append）、替换与克隆、批量更新策略。本任务建立"结构化修改"的工具箱并实践批量更新模式。

## 目标
完成本任务后，你将能够：
- 熟练使用现代插入 API（append/prepend/before/after/replaceWith）
- 使用克隆（deep/事件处理器的边界）
- 实现"列表全量重渲"与"最小化更新"两种模式并对比
- 编写批量更新的工具函数

## 功能需求
1. **插入 API 实验（labs/manipulation-lab.html）**
   - 五种插入位置 + insertAdjacentHTML 的四方位；与旧 API（insertBefore）的对照
2. **克隆实验**
   - cloneNode(true/false) 的事件处理器行为（克隆不带监听——实验验证）与重建策略
3. **两种列表更新模式对比（核心实验）**
   - 全量重渲（innerHTML 重建）vs 最小化更新（复用节点改内容/增删差异）：千条列表的操作耗时对比（增/删/改单项）
   - 结论与适用边界记录（简单场景全量/高频交互最小化——为框架 diff 铺垫）
4. **批量更新工具**
   - `updateList(container, items, render, keyFn)`：按 key 复用/新增/删除节点（手写极简 diff）
5. **实践：菜谱列表接入 updateList**

## 输入
- 菜谱数据与 dom 工具库

## 输出
- 工具函数、对比实验、接入

## 约束
1. updateList 必须用 key 复用（无 key 全量重建的退化要说明）
2. 两种模式对比控制变量（同数据同操作序列）
3. 克隆的事件边界结论以实验为准

## 性能要求
- 千条列表单条更新：最小化模式比全量重渲快 ≥10 倍（记录）

## 异常情况
- key 重复的更新错乱复现
- 克隆节点上的事件"丢失"误会
- replaceWith 后旧引用的 isConnected 失效（复用 08-01）

## 验收标准
1. 插入 API 全覆盖实验
2. 克隆语义验证清晰
3. 两模式对比数据与边界结论
4. updateList 正确（key 复用/增删/排序）
5. 菜谱列表接入生效

## 测试要求
1. 两模式耗时表
2. key 错乱复现
3. updateList 的增删改排序用例

## 交付要求
1. `labs/manipulation-lab.html` + updateList.ts
2. 接入 diff
3. 对比数据

## 提示
- "全量重渲 vs 最小化更新"是前端框架存在的理由：手写 updateList 的极简 diff，你就亲手造了一个微型 Vue
- key 是复用的身份证：没有 key 的列表更新只能靠位置对齐——错位与状态串号都源于此
- 克隆不带事件监听是规范行为：克隆的是"结构快照"不是"活体"——事件要在克隆后重新绑
- 现代插入 API（append/prepend/before/after）可以一次插多个、直接收字符串——旧 API 的一半代码可以删了
