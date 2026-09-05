# Context

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Context 解决 prop drilling：跨层级传递"全局性"数据（主题/登录态/语言）。但 Context 的重渲染传播与滥用风险同样真实——"Context 是逃生舱不是集装箱"。

## 目标
完成本任务后，你将能够：
- 创建与消费 Context（createContext/useContext）
- 拆分 Context 避免过度重渲染（状态/分发分离）
- 识别 Context 的适用与滥用边界
- 实现 ThemeContext（暗色模式——复用 02-10 主题）

## 功能需求
1. **prop drilling 复盘到 Context**
   - 先复现三层 drilling（04 的痛点）→Context 化改造——前后代码量对比
2. **ThemeContext 实战**
   - 主题状态+切换+消费（useTheme 组合封装）；CSS 变量联动（复用 02-10）
   - 渲染传播实验：Context 值变化时全部消费者的重渲染验证（渲染计数）
3. **Context 拆分策略**
   - 状态与 dispatch 分离（value 拆两个 Context）：只读消费者不随写重渲染——对照实验
   - 下游 memo 的配合（children 稳定性的作用）
4. **滥用警示（context-anti-patterns.md）**
   - 把频繁变化的状态塞 Context（每个消费组件全重渲染）的反模式实验
   - "Context 用于低频全局数据"的准则与替代方案（状态库预告）
5. **实践：菜谱站收藏与主题双 Context**
   - FavoritesContext（含操作方法）与 ThemeContext 分离；消费组件分别接入

## 输入
- 菜谱站与 04 痛点

## 输出
- 双 Context 实现、实验记录

## 约束
1. Context value 记忆化（useMemo）防每渲染新引用
2. 状态/分发分离策略落地（对照实验数据）
3. 每个消费者声明依赖理由（滥用自查）

## 性能要求
- 拆分后只读消费者零额外重渲染（计数证据）

## 异常情况
- value 内联对象导致的每渲染全量传播实验
- memo 的 children 陷阱（children 引用不稳定的失效）
- Context 默认值 vs Provider 缺失的报错体验

## 验收标准
1. drilling→Context 的改造对比完整
2. 主题联动 CSS 变量生效
3. 拆分策略的重渲染对照数据
4. 滥用反模式实验复现
5. 双 Context 落地（收藏/主题）

## 测试要求
1. 重渲染计数对照
2. value 引用稳定性验证
3. 双主题切换截图

## 交付要求
1. 双 Context 代码
2. `context-anti-patterns.md`
3. 对照数据

## 提示
- Context 的定位一句话："低频的全局环境数据"——主题/语言/登录态适合，实时业务数据是滥用
- value 内联对象是 Context 头号性能陷阱：每渲染都是新引用，全消费者陪跑——useMemo 包起来是基本功
- 状态与分发分两个 Context 是官方推荐：读的人只订阅读的——重渲染传播被物理隔离
- Context 不是状态管理库：它只解决"传递"，不解决"更新效率与逻辑组织"——那是状态库（12 阶段）的活
