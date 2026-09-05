# Props

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Props 是组件的输入契约：类型化（TS 接口）、只读、单向流动。React 的 props 同样不可变，"想改"的答案是回调上行（与 Vue emit 同构）。本任务完成菜谱站通信闭环。

## 目标
完成本任务后，你将能够：
- 类型化定义 props（interface/工具类型/默认值）
- 遵守单向流（回调上行的规范形态）
- 使用 children 与回调 props 的组合
- 对比 Vue 的 props/emit 与 React 的 props/callback

## 功能需求
1. **类型化 props**
   - RecipeCardProps 接口：recipe/compact?/onSelect/onToggleFavorite——回调全类型化
   - 默认值：默认参数 vs 解构默认（可选项处理）
2. **回调上行（收藏流）**
   - Card 不改数据只回调→List 持有状态并更新→props 下发——单向环验证
   - "子组件改 props"在 React 的直接不可能性（对比 Vue 的对象内改可跑——更彻底的不可变）
3. **回调命名与设计（props-design.md）**
   - on 前缀约定/handle 前缀（实现侧）；payload 风格（复用 Vue 05 的选择）
   - props 钻取（prop drilling）问题初见：三层传递的痛点记录（Context 预告）
4. **受控模式**
   - RatingBadge 受控值+onChange：与 Vue v-model 的同构对照
5. **对比笔记（react-props-vs-vue.md）**
   - emit→callback 的语义等价；attrs 透传差异（React 无 $attrs 的显式性）

## 输入
- 03 组件成果

## 输出
- 类型化组件、通信闭环、对比文档

## 约束
1. props 全类型化+只读（禁 mutate props 对象——TS readonly 辅助）
2. 回调命名 onXxx（props）/handleXxx（内部）纪律
3. 收藏流单向验证（数据流图核对）

## 性能要求
- 无特殊性能要求

## 异常情况
- props 对象 mutate 在 React 下的"看不见"（下次渲染被覆盖）实验
- prop drilling 三层的传递噪音记录
- 回调 props 变化导致的子组件重渲染（memo 伏笔）

## 验收标准
1. props 类型化完整（回调含签名）
2. 单向流闭环（数据流图核对）
3. prop drilling 痛点记录
4. 受控组件与 Vue 同构对照
5. 对比笔记结论清晰

## 测试要求
1. 数据流图核对
2. mutate 实验记录
3. 三层传递走查

## 交付要求
1. 组件 props 改造
2. `props-design.md`、`react-props-vs-vue.md`
3. 闭环演示

## 提示
- React 的通信公式："props 下行 + callback 上行"——Vue 的 emit 在 React 里就是一个普通的回调 prop
- props 在 React 是彻底只读：连 Vue 那种"改对象内部能跑"的口子都没有——不可变哲学贯彻到底
- 回调 props 的改名会改变子组件重渲染行为（引用变化）——它就是 06 任务 memo 优化的伏笔
- prop drilling 的痛是 Context/状态库存在的理由：先体验痛，再学解药——顺序不能反
