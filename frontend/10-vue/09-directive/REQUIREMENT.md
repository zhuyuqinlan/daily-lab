# 指令

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

自定义指令是"DOM 级复用"：把底层 DOM 行为（聚焦/懒加载/权限控制）封装成 v-xxx。与组件（逻辑复用）相对，指令面向"直接操作元素"的场景。

## 目标
完成本任务后，你将能够：
- 编写自定义指令（钩子/参数/修饰符）
- 实现三个实用指令（v-focus/v-lazy/v-permission）
- 理解指令与组件/组合式函数的分工
- 处理指令的清理与 SSR 注意

## 功能需求
1. **指令骨架（directives/）**
   - 钩子时序：created/mounted/updated/unmounted 的调用时机实验（打印验证）
   - 绑定值/参数/修饰符的读取（v-lazy:img.top="url" 的三要素）
2. **v-focus**
   - mounted 时聚焦；带修饰符 select（全选）；输入框在弹窗中复用验证
3. **v-lazy**
   - IntersectionObserver 实现图片懒加载（复用 05 知识）；unmounted 时 observer 断开（清理纪律）；与原生 loading=lazy 的对比结论
4. **v-permission**
   - 权限指令：无权限移除元素（remove）vs 隐藏（display）的语义差异实验（安全层面前端控制的边界声明）
5. **分工笔记（directive-notes.md）**
   - 指令 vs 组件 vs composables 的选择表；SSR 中指令的限制（Direct 操作 DOM 不可渲染）记录

## 输入
- 菜谱站（图片列表/权限场景模拟）

## 输出
- 三个指令、实验记录

## 约束
1. 指令资源配对（observer/监听 unmounted 清理——复用 08-08 纪律）
2. 值更新语义明确（updated 钩子里懒加载 src 切换的正确处理）
3. v-permission 注明"前端权限只是体验，鉴权在后端"

## 性能要求
- v-lazy：百图列表首屏仅加载可视区（Network 证据）

## 异常情况
- 指令 observer 未清理的泄漏复现
- v-model 类指令的更新值与元素值同步问题
- updated 中重复初始化的防护

## 验收标准
1. 钩子时序实验记录
2. 三指令全部可用（含参数/修饰符）
3. v-lazy 首屏加载证据
4. 权限两语义（移除/隐藏）对比清楚
5. 分工笔记与 SSR 限制记录

## 测试要求
1. 钩子调用顺序输出
2. lazy 加载 Network 截图
3. 泄漏检测（三拍法）

## 交付要求
1. directives/ 目录 + 全局注册
2. `directive-notes.md`
3. 使用示例

## 提示
- 指令的定位："当一个行为本质是'对这个 DOM 元素做点事'，就写成指令"——聚焦/懒加载/拖拽都是典型
- 指令也要讲资源配对：IntersectionObserver 在 mounted 开、unmounted 断——指令是迷你组件，纪律一样
- 移除 vs 隐藏的权限语义：remove 让"看不到"（但 inspect 能看到曾被渲染过）——真正的安全永远在后端
- 指令与 composable 的分界：要碰 DOM 用指令、纯逻辑用 composable——useLazyLoad（组合式）和 v-lazy（指令）是同一逻辑的两个出口
