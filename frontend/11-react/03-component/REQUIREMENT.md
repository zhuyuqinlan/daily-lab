# 组件

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

React 组件=接受 props 返回 UI 的函数：组合是它的复用方式（组件树/children/组合优于继承）。本任务把菜谱站拆成 React 组件树。

## 目标
完成本任务后，你将能够：
- 设计 React 组件树与组合结构
- 使用 children 与组合模式（插槽的 React 答案）
- 编写纯组件（无副作用渲染）
- 组织组件文件结构

## 功能需求
1. **组件树（components.md）**
   - RecipeCard/RecipeList/SearchBar/EmptyState/PageLayout——与 Vue 版同构对照
2. **children 与组合**
   - PageLayout{children} + EmptyState 默认内容（children）+ render props 思想一例（List items→render item——复用性与灵活性的实验）
3. **纯组件纪律**
   - 渲染期副作用（请求/改外部变量）的违反案例与正确位置（Effect 预告）
   - 相同 props 相同输出的验证（渲染计数）
4. **组合 vs 继承（component-lab.md）**
   - "组合优于继承"的 React 官方立场：用 children/组合复刻一个"继承场景"的实验
5. **文件组织**
   - 组件目录约定（组件+样式+测试同目录 vs 分离）——选择与理由

## 输入
- Vue 版组件树（对照）

## 输出
- 组件树实现、实验记录

## 约束
1. 渲染函数纯（禁副作用——实验证明违反的后果）
2. 组件单一职责（与 Vue 版对齐便于对比）
3. children/render props 的使用有场景依据

## 性能要求
- 相同 props 重渲染的行为记录（后续 memo 的伏笔）

## 异常情况
- 渲染期发请求的重复调用问题
- children 的重复渲染特性（父渲染则 children 重渲）记录
- 条件返回不同组件树的 unmount/remount 语义（状态丢失）

## 验收标准
1. 组件树与 Vue 版同构对照完成
2. children/组合模式应用正确
3. 纯组件纪律与违反案例清楚
4. 组合优于继承的实验论证
5. 文件组织约定落地

## 测试要求
1. 渲染纯度实验记录
2. 组合 vs 继承对照
3. 组件树图核对

## 交付要求
1. components/ 实现
2. `component-lab.md`、`components.md`
3. 对照说明

## 提示
- React 组件就是函数：props 进、UI 出——"组合"是唯一的复用姿势，children 就是它的"插槽"
- 组合优于继承在 React 里不是建议是事实：class 继承在函数组件世界根本没有位置——children/render props/hooks 取代了一切
- 渲染必须纯：渲染期发请求会随重渲染重复发生——副作用住进 useEffect（06 任务的家）
- 条件返回不同组件树要小心：组件类型变了=卸载重建=状态清零——用 CSS 或 key 控制才保状态
