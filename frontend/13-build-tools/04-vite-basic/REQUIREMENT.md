# Vite 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Vite 改变了开发体验的范式：开发时"原生 ESM 按需编译"（不打包）、生产时"Rollup 打包"。冷启动毫秒级、HMR 毫秒级。本任务搭建 Vite 版菜谱站并理解其双模式架构。

## 目标
完成本任务后，你将能够：
- 理解 Vite 的双模式架构（dev 原生 ESM/build Rollup）
- 创建并配置 Vite + Vue/React + TS 项目
- 使用静态资源处理与环境变量
- 理解依赖预构建（esbuild prebundle）的原因

## 功能需求
1. **双模式架构笔记（vite-notes.md）**
   - dev：按需编译的请求流（Network 里无数 ts/css 请求——原生 ESM）；build：Rollup 打包
   - 为什么 dev 不打包（esbuild 预构建依赖解决 CJS 与请求爆炸）
2. **项目搭建与配置（vite.config.ts）**
   - 菜谱站迁移到 Vite（复用 10/11 的框架版本或原生 TS 版——声明选择）；base/alias/server（proxy 预告）
3. **静态资源与环境变量**
   - import 资源的 URL/内联策略（assetsInlineLimit）；.env 文件与 import.meta.env（VITE_ 前缀机制）
4. **预构建实验**
   - 依赖预构建的触发与产物（node_modules/.vite）；新增依赖后的重新预构建记录；exclude 的场景
5. **对比实验**
   - Webpack dev 冷启动 vs Vite 冷启动（同项目计时——10 倍级差距的体感）

## 输入
- 菜谱站（任一框架版）

## 输出
- Vite 工程、实验记录

## 约束
1. 双模式的产物分别验证（dev 的原生 ESM 请求流截图/build 的打包产物）
2. 环境变量 VITE_ 前缀的安全原因记录（防意外泄漏）
3. 冷启动对比控制变量（同机器同项目）

## 性能要求
- dev 冷启动 ≤2 秒（基线记录）；HMR ≤100ms

## 异常情况
- 动态导入变量表达式在 Vite 的限制（glob 语法替代）
- 预构建失效（依赖内部 CJS/ESM 混合）的报错处理
- import.meta.env 在生产被静态替换的机制

## 验收标准
1. 双模式笔记图解准确
2. 项目迁移完成（dev/build 双通）
3. 资源与环境变量用法正确
4. 预构建实验记录完整
5. 冷启动对比数据（体感量化）

## 测试要求
1. dev 请求流截图
2. build 产物清单
3. 冷启动计时

## 交付要求
1. vite.config.ts + 项目
2. `vite-notes.md`
3. 实验记录

## 提示
- Vite dev 的魔法："浏览器自己发模块请求，Vite 只做按需转换"——你看到的几百个请求就是原生 ESM 在工作
- 预构建（esbuild）解决两个问题：CJS 依赖转 ESM + 零散模块合并成一个请求——不预构建就请求爆炸
- VITE_ 前缀是安全设计：只有显式标记的变量进前端包——数据库密码想泄漏都难
- 冷启动 10 倍差距的根源："Webpack 启动=全量构建，Vite 启动=起个服务器"——项目越大差距越夸张
