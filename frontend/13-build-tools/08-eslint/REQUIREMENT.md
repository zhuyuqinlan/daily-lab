# ESLint

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

ESLint 是代码的"静态体检"：规则集（推荐/框架/样式）、自动修复、与 Prettier 的分工（lint 管错误、prettier 管格式）。本任务为菜谱站建立 lint 体系并理解关键规则的"为什么"。

## 目标
完成本任务后，你将能够：
- 配置 ESLint（flat config）+ 框架插件 + Prettier
- 理解关键规则的动机（react-hooks/exhaustive-deps 等）
- 使用自动修复与 CI 集成
- 编写自定义规则一例

## 功能需求
1. **配置搭建（eslint.config.js，flat config）**
   - 推荐规则集 + TS 解析 + 框架插件（vue 或 react-hooks）+ prettier 关闭格式冲突规则
   - 分层配置（tests 目录放宽——测试文件的例外）
2. **关键规则研究（eslint-lab.md）**
   - 逐规则实验：react-hooks/exhaustive-deps（依赖缺失的捕获）、no-unused-vars、eqeqeq、no-console——每条"违规代码→报错→修复"
3. **自动修复**
   - --fix 的批量修复与人工复核边界（哪些能自动修哪些不能——清单）
4. **自定义规则（rules/）**
   - 示例：禁用特定 import（如禁直接 import 深层路径）/要求错误处理命名——rule 编写+测试（RuleTester）
5. **CI 集成**
   - lint 脚本+CI 步骤（复用 14-04 思想）；prettier 分工文档（lint 错误/prettier 格式——防止互相打架的配置）

## 输入
- 菜谱站 TS 项目

## 输出
- lint 配置、自定义规则、实验记录

## 约束
1. 关键规则实验每条"违规→报错→修复"三段证据
2. 自定义规则用 RuleTester 测试（正反例）
3. lint 与 prettier 分工明确（配置互斥处理）

## 性能要求
- lint 全站 ≤10 秒（缓存 --cache 记录）

## 异常情况
- flat config 与旧 .eslintrc 的兼容/迁移记录
- exhaustive-deps 的"误报感"与正确处理（补依赖 vs 拆 Hook 而非禁规则）
- prettier 与 eslint 格式规则打架的双开问题

## 验收标准
1. flat config 全家桶可用（lint/fix 跑通）
2. 关键规则研究五条三段证据齐全
3. 自动修复清单与边界记录
4. 自定义规则通过 RuleTester
5. CI 集成与分工文档完成

## 测试要求
1. 规则实验记录
2. RuleTester 输出
3. CI 步骤验证

## 交付要求
1. eslint.config.js + rules/
2. `eslint-lab.md`
3. CI 配置

## 提示
- ESLint 的正确姿势："规则是带理由的"——每条启用的规则你应该能说出它防什么事故，否则就是规则收集癖
- exhaustive-deps 是 React 最值钱的规则：它把"闭包旧值"这类幽灵 bug 变成编译期警告——别图清净关掉它
- lint 与 prettier 的分工："对错归 ESLint，好看归 Prettier"——格式规则双开会打架，互斥配置是必修
- 自定义规则是团队规范的技术化："禁止从深层路径 import"这类约定，靠人记必漏，靠规则必中
