# 预处理器

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

CSS 预处理器（Sass/Less）补足原生 CSS 缺失的编程能力：变量、嵌套、混合、函数、模块化。虽然原生 CSS 已有变量与嵌套，理解预处理器仍是读懂大量存量代码的必修课。

## 目标
完成本任务后，你将能够：
- 搭建 Sass 编译工作流（dart-sass CLI）
- 使用变量/嵌套/混合/继承/函数组织样式
- 理解编译产物与源码的对应（sourcemap）
- 辨析 Sass 能力与原生 CSS 新能力的边界

## 功能需求
1. **工作流搭建**
   - dart-sass 安装与 CLI 编译（--watch + sourcemap）；编译产物接入菜谱站
2. **Sass 重构菜谱站样式（scss/）**
   - 变量：颜色板/间距刻度/断点集中管理；嵌套：选择器组织（嵌套深度 ≤3 层纪律）
   - mixin：常用卡片样式/居中；@use 模块拆分（_variables/_mixins/_components）
3. **进阶特性实验（sass-lab.md）**
   - @extend 与 mixin 的取舍实验（产物对比：选择器组合 vs 重复代码）
   - 内置函数：darken/lighten（或 color.adjust）、math.div、map-get
   - 父选择器 &：hover/BEM 连接的写法
4. **原生对照（native-vs-sass.md）**
   - CSS 原生变量 vs Sass 变量的本质差异（运行时 vs 编译时）实验
   - 原生嵌套与 Sass 嵌套的现状对比
   - 结论：2026 年还需要预处理器吗（论证）

## 输入
- 菜谱站样式（响应式版）
- dart-sass

## 输出
- scss 源与编译产物、实验记录

## 约束
1. 嵌套深度 ≤3 层（防"选择器面条"纪律）
2. 模块化拆分：单文件 ≤150 行；@use 不用 @import（弃用特性）
3. sourcemap 开启并验证（DevTools 显示 scss 源）

## 性能要求
- 编译产物与手写 CSS 体积差异记录（压缩后对比）

## 异常情况
- 嵌套过深导致的选择器优先级失控案例
- @extend 跨文件的意外组合产物
- sourcemap 缺失时 DevTools 显示编译后行号的困惑

## 验收标准
1. 工作流可运行（watch+sourcemap）
2. 变量/嵌套/mixin/@use 全部落地菜谱站
3. extend vs mixin 实验有产物对比结论
4. 原生对照实验完成并有论证
5. 编码纪律执行（嵌套深度/文件行数）

## 测试要求
1. 编译运行记录
2. sourcemap 验证截图
3. 产物体积对比

## 交付要求
1. scss/ 源目录与编译 css/
2. `sass-lab.md`、`native-vs-sass.md`
3. package.json（编译脚本）

## 提示
- Sass 的核心价值是"组织"：变量让主题一处改、mixin 让复用一处写——编译只是手段
- 嵌套是双刃剑：写起来爽，产物选择器又长又重——三层以内是纪律底线
- @extend 谨慎用：它把选择器"焊"在一起，跨文件组合常出意外产物——默认 mixin
- 原生 CSS 每年都在偷师 Sass：变量/嵌套已入正宫——新项目先想"真的需要预处理器吗"
