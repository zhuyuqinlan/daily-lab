# 组件

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

组件是 Vue 的复用单元：单文件组件（SFC）三段式（template/script/style）、组合式 API、组件通信的入口。本任务把菜谱站拆成组件树。

## 目标
完成本任务后，你将能够：
- 设计组件树与职责边界（页面/业务组件/基础组件）
- 编写规范 SFC（script setup/props 类型化/scoped style）
- 实现组件注册与使用（局部/全局的取舍）
- 用 defineProps/withDefaults 类型化组件

## 功能需求
1. **组件树设计（components.md）**
   - 拆分：RecipeCard/RecipeList/SearchBar/RatingBadge/EmptyState——职责与数据流向图
2. **RecipeCard 组件**
   - props 类型化（defineProps<{recipe: Recipe; compact?: boolean}>）、withDefaults、emit 预告
   - scoped style（样式隔离实验：全局 class 与 scoped 的对比）
3. **基础组件规范**
   - EmptyState（空态）：slot 默认内容（预告）；命名规范（PascalCase/多词）文档化
4. **组合实验**
   - RecipeList 组合 Card+SearchBar+EmptyState：数据从哪来到哪去（单向流验证）
5. **scoped 实验（component-lab.md）**
   - scoped 的属性选择器原理（data-v-xxx）；穿透场景（子组件根元素）与 :deep 的使用

## 输入
- 菜谱站数据与设计

## 输出
- 组件树、组件实现、实验记录

## 约束
1. 组件职责单一（一个组件一句话能说清）
2. props 全部类型化（禁运行时数组简写的弱类型混用）
3. scoped style 默认；全局样式仅 tokens/重置

## 性能要求
- 无特殊性能要求

## 异常情况
- 样式泄漏（忘记 scoped）的实验记录
- props 传对象的引用共享（子改父数据）的反模式实验
- 组件名两词规则的 lint 意义（vue/multi-word-component-names）

## 验收标准
1. 组件树与数据流向图清晰
2. RecipeCard 类型化完整
3. scoped 隔离实验通过
4. 组件组合后列表功能正常
5. 组件规范文档可执行

## 测试要求
1. scoped 隔离验证
2. props 引用共享实验
3. 组件树图核对

## 交付要求
1. components/ 目录
2. `component-lab.md`、`components.md`
3. 组件实现代码

## 提示
- 组件拆分的判断："这段模板+逻辑+样式会复用吗？会独立变化吗？"——两个都是就拆
- props 是"只读合同"：子组件改 props 对象的内部属性（引用共享）能跑但会破坏单向流——它是反模式不是技巧
- scoped 的实现是"属性选择器"：给你的 DOM 打 data-v 哈希——所以它能防全局泄漏但防不了子组件根元素
- defineProps 的类型参数会被编译器"逆向"成运行时 props——类型即运行时，TS 与 Vue 的深度联姻
