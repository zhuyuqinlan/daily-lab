# Grid

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Grid 是二维布局的正解：同时定义行与列，元素可跨行跨列摆放。repeat/minmax/auto-fill 的组合能写出"不写媒体查询的响应式"。本任务用 Grid 实现菜谱站的页面级布局。

## 目标
完成本任务后，你将能够：
- 定义显式与隐式网格（grid-template/-auto）
- 用 repeat+minmax+auto-fit 实现自适应列
- 让项目跨行跨列（span）与区域命名
- 用 Grid 重构菜谱站页面级布局

## 功能需求
1. **网格基础实验（grid-basic.html）**
   - 三列网格 + gap；显式行高与隐式行（auto-rows）的对比
   - fr 单位的分配实验（1fr 2fr 1fr 与 25% 50% 25% 的差异——剩余空间分配）
2. **自适应卡片墙（auto-grid.html）**
   - `repeat(auto-fit, minmax(240px, 1fr))`：拖动窗口宽度列数自动增减——零媒体查询响应式
   - auto-fit 与 auto-fill 的差异实验（空轨道是否保留）
3. **跨行跨列与区域（grid-areas.html）**
   - 菜谱详情页：大图跨两列（span）、侧栏跨两行；grid-template-areas 命名布局（header/main/aside/footer）
4. **菜谱站重构**
   - 整页布局（header+main+aside+footer）用 grid-areas；菜谱列表用 auto-grid
5. **对比记录（css-lab.md）**
   - Grid vs Flex 的选型判断（本站哪些地方二维用 Grid、哪些一维留 Flex）

## 输入
- 菜谱站页面

## 输出
- 实验页面、重构页面、记录

## 约束
1. 页面级/二维场景用 grid；卡片内部的一维排列保持 flex（混用有理由）
2. grid-template-areas 必须可视化对齐书写（ASCII 图式排版）
3. 零媒体查询实现响应式（auto-fit 承担）

## 性能要求
- 无特殊性能要求

## 异常情况
- 隐式行高缺失导致的挤压问题
- auto-fit 在项目不足时的拉伸问题（与 auto-fill 对比得出）
- 命名区域漏写导致的布局塌陷报错信息解读

## 验收标准
1. fr 分配实验结论正确
2. auto-grid 零媒体查询响应式生效（拖宽演示）
3. 跨行跨列与 areas 布局正确
4. 整页 Grid 重构完成
5. 选型对比记录清晰

## 测试要求
1. 拖宽演示截图（三档宽度）
2. auto-fit/fill 差异记录
3. areas 布局对照图

## 交付要求
1. `grid-basic.html`、`auto-grid.html`、`grid-areas.html`、重构页面
2. `css-lab.md`
3. 截图记录

## 提示
- Grid 的心智模型是"先画格子再放东西"：template 定义轨道，项目认领格子
- `repeat(auto-fit, minmax(240px, 1fr))` 一行胜过十行媒体查询——背下来，受益终身
- fr 不是百分比：它是"分剩余蛋糕"的比例，配合 minmax 才是完整威力
- flex 管"一串"，grid 管"一片"：导航条用 flex，整页骨架用 grid，两者是搭档不是对手
