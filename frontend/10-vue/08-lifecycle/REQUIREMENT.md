# 生命周期

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

生命周期钩子是组件的"人生节点"：创建→挂载→更新→卸载。组合式 API 里 onMounted 等注册时机有讲究（同步 setup 中）。本任务掌握钩子时序与资源管理的挂钩点。

## 目标
完成本任务后，你将能够：
- 说出组件生命周期的完整时序（含父子嵌套顺序）
- 在正确的钩子做正确的事（请求/DOM/监听/定时器）
- 处理卸载清理（监听/定时器/请求取消）
- 理解 setup 与钩子的注册时机约束

## 功能需求
1. **时序实验（labs/lifecycle-lab）**
   - 父子组件钩子顺序：父 setup→子 setup→子 mounted→父 mounted 的完整记录
   - 更新时序：数据变→beforeUpdate→DOM 更新→updated；onMounted 里改数据的路径
2. **正确的钩子做正确的事**
   - 请求：onMounted（或 setup 直接——SSR 差异说明）；DOM 操作：onMounted 后（ref 可用性实验：setup 中 ref 未挂载）
   - 定时器/监听：onMounted 注册+onUnmounted 清理（配对审计）
3. **卸载清理实验**
   - 组件卸载（v-if 切换）后：定时器/监听/请求的清理与未清理的泄漏对照（复用 05-06 三拍法）
4. **keep-alive 初探**
   - onActivated/onDeactivated：列表页缓存时刷新数据的正确钩子
5. **笔记（lifecycle-notes.md）**
   - 时序图（自绘）+ "资源配对表"（什么资源在哪个钩子配对清理）

## 输入
- 菜谱站组件

## 输出
- 时序实验、清理改造、笔记

## 约束
1. 每个定时器/监听必须有对应卸载清理（配对审计清单）
2. setup 中禁异步后注册钩子（钩子必须在同步 setup 注册——实验验证警告）
3. DOM 操作全部在 onMounted 后（ref 可用性证明）

## 性能要求
- 组件反复挂载卸载 50 次：无监听器/定时器残留（三拍法证据）

## 异常情况
- setup 中 ref 为 null 的时机问题（onMounted 前）
- 钩子里注册钩子的警告复现
- updated 钩子里改数据的死循环风险

## 验收标准
1. 父子时序实验记录完整
2. 资源配对表执行（挂载卸载全对齐）
3. 泄漏对照实验（有清理/无清理）证据
4. keep-alive 钩子使用正确
5. 时序图与配对表文档化

## 测试要求
1. 钩子顺序 console 记录
2. 50 次挂载卸载的残留检测
3. ref 时机实验记录

## 交付要求
1. 时序实验组件 + 清理改造 diff
2. `lifecycle-notes.md`
3. 配对审计清单

## 提示
- 生命周期的记忆主线："setup（生）→mounted（见世面）→updated（成长）→unmounted（落幕）"——嵌套时子的 mounted 先于父
- 资源配对是生命周期最重要的纪律：onMounted 开的定时器/监听/订阅，onUnmounted 必须一一关闭——配对表是审计工具
- setup 里同步注册钩子是铁律：异步之后再 onMounted 就是无效注册——Vue 会警告你
- ref 在 setup 里是 null：DOM 还没生出来——操作它的地方只属于 onMounted 及以后
