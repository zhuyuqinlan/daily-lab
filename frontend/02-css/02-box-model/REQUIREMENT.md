# 盒模型

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

页面上每个元素都是一个盒子：content+padding+border+margin。盒模型的计算方式（box-sizing）决定布局是否如你所想——"width: 100% 怎么超宽了"是每个前端的必经之路。

## 目标
完成本任务后，你将能够：
- 画出并解释盒模型四层结构
- 区分 content-box 与 border-box 并做出正确选择
- 处理 margin 折叠、负 margin 等经典问题
- 用 DevTools 盒模型图诊断布局问题

## 功能需求
1. **盒模型可视化实验（boxmodel.html）**
   - 用不同背景色分别展示 content/padding/border 区（嵌套 div 或 outline 辅助），截图标注四层
2. **box-sizing 实验**
   - 两列各 width:50% + padding 的场景：content-box 下溢出换行、border-box 下正确的对比演示
   - 全局 `* { box-sizing: border-box }` 的应用与理由记录
3. **margin 折叠实验（css-lab.md）**
   - 相邻兄弟 margin 上下折叠、父子 margin 折叠（无 border/padding 隔断时）的复现
   - 折叠的"破坏方法"（加 border/padding/BFC）各验证一次
4. **菜谱卡片间距实践**
   - 给菜谱列表加卡片样式：内边距/外边距/边框，间距一致性核对（8px 网格说明）
5. **DevTools 诊断**
   - Computed 面板盒模型图：实测某元素各层尺寸并手算核对

## 输入
- 01/02 阶段页面

## 输出
- 实验页面、样式更新、实验记录

## 约束
1. 尚不使用布局技术（float/position/flex/grid 留后续）——本任务只有盒模型
2. 全局 border-box 策略落地并写明理由
3. 间距使用 4/8px 的倍数（记入规范）

## 性能要求
- 无特殊性能要求

## 异常情况
- margin 折叠导致的"间距设置无效"复现与解释
- 百分比 padding 参照宽度的反直觉行为记录
- outline 与 border 的显示差异（为何调试用 outline）

## 验收标准
1. 四层结构的可视化与手算核对一致
2. box-sizing 对比实验结论正确
3. 折叠复现与三种破坏方法验证齐全
4. 卡片间距一致（8px 网格）
5. DevTools 手算核对通过

## 测试要求
1. 盒模型图标注截图
2. 折叠实验记录
3. 间距核对清单

## 交付要求
1. `boxmodel.html`、styles/base.css 更新
2. `css-lab.md`
3. DevTools 截图

## 提示
- box-sizing: border-box 是现代 CSS 的默认共识：width 说的是盒子总宽，所见即所得
- margin 折叠只发生在垂直方向、且中间没有"阻隔"（border/padding/BFC）——知道这个就解释了 90% 的"margin 没生效"
- DevTools 的盒模型图是最诚实的老师：你算的和它显示的不一致时，错的一定是你
- 间距用 4/8 的倍数：视觉节奏的秘密就是数字的一致性
