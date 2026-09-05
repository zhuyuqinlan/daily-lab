# Webpack 进阶

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

Webpack 进阶三板斧：代码分割（splitChunks/动态导入）、Tree Shaking（ESM 静态分析）、缓存（contenthash/runtimeChunk）。它们决定产物的加载性能与迭代体验。

## 目标
完成本任务后，你将能够：
- 配置代码分割（入口/动态导入/splitChunks）
- 验证 Tree Shaking 的条件与失效场景
- 设计长效缓存策略（contenthash/runtime 分离）
- 分析产物并迭代优化

## 功能需求
1. **代码分割实验（build-lab.md）**
   - 动态 import 的 chunk 生成（复用 03-08 接入）；splitChunks 的 chunks/vendor 拆分实验（node_modules 单独 chunk）
   - 共享模块的提取验证（两入口共用的模块）
2. **Tree Shaking 实验**
   - ESM 命名导出的未用代码消除验证（usedExports/产物对比）；失效场景集：CJS/副作用（sideEffects 配置）/动态访问——逐一复现
   - package.json sideEffects 字段的正确标注实验
3. **缓存策略实验**
   - contenthash 的稳定性实验（改业务代码 vendor hash 不变）；runtimeChunk 抽离的作用（业务变更不影响 vendor 引用）
4. **产物分析与迭代**
   - webpack-bundle-analyzer 的体积画像；Top3 大头与优化动作（externals/按需引入）
5. **优化清单（webpack-optimization.md）**
   - 汇总：分割/摇树/缓存/分析四维的配置与结论

## 输入
- 02 的工程 + 引入大依赖（如 lodash 全量 vs 按需）

## 输出
- 进阶配置、实验记录

## 约束
1. Tree Shaking 全部实验以产物证据为准（未用函数是否在产物内）
2. 每个优化项前后体积/缓存对比数据齐全
3. sideEffects 标注正确（副作用的库误标实验）

## 性能要求
- 首屏 chunk 体积下降 ≥30%（对比数据）
- 长效缓存生效：业务改动的变更文件数最小化

## 异常情况
- ESM 与 CJS 混用导致摇树失效的复现
- runtimeChunk 缺失时的"全量失效"缓存行为
- 动态 import 与 splitChunks 的 chunk 命名规则

## 验收标准
1. 三类分割实验证据齐全
2. Tree Shaking 三失效场景复现
3. 长效缓存策略验证（hash 稳定性）
4. 分析器画像与 Top3 优化落地
5. 优化清单文档完整

## 测试要求
1. 产物对比（体积/hash）
2. 摇树失效复现记录
3. 分析器截图

## 交付要求
1. webpack.config 进阶版
2. `build-lab.md`、`webpack-optimization.md`
3. 产物存档

## 提示
- Tree Shaking 的三个前提：ESM（静态结构）、usedExports 开、无副作用干扰——CJS 的动态性是摇树的天敌
- contenthash 的精髓是"变更最小化"：runtime 抽离后，改业务代码只有业务 chunk 变——vendor 的 hash 纹丝不动
- 分割不是越细越好：chunk 太碎请求数暴涨——splitChunks 的 maxSize/minSize 是平衡阀
- bundle-analyzer 的画像会告诉你真相：优化前猜"逻辑代码大"，结果 80% 是依赖——数据比直觉诚实
