# Props

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Props 是父到子的单向数据流：声明→传递→校验→单向更新。本任务深入 props 的类型/校验/单向性/高级模式（透传/双向对象）。

## 目标
完成本任务后，你将能够：
- 类型化声明 props 并运行时校验（validator）
- 遵守单向数据流（本地副本模式处理"想改"的场景）
- 使用 attribute 透传（inheritAttrs/$attrs）与 v-model 参数化
- 设计 props 接口（必选/可选/默认值的边界）

## 功能需求
1. **RecipeCard props 强化**
   - 必选 recipe、可选 compact（默认 false）、size（validator 枚举校验）
   - 单向流实验：子组件直接改 props 的警告复现→本地副本（ref 拷贝）与 computed get/set 两模式的对比
2. **透传实验（props-attrs-lab.md）**
   - $attrs：未声明属性的落点（根元素继承）；inheritAttrs: false + v-bind="$attrs" 的多根组件场景
   - class/style 的合并行为实验
3. **v-model 参数化**
   - defineModel 或 modelValue+update:modelValue：RatingBadge 的受控/非受控两模式
4. **设计练习（props-design.md）**
   - 好坏 props 接口对照（布尔陷阱：compact vs size='compact' 的讨论）、对象炸开式传参（:name=:price=... vs :recipe）的权衡

## 输入
- 03 组件成果

## 输出
- 强化组件、实验记录、设计文档

## 约束
1. 子组件禁直接改 props（含对象内部字段——lint/实验双重验证）
2. validator 与 TS 类型的分工（运行时校验只在边界）
3. v-model 实现两种方式都体验（defineModel 为主）

## 性能要求
- 无特殊性能要求

## 异常情况
- 改 props 对象内部字段的静默生效（更危险）实验
- 多根组件的 attrs 丢失警告
- 布尔缺省（HTML 里只写 compact 不带值）的解析行为

## 验收标准
1. props 类型化+validator 完整
2. 单向流两模式（副本/computed）掌握
3. 透传实验（合并/多根）证据齐全
4. v-model 双模式实现
5. 设计文档结论可执行

## 测试要求
1. 改 props 警告复现记录
2. attrs 落点实验
3. v-model 受控验证

## 交付要求
1. RecipeCard 强化版 + RatingBadge
2. `props-attrs-lab.md`、`props-design.md`
3. 实验代码

## 提示
- 单向数据流的正确心态："props 是父母给的，想改就自己抄一份或者发消息回家"——直接改对象内部是最隐蔽的违宪
- 布尔 props 的陷阱：compact 传 true/false 还是枚举 size——两个布尔会组合出非法状态，枚举不会
- $attrs 是"接住没声明的属性"的兜底：透传给 input 的原生属性（placeholder）全靠它
- defineModel 是 v-model 的现代语法糖：受控组件的双向声明一行搞定——但理解 modelValue+update 才是根本
