# 渲染引擎

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

浏览器把 HTML/CSS 变成像素的流水线：解析→DOM/CSSOM→样式→布局→绘制→合成。理解这条流水线，才知道为什么"改 width 比改 transform 慢"、为什么动画要上合成层。

## 目标
完成本任务后，你将能够：
- 说出渲染流水线各阶段及其输入输出
- 区分重排（reflow）与重绘（repaint）及触发条件
- 用 Performance 面板观察渲染过程
- 应用减少重排的编码策略

## 功能需求
1. **流水线笔记（render-notes.md）**
   - 流水线图解（自绘）：各阶段职责与阻塞关系（CSS 阻塞渲染/JS 阻塞解析）
   - 重排 vs 重绘 vs 合成的触发属性清单
2. **实验验证（labs/render-lab.html + Performance）**
   - 实验 1：改 width 触发 Layout（Performance 面板紫色块）
   - 实验 2：改 transform 只走 Composite（绿色块）
   - 实验 3：批量修改 DOM 的重排风暴 vs requestAnimationFrame/readWrite 分离的对比
3. **强制同步布局（layout thrashing）**
   - 循环中"读布局再写样式"的抖动复现与修复（读写分离或 FastDOM 思想）
4. **合成层初探**
   - will-change/transform 提升合成层的验证（Layers 面板），滥用风险记录

## 输入
- 菜谱站页面（性能实验载体）

## 输出
- 笔记、实验页面与证据

## 约束
1. 全部结论以 Performance 面板证据为准（截图/火焰图说明）
2. 实验页面独立（不污染主站）
3. 每个实验三段式：假设→操作→证据

## 性能要求
- 修复后 layout thrashing 场景帧时间显著下降（前后数据）

## 异常情况
- Performance 面板信息过载的过滤技巧（筛选 Main/帧）
- 强制同步布局在 rAF 中的隐蔽触发
- 合成层爆炸（多层 will-change）的内存代价

## 验收标准
1. 流水线笔记图解准确
2. 三个核心实验证据齐全（Layout/Paint/Composite 区分可辨）
3. 抖动复现与修复数据完整
4. 合成层双面性记录
5. 触发属性清单可查

## 测试要求
1. 三实验截图
2. 抖动前后帧时间对比
3. Layers 面板记录

## 交付要求
1. `render-notes.md`、labs/
2. Performance 证据存档
3. 修复代码 diff

## 提示
- 渲染流水线的记忆锚：解析→样式→布局→绘制→合成——改"几何"走全程，改"外观"跳过布局，动 transform 只走合成
- 强制同步布局（读写交错）是长列表卡片的头号杀手：循环里 read-write-read-write 逼浏览器每轮都重排
- 合成层是把双刃剑：提升动画性能的利器，滥用则内存暴涨——用 Layers 面板看清谁上了层
- 一切结论以面板证据为准：背原理不如亲眼看见紫色 Layout 块消失
