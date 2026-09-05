# 虚拟 DOM

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

08-07 的 updateList 已是极简 diff；本任务实现真正的 Virtual DOM：vnode 树→渲染→新旧树 diff→最小化 patch。亲手造一个微型 VDOM（≤300 行），理解 React/Vue 的核心机制与"为什么 key 这么重要"。

## 目标
完成本任务后，你将能够：
- 设计 vnode 结构（type/props/children/key）
- 实现 mount（vnode→真实 DOM）与 patch（diff 最小更新）
- 理解同层比较与 key 的 diff 策略
- 用事件委托处理 vnode 声明的事件

## 功能需求
1. **vnode 设计（src/vdom/）**
   - `h(tag, props, children)`：props 含 attrs/style/onXxx；children 支持字符串与 vnode 数组；key 支持
2. **mount 实现**
   - vnode→HTMLElement（属性/样式/事件区分处理：onXxx→addEventListener）
3. **patch 实现（核心）**
   - 同类型：props diff（增/改/删）、children diff（文本/单子/列表）
   - 列表 diff（key 版）：新序列 vs 旧序列的最小操作（复用/移动/新建/删除）——先实现"旧 key 映射+遍历新列表"的 O(n) 简化版，记录与完整算法（最长递增子序列）的差距
4. **无 key 的代价实验**
   - 同场景有 key vs 无 key（输入框内容串位复现——经典 demo：列表首部插入带输入框的项）
5. **重构菜谱列表**
   - 用自研 VDOM 渲染列表与筛选（数据变更→h 新树→patch）——与 08-03 updateList 对比
6. **文档（vdom-notes.md）**
   - 与真实框架的差距清单（组件化/hooks/编译优化/调度）——诚实定位

## 输入
- 菜谱数据与 TS 工程

## 输出
- vdom 库（≤300 行核心）、实验、重构

## 约束
1. 核心代码行数上限（mount+patch ≤300 行）——逼出精华
2. 事件绑定用委托或直接绑定均可但需可卸载（unmount 支持）
3. props diff 覆盖：新增/删除/样式对象变更/事件替换

## 性能要求
- 千条列表随机改 10 条：patch 节点操作数 ≤ 实际变更数的 2 倍（记录操作计数）
- 全量重渲 vs patch 的耗时对比数据

## 异常情况
- 无 key 插入导致的状态串位（输入框实验）
- 同类型不同 tag（div→span）的替换分支
- 卸载时事件监听未清理的泄漏（检测）

## 验收标准
1. mount/patch 全功能可用（attrs/style/events/children）
2. 列表 diff 的复用/移动/删建正确
3. 无 key 串位实验复现并解释
4. 菜谱列表 VDOM 化运行正常
5. 与真实框架差距清单诚实

## 测试要求
1. diff 操作计数（复用率断言）
2. 无 key 串位复现
3. 卸载清理检测

## 交付要求
1. src/vdom/ 全部代码
2. `vdom-notes.md`
3. 菜谱列表重构 diff

## 提示
- VDOM 的三步曲：数据→新 vnode 树→与旧树 diff→最小 patch——React/Vue 的心跳就是这个循环
- key 的本质是"diff 的对账依据"：有 key 精确认亲，无 key 只能按位置猜——猜错就串位（输入框实验是铁证）
- 你的 O(n) 简化 diff 和 Vue3 的最长递增子序列差的是"移动最少"优化——差距清单写清楚就是最好的学习证明
- patch 的属性分支（attrs/style/events）各有语义：style 是对象要逐键比、事件要换绑——细节里全是工程
