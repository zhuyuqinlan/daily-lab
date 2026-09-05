# 动画

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

动画让界面"活"起来：transition 处理状态过渡，animation 处理编排动画，transform 实现高性能形变。性能铁律：只动 transform 与 opacity，其余属性动画都是性能陷阱。

## 目标
完成本任务后，你将能够：
- 熟练使用 transition（属性/时长/缓动/延迟）
- 使用 @keyframes 与 animation 编排动画
- 用 transform 实现高性能动效（位移/缩放/旋转）
- 理解性能边界（重排/重绘/合成）

## 功能需求
1. **transition 实践**
   - 菜谱卡片 hover：位移+阴影过渡（transform+box-shadow 的性能对比实验）
   - 缓动函数对比：ease/linear/cubic-bezier 自定义的观感差异记录
2. **keyframes 实践**
   - 页面载入淡入上浮动画（animation+delay 的序列编排）；loading 旋转动画
   - animation-fill-mode 与无限循环（infinite）的使用
3. **transform 深入**
   - translate/scale/rotate 组合；transform-origin 的作用实验（角标旋转原点）
4. **性能实验（animation-lab.md）**
   - top/left 动画 vs transform 动画的性能对比（Performance 面板帧率/重排证据）
   - will-change 的正确与滥用讨论
   - prefers-reduced-motion 无障碍适配实现
5. **综合：菜谱卡片入场动效**
   - 列表交错入场（delay 递增）+ hover 上浮——组合拳

## 输入
- 菜谱站（响应式版）

## 输出
- 动效版页面、性能实验记录

## 约束
1. 动画属性白名单：transform/opacity（box-shadow 过渡仅作对比实验用）
2. 每个动画时长符合体验规范（150~300ms 交互反馈；记录依据）
3. prefers-reduced-motion 必须实现（无障碍纪律）

## 性能要求
- transform 动画期间无重排（Performance 面板验证）
- 动画帧率 ≥55fps（中端设备模拟）

## 异常情况
- box-shadow 过渡的性能开销实测记录
- display:none→block 无法 transition 的原因与替代（visibility/opacity 方案）
- 动画触发重排导致掉帧的现场分析

## 验收标准
1. transition/keyframes 应用正确
2. transform 性能对比有 Performance 证据
3. 交错入场与 hover 动效观感良好
4. reduced-motion 适配生效
5. 时长规范执行

## 测试要求
1. Performance 面板对比截图
2. 动效录屏或分帧截图
3. reduced-motion 验证记录

## 交付要求
1. 动效版页面与样式
2. `animation-lab.md`
3. 性能对比证据

## 提示
- 性能口诀背下来："动 transform 与 opacity，别动几何属性"——top/left 动画每帧都在重排
- transition 管"从 A 到 B"，keyframes 管"一段编排"——按需选择，别都往 keyframes 塞
- 150~300ms 是交互反馈的黄金时长：更慢显得迟钝，更快像闪现
- prefers-reduced-motion 是对前庭敏感用户的尊重：三行媒体查询，巨大的善意
