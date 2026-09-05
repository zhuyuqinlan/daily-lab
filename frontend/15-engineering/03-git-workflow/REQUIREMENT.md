# Git 工作流

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Git 工作流决定团队协作的形态：GitHub Flow（分支+PR）是前端主流。本任务实践完整流程：分支规范、PR 模板、review 约定、合并策略——用菜谱站真实走几轮。

## 目标
完成本任务后，你将能够：
- 实践 GitHub Flow 全流程（issue→branch→PR→review→merge）
- 制定分支与提交规范
- 处理冲突与回滚场景
- 对比各工作流的适用边界

## 功能需求
1. **流程实践（git-flow-lab.md）**
   - 三轮完整走查：issue 开题→分支（feature/xxx）→开发（小步提交）→PR（模板+自检）→自我 review 或模拟 review→squash merge
2. **规范制定（git-conventions.md）**
   - 分支命名（type/描述）、提交（复用 02）、PR 描述模板（变更点/自检清单/截图）
3. **冲突与回滚演练**
   - 冲突制造与解决（两分支改同文件）；revert vs reset 的选择（共享分支的回滚纪律）；cherry-pick 一例
4. **工作流对比（workflow-compare.md）**
   - GitHub Flow/Git Flow/trunk-based：适用团队与发布节奏的对比表

## 输入
- 菜谱站工程与 CI（复用 13-10）

## 输出
- 走查记录、规范文档

## 约束
1. 三轮走查真实提交历史（可查验）
2. PR 模板含自检清单（lint/test/截图）
3. 回滚演练在独立分支（共享分支纪律）

## 性能要求
- 无特殊性能要求

## 异常情况
- squash merge 与提交规范的关系（squash 后的 message）
- 冲突解决的"丢代码"风险（认真看 diff 而非选边）
- revert 一个 merge commit 的 -m 参数困惑

## 验收标准
1. 三轮流程完整（历史可查）
2. 规范三件套（分支/提交/PR 模板）落地
3. 冲突/回滚/摘取三场景演练完成
4. 工作流对比表结论清晰
5. CI 与 PR 联动生效

## 测试要求
1. 提交历史核验
2. 冲突解决记录
3. PR 模板使用证明

## 交付要求
1. `git-flow-lab.md`、`git-conventions.md`、`workflow-compare.md`
2. PR 模板文件
3. 演练分支存档

## 提示
- GitHub Flow 的精髓："main 随时可发布，一切变更走 PR"——分支短命、PR 小巧是它的生命线
- 小步提交是对 review 者的尊重：一个 PR 干一件事，400 行以内——超过就该拆
- 共享分支回滚用 revert 不用 reset：reset 改写历史会让同事的拉取变成灾难——revert 是"往前走一步抵消"
- 冲突解决要"读懂两边"：Git 的选边按钮是给机器看的，人应该手动融合语义
