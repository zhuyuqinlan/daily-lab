# 模板语法

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Vue 模板是"声明式视图"：插值、指令、条件、循环把数据映射为 DOM。本任务系统掌握模板语法与其编译产物（渲染函数）的关系——模板不是魔法，是渲染函数的语法糖。

## 目标
完成本任务后，你将能够：
- 熟练使用插值与指令（v-if/v-show/v-for/v-bind/v-on/v-html）
- 理解 v-if 与 v-show 的本质差异与选型
- 正确使用 v-for（key/索引/对象遍历）
- 查看模板编译产物理解渲染函数

## 功能需求
1. **指令全练（views/TemplatePlayground.vue）**
   - v-if/v-else-if/v-else、v-show、v-for（数组/对象/嵌套）+key、v-bind 简写与动态参数、v-on 修饰符（prevent/stop/once）、v-html 的风险标注
2. **v-if vs v-show 实验**
   - 切换 1000 元素显隐：两方案的真实 DOM 操作差异（DevTools Elements/性能）——选型结论（切换频率/初始成本）
3. **v-for 与 key 实验**
   - 无 key vs index key vs 唯一 key：列表头部插入时的更新行为（组件状态串位复现——复用 08-08 的认知）
   - v-for 与 v-if 同标签的禁令（优先级/可读性）与正确写法（computed 预过滤）
4. **编译产物观察（template-lab.md）**
   - Vite 的模板编译查看（vue-repl 或本地 sourcemap）：模板→render 函数→patch flag 的对应关系（静态提升/patchFlag 优化初探）
5. **v-html 安全**
   - 用户数据进 v-html 的 XSS 演示（本地）与 DOMPurify 方案——与 05-09/17 呼应

## 输入
- 菜谱数据

## 输出
- 练习页、实验记录

## 约束
1. v-for 必带唯一 key；v-if/v-for 不同标签共存
2. v-html 仅限可信内容（用户数据必须净化——案例落地）
3. 编译产物观察至少覆盖 patchFlag 与静态提升两例

## 性能要求
- 大列表切换场景 v-show/v-if 的选型有数据支撑

## 异常情况
- index 作 key 的状态串位复现（输入框实验）
- v-if 与 v-show 在表单组件上的差异（组件生命周期）
- 动态参数（:[eventName]）的大小写限制

## 验收标准
1. 全部指令正确使用
2. v-if/v-show 选型有实验数据
3. key 三方案实验复现串位
4. 编译产物笔记完成
5. v-html 安全方案落地

## 测试要求
1. 两方案切换对比数据
2. key 串位实验记录
3. 编译产物截图

## 交付要求
1. TemplatePlayground.vue + 列表页更新
2. `template-lab.md`
3. v-html 净化代码

## 提示
- 模板的真相："你写的模板会被编译成 render 函数"——理解编译产物（patchFlag/静态提升）就懂了 Vue3 的性能优化思路
- v-if 换的是"元素生死"、v-show 换的是"display"——低频重内容用 if，高频轻内容用 show
- key 的教训从原生 DOM（08-08）一路贯穿到框架：唯一业务 key 永远优先于 index
- v-html 是 XSS 的直通车：用户数据要么不进 v-html，要么 DOMPurify 洗过
