# 优化

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

HTML 层面的优化常被忽视却收益巨大：文档顺序、资源加载提示（preload/prefetch）、图片尺寸声明、DOM 精简。本任务对菜谱站做一次"零框架"的 HTML 性能体检。

## 目标
完成本任务后，你将能够：
- 应用资源加载提示（preload/prefetch/dns-prefetch）并验证效果
- 用 width/height 消除图片布局偏移（CLS）
- 精简 DOM 结构（深度与数量意识）
- 用 Lighthouse 量化优化前后

## 功能需求
1. **布局偏移治理**
   - 全站 img 补 width/height（或 aspect-ratio 占位说明）：CLS 从有到无的 Lighthouse 对比
   - 字体加载的占位策略说明（FOIT/FOUT 概念记录，落地留 CSS 任务）
2. **资源加载提示**
   - 首页 preload 关键图片（首屏大图）；详情页 prefetch 下一页；外部字体域 dns-prefetch（若有）
   - Network 面板验证优先级变化
3. **DOM 体检**
   - 统计各页 DOM 节点数/最大深度（DevTools 或脚本一次性统计）；精简冗余嵌套（与 04 语义化协同）
4. **量化对比（optimization-lab.md）**
   - Lighthouse（Performance 项）优化前后对比：CLS/LCP 变化记录
   - 每项优化的收益归因（哪项改动带来哪项指标变化）

## 输入
- 全站页面与图片资产
- Lighthouse（DevTools 内置）

## 输出
- 优化后页面、前后对比报告

## 约束
1. 只动 HTML（零 CSS/JS 改动）——验证 HTML 层优化的独立价值
2. preload 数量克制（≤2 个关键资源，说明为何 preload 不是越多越好）
3. 优化前后各跑 3 次 Lighthouse 取中位（弱网模拟节流固定）

## 性能要求
- CLS ≤0.02；Lighthouse Performance 提升 ≥5 分（或记录瓶颈在他处的分析）

## 异常情况
- preload 未命中（资源被重复加载）的检查与修正
- Lighthouse 分数受网络模拟影响的口径说明
- 深层 DOM 的来源分析（是结构问题还是内容本身复杂）

## 验收标准
1. 全站图片零布局偏移（CLS 达标）
2. 加载提示生效（Network 优先级证据）
3. DOM 统计与精简记录完整
4. Lighthouse 前后对比数据齐全
5. 收益归因分析合理

## 测试要求
1. 前后 Lighthouse 报告（各 3 次中位）
2. Network 优先级截图
3. DOM 统计表

## 交付要求
1. 优化后全站页面
2. `optimization-lab.md`
3. Lighthouse 报告存档

## 提示
- width/height 是零成本的 CLS 疫苗：浏览器提前知道图片占多大，文字就不会跳
- preload 是"插队"不是"加速器"：把真正首屏关键资源提上来，滥用的结果是人人都想插队
- DOM 深度影响的是样式计算与维护性：与其极限压缩，不如语义化重构（和 04 任务是同路人）
- 优化先测量：Lighthouse 前基线没有，优化就是凭感觉
