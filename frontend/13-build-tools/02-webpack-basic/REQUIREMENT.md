# Webpack 基础

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Webpack 的心智模型："一切皆模块，loader 转换、plugin 扩展"。从零手写 webpack.config.js（不用脚手架）是理解它的唯一路径：entry/loader/plugin/output 四件套。

## 目标
完成本任务后，你将能够：
- 从零配置 Webpack 打包菜谱站（JS/CSS/图片）
- 理解 loader 的转换管道与常用 loader 配置
- 理解 plugin 的钩子扩展与常用插件
- 使用开发服务器与 sourcemap

## 功能需求
1. **四件套配置（webpack.config.js）**
   - entry/output（hash 文件名）；css（css-loader+style/mini-css-extract）；图片（asset modules）；ts（ts-loader 或 babel——写明选择）
   - HTML 生成（html-webpack-plugin）；clean（output.clean）
2. **loader 管道实验（build-lab.md）**
   - loader 顺序实验（use 数组的执行顺序：从右到左/下到上）；单个 loader 的输入输出观察（自定义极简 loader 打印）
3. **plugin 实验**
   - DefinePlugin 注入环境变量；HtmlWebpackPlugin 的选项；自定义极简 plugin（compiler hooks 打印——理解 tapable 一瞥）
4. **devtool 与 devServer**
   - sourcemap 等级对比（eval/cheap/source-map 的产物与速度）；devServer 的 HMR 体验
5. **产物分析**
   - 构建产物清单与体积初览（为 09 优化打底）

## 输入
- 菜谱站（多类型资源版本：css/图片/ts）

## 输出
- webpack 工程、实验记录

## 约束
1. 手写配置零脚手架（create-react-app 禁用）
2. loader 顺序结论以实验为准（打印证据）
3. 每个配置项注释"为什么"

## 性能要求
- 构建 ≤30 秒（初版基线记录）

## 异常情况
- asset module 与 file-loader 的时代差异
- CSS 提取插件与 style-loader 的开发/生产取舍
- sourcemap 等级与构建速度的权衡实测

## 验收标准
1. 完整构建成功（js/css/图片/html 全链）
2. loader 顺序实验有打印证据
3. plugin 钩子实验完成
4. devtool 对比数据齐全
5. 产物清单与初版基线

## 测试要求
1. 构建产物清单
2. loader 打印记录
3. sourcemap 对比表

## 交付要求
1. webpack.config.js + package.json
2. `build-lab.md`
3. 极简 loader/plugin 代码

## 提示
- Webpack 的心智图："entry 进、依赖图展开、loader 转换每个模块、plugin 在各钩子插手、output 吐出"——四件套是这张图的操作面板
- loader 从右到左（从下到上）的管道顺序：sass→css→style 的串联——顺序错了就编译报错，实验一次记终身
- plugin 与 loader 的分界：loader 管"单个文件怎么转换"，plugin 管"整个构建过程插手"——一个是转换器一个是钩子订阅者
- sourcemap 是速度与调试的旋钮：开发用 eval 系（快）、生产用 source-map（全）——没有万能等级
