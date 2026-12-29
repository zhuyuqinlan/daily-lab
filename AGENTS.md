# AGENTS.md

个人技术学习仓库，非生产项目。无统一构建系统（无 pom.xml / package.json / build.gradle），每个学习任务独立、自包含。

## 仓库结构

三条学习路线，各自独立，不共享代码或依赖：

- `backend/` — 主线，Java 后端面试方向，重点投入
- `ai-agent/` — 可选兴趣方向，跳槽前不投入（README 已标注全部"跳过"）
- `frontend/` — 辅助方向，跳槽前仅学 `01-html`、`02-css`、`03-javascript`、`10-vue` 四章

每条路线为 `NN-chapter/NN-task/` 两级编号目录。各路线 README 标注了章节优先级（P0/P1/P2）和跳过项（删除线），改动前先看 README。

## 任务约定

每个任务目录结构：

- `REQUIREMENT.md` — 任务规格：学习目标 + 验收标准。这是实现需求，不是待修改的代码
- 实现文件 — 满足验收标准后产出；未完成的任务只有 `REQUIREMENT.md`
- `.gitignore` — 按任务目录单独放置（如 Java 任务忽略 `*.class`）

工作流：读 `REQUIREMENT.md` → 按学习目标和验收标准实现 → 确保验收标准全部满足。

## Java 任务约定

backend 的基础章节任务为单文件、默认包、无第三方依赖：

- 文件名 `XxxDemo.java`，类名与文件名一致，`public class` 在默认包
- 运行：`javac XxxDemo.java && java XxxDemo`
- 文件头用 Javadoc 注明：任务编号、知识点列表、运行方式
- `main` 方法分节演示知识点，末尾 `runTests()` 用 `check(name, ok)` 自检并汇总通过数
- 每个任务目录放 `.gitignore` 忽略 `*.class`，勿提交编译产物

## 通用规范

- 注释、文档、提交信息使用中文
- 最小修改原则，不重构无关任务
- 优先复用同章节已实现任务的风格与结构
