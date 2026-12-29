# AGENTS.md

个人技术学习知识库网站（VitePress + Vue 3）。本仓库只维护网站内容，不维护外部练习任务目录或 Java 工程。

## 构建与运行

- Node 与 pnpm 版本由根目录 `mise.toml` 锁定（执行 `mise install` 后可用 `mise exec -- pnpm <cmd>` 运行）。
- 常用命令：
  - `pnpm dev`：启动开发服务器
  - `pnpm build`：构建到 `docs/.vitepress/dist` 并运行 `verify-links.mjs` 检查全站链接与锚点
  - `pnpm run sync:data`：将面试题源数据编译为 `docs/.vitepress/data/interviews/*.json`，并生成跨题库索引 `docs/.vitepress/data/interview-index.json`
  - `pnpm run typecheck`：vue-tsc 类型检查
  - `pnpm test`：运行题库索引与无状态抽题工具单元测试（`scripts/verify-questions.mjs`）
  - `pnpm run check`：一键执行测试 + 类型检查 + 构建与链接校验
- `predev` 与 `prebuild` 已自动执行题库同步，直接 `pnpm dev` 或 `pnpm build` 即可。

## 目录与内容约定

- `docs/java`、`docs/gis`、`docs/cs-basics`、`docs/frontend`、`docs/ai`：五个知识领域的 Markdown 专题笔记。
  - **GIS 与 Cesium 必须作为独立一级模块放在 `docs/gis/`**，不要合并进前端目录。
- `docs/interview/`：面试题库挂载页，页面里只写 `<InterviewBoard set="题库slug" />` 和简短引导，题目内容写在 `scripts/interviews-data/*.mjs`。
  - 新增题目必须包含「参考答案」「原理剖析」与代码示例，禁止只有问题标题的空壳。
  - 题目的 `id` 必须全局唯一，`relatedPointIds` 只能引用 `roadmap.ts` 中真实存在的知识点 id。
- 学习路线数据源在 `docs/.vitepress/data/roadmap.ts`，路线页展示阶段目标、每周节奏、分组概览与前置依赖，不堆砌复选框打卡。
- 专题笔记页底部的「相关自测题」由组件自动从题库关联数据匹配生成，不要在 Markdown 笔记中手写硬编码题数列表。
- **纯静态无持久化铁律**：本站只维护纯静态内容，不写任何 `localStorage` / `sessionStorage` / IndexedDB / Cookie 业务状态，不做打卡进度持久化与备份导入导出。刷题、闪卡、收藏等交互状态统一放在 `docs/.vitepress/data/session-store.ts`（纯内存 `reactive`），刷新即清零。
- 全站搜索索引（`config.ts` 的 `search.options._render`）会读取 `data/interviews/*.json` 把面试题注入 MiniSearch，修改搜索相关配置后需跑 `pnpm build` 验证索引中包含题目 ID。
- 如需让路线页的知识点链接直达某章节，给该标题显式加英文锚点：`## 标题 {#anchor}`，避免依赖中文自动锚点。
- 主题组件与样式位于 `docs/.vitepress/theme/`，坚持简洁、留白充足、低信息密度。

## 通用规范

- 注释、文档使用中文。
- 最小修改原则，不引入数据库或后端服务，不做无意义的复杂功能堆砌。
