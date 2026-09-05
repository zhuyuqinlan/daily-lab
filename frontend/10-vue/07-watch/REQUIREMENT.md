# 侦听器

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

watch 处理"数据变了做点事"：副作用调度（请求/存储/路由）。本任务掌握 watch/watchEffect 的语义差异（惰性/依赖收集）、选项（deep/immediate/flush）、清理与停止。

## 目标
完成本任务后，你将能够：
- 正确使用 watch（单源/多源/深层/立即）
- 区分 watch 与 watchEffect 的依赖收集语义
- 实现副作用清理（onCleanup）与停止
- 用 debounce 组合优化高频触发

## 功能需求
1. **watch 基础实验（labs/watch-lab）**
   - 单 ref/reactive（deep 必要性实验：嵌套变更不 deep 不触发）/getter 函数（精准依赖）/多源数组
   - immediate 的首次触发；flush: 'pre'|'post'|'sync' 的时序差异
2. **watchEffect 实验**
   - 自动依赖收集（用谁收集谁）与惰性缺失（立即执行一次）的语义；与 watch 的选择对照
3. **清理与停止（核心）**
   - onCleanup：搜索请求竞态清理（旧请求 onCleanup 中 abort——复用 07-09）；watchEffect 的自动停止（组件卸载）与手动停止句柄
4. **实战：菜谱站三处 watch**
   - 搜索词→防抖请求（customRef/debounce 组合）；筛选变化→URL 同步（复用 06 可写 computed 对照）；收藏变化→localStorage 持久化
5. **笔记（watch-notes.md）**
   - watch vs watchEffect vs computed 三者决策表；deep 的性能代价与精准 getter 的推荐

## 输入
- 菜谱站 computed 版

## 输出
- 实验与实战接入、笔记

## 约束
1. 所有异步副作用必须有 onCleanup（竞态防护——专测）
2. deep 仅在必要时（结构深/精度要求）并注明成本
3. 高频源必须防抖/节流（搜索词）

## 性能要求
- 竞态：快速输入时旧响应零落地（abort 证据）
- deep 大对象 watch 的成本数据（对照精准 getter）

## 异常情况
- reactive 直接 watch 的隐式 deep 与性能陷阱
- watchEffect 首次执行的副作用（请求重复）问题
- 同步 watch（flush: sync）触发循环更新的风险

## 验收标准
1. watch 全选项实验证据齐全
2. watchEffect 语义对比清晰
3. onCleanup 竞态防护落地（三态验证）
4. 三处实战（防抖/URL/持久化）可用
5. 决策表与成本数据完整

## 测试要求
1. 竞态防护断言（旧请求 abort）
2. deep 成本对照
3. flush 时序实验记录

## 交付要求
1. 三处 watch 接入 diff
2. `watch-lab`、`watch-notes.md`
3. 实验代码

## 提示
- watch 与 computed 的一句话分界："要值用 computed，要做用 watch"——派生是声明，副作用是行动
- watch 的默认是"浅+惰性"：嵌套对象变了不触发（要 deep）、首次不执行（要 immediate）——两个默认都要想清楚
- onCleanup 是竞态的解药：每次回调前先清上一次的请求/定时器——它就是异步世界的"析构函数"
- watchEffect 的自动依赖是把双刃剑：写错条件（读了不该读的）就多侦听了——精准场景显式 watch 更稳
