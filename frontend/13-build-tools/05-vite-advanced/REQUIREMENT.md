# Vite 进阶

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Vite 进阶三主题：插件（Rollup 兼容生态）、HMR 原理与自定义、构建调优（分包/预加载/兼容）。理解这些才能把 Vite 用成"平台"而非"脚手架"。

## 目标
完成本任务后，你将能够：
- 编写自定义 Vite 插件（钩子/虚拟模块）
- 理解 HMR 的原理并处理 HMR 边界
- 配置生产构建调优（manualChunks/兼容）
- 搭配环境模式（dev/test/prod 差异）

## 功能需求
1. **插件编写（plugins/）**
   - 简单插件：transform 钩子改代码（如自动注入版本号）；虚拟模块插件（virtual:config 导出构建信息）
   - 与 Rollup 钩子的兼容关系（enforce 顺序实验）
2. **HMR 原理与边界（hmr-lab.md）**
   - HMR 流程观察（WS 通道复用 07-04 知识）；accept/dispose 的手动处理
   - HMR 边界失效（模块无 self-accept 上溯）导致整页刷新的场景与修复
3. **构建调优**
   - manualChunks 分包策略（vendor/UI/业务）；构建产物分析（rollup-plugin-visualizer）
   - 兼容构建（@vitejs/plugin-legacy 的作用与产物——polyfill 的代价记录）
4. **环境模式**
   - mode（development/production/staging）+ .env.[mode] 的组合；条件插值
5. **实验总结（vite-advanced-lab.md）**

## 输入
- 04 的 Vite 工程

## 输出
- 自定义插件、HMR 实验、调优配置

## 约束
1. 自写插件至少两个（transform+虚拟模块），钩子时机有打印证据
2. HMR 边界实验"先破坏后修复"（全刷新 vs 局部热更的对照）
3. manualChunks 分包有产物对比数据

## 性能要求
- 分包后首屏 chunk 减小且长缓存生效（hash 稳定性）
- HMR 局部热更（非整页 reload）证据

## 异常情况
- manualChunks 拆分的循环依赖初始化问题
- legacy 插件的双产物构建耗时
- 虚拟模块的 id 冲突与 resolve 规则

## 验收标准
1. 两个插件可用且钩子证据齐全
2. HMR 边界破坏与修复对照完整
3. 分包/兼容调优有数据
4. 环境模式三档生效
5. 总结文档完整

## 测试要求
1. 插件钩子打印记录
2. HMR 对照录屏/日志
3. 产物分析图

## 交付要求
1. plugins/ + vite.config 进阶版
2. `hmr-lab.md`、`vite-advanced-lab.md`
3. 产物存档

## 提示
- Vite 插件的血统是 Rollup 插件：transform/resolveId/load 三钩子走天下——学一套用两边（Vite dev + Rollup build）
- HMR 边界的判断："这个模块改了，谁能接住变化"——没人接住就一路向上冒泡到整页刷新
- virtual module 是构建期"无中生有"的模块：构建信息/代码生成都在这里注入——插件威力的天花板
- manualChunks 的两难：拆太细请求碎、不拆缓存失效——按"变更频率"分（稳定 vendor/常变业务）是黄金策略
