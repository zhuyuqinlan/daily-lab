# 版本控制

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

版本控制不只是 git：还有"软件版本号"（语义化版本）与"变更日志"（changelog）。本任务建立菜谱站的版本体系：semver 纪律、changelog 自动化、发布标记。

## 目标
完成本任务后，你将能够：
- 应用语义化版本（semver）的判定规则
- 用 conventional commits 自动生成 changelog
- 管理发布流程（tag/changelog/版本一致性）
- 处理破坏性变更的沟通

## 功能需求
1. **semver 实践（versioning.md）**
   - 判定练习：10 组变更判 major/minor/patch（含边界：修 bug 但改行为/弃用预告）
   - 0.x 阶段的特殊纪律（ breaking 频繁的声明）
2. **changelog 自动化**
   - 工具链（conventional-changelog 或 release-please 思想）：提交→changelog 生成——从 02 的提交规范受益
   - 人工润色的边界（用户视角的描述 vs 提交原文）
3. **发布流程（release-process.md）**
   - 发布清单：版本号更新→changelog→tag→产物构建→发布说明——脚本化（npm version 联动）
   - 预发布版（-beta.1）与修复版（hotfix）流程
4. **破坏性变更管理**
   - 弃用流程：Deprecation 警告→迁移指南→下个大版本移除——演练一次（收藏 schema 变更为例）

## 输入
- 菜谱站与 02/03 的提交规范

## 输出
- 版本体系、changelog、发布流程

## 约束
1. 判定练习含错题分析（边界案例的共识）
2. changelog 面向"使用者"而非"开发者"（描述行为变化而非代码变化）
3. 发布清单逐步可执行（脚本或 checklist）

## 性能要求
- 无特殊性能要求

## 异常情况
- 破坏性变更漏标 major 的事故分析
- changelog 的"提交噪音"（chore 刷屏）过滤
- tag 与 npm 版本不同步的预防

## 验收标准
1. 判定练习完成含错题分析
2. changelog 自动生成+人工润色流程跑通
3. 发布清单完整执行一次
4. 预发布与 hotfix 流程演练
5. 弃用管理全流程演练

## 测试要求
1. 判定练习答案与错题
2. changelog 产物
3. 发布 tag/产物核对

## 交付要求
1. `versioning.md`、`release-process.md`
2. CHANGELOG.md
3. 发布脚本

## 提示
- semver 的本质是"给依赖者的承诺"：major=要改代码、minor=白拿新功能、patch=白拿修复——承诺破坏就是事故
- changelog 的读者是"使用者"："支持暗色模式"比"重构 ThemeProvider 组件"有用一百倍——写人话
- 弃用要给"三件套"：运行时警告、迁移指南、时间表——让依赖者有余裕，生态才健康
- 0.x 阶段的纪律：允许 breaking 但每次都要在 changelog 大字声明——别让使用者裸泳
