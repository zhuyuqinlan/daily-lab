---
title: 知识库维护规范与使用说明
updated: '2026-12-29'
description: 本站长期维护规范：文档 frontmatter 约定、路线数据与知识点依赖维护、面试题添加规范与纯静态构建部署手册。
---

# 知识库维护规范与使用说明

为了保证这个知识库在接下来几年里持续生长而不重新变成「杂乱的文件堆」，请遵守以下简单的维护约定。



## 一、环境准备（mise 管理 Node 与 pnpm）

项目根目录的 `mise.toml` 锁定了运行时版本：
```toml
[tools]
node = "24.22.3"
pnpm = "12.21.0"
```
在任意机器上只需安装 [mise](https://mise.jdx.dev/)，在项目根目录执行：
```bash
mise install       # 自动安装 mise.toml 指定的 Node 与 pnpm 版本
mise exec -- pnpm install
# 也可以直接 mise shell 进入已激活该目录 Node/pnpm 的 shell
```
`pnpm-workspace.yaml` 中配置了 `onlyBuiltDependencies: [esbuild]`（esbuild 在 Windows 下通过可选依赖 `@esbuild/win32-x64` 直接提供二进制，无需 postinstall 脚本），并关闭 `strictDepBuilds` 避免 pnpm 10/12 默认拦截构建脚本报错。若你在团队机器上遇到其他依赖构建脚本拦截提示，可执行 `pnpm approve-builds` 按需允许。

## 二、常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 启动本地开发服务器（默认 `http://localhost:5173`，启动前自动生成面试题 JSON） |
| `pnpm build` | 构建生产静态站点到 `docs/.vitepress/dist/`（先执行面试题数据同步，再执行 VitePress 构建与链接校验） |
| `pnpm preview` | 本地预览 `dist` 构建产物（模拟生产静态服务） |
| `pnpm run sync:data` | 手动将 `scripts/interviews-data/` 下的题库源文件编译为 JSON 并校验引用 |
| `pnpm run typecheck` | 运行 `vue-tsc --noEmit` 检查 TS 与 Vue SFC 类型 |
| `pnpm test` | 运行 `scripts/verify-questions.mjs`，测试题库索引完整性、参考答案规范与无状态洗牌工具 |
| `pnpm run check` | 一键依次执行 `test` → `typecheck` → `build`（含死链校验） |

`sync-interviews` 设计为**幂等可重复执行**（每次运行重新生成题库 JSON，绝不改动 `scripts/interviews-data/` 源数据）。

## 三、内容组织与新增笔记规范

### 1. 目录分区（顶层一级目录即知识领域）

- `docs/index.md`：产品化首页（`<HomeView />`）。
- `docs/roadmap.md`：学习路线页（`<RoadmapView />`，数据来自 `docs/.vitepress/data/roadmap.ts`）。
- `docs/java/`、`docs/gis/`、`docs/cs-basics/`、`docs/frontend/`、`docs/ai/`：五大知识领域专题笔记。
  - **铁律：GIS 与 Cesium 必须作为独立一级模块放在 `docs/gis/` 并有自己的 `/gis/` 侧边栏，不要把它塞进 `docs/frontend/` 子目录里**（保持其独立且完整的知识体系定位）。
- `docs/interview/`：面试八股专区页面，页面内容只写说明文字和 `<InterviewBoard set="题库slug" />` 挂载标签，题目内容数据与组件分离。
- `docs/projects/`：综合实战项目设计、架构图与简历求职指南。
- `docs/guide/`：仓库建设调研、仓库盘点映射与维护规范文档。
- 本站不维护练习任务目录，专注于专题笔记与面试题库的内容质量。

### 2. 写作格式约定（frontmatter 与锚点）

每篇新笔记顶部必须写 YAML frontmatter：
```yaml
---
title: 清晰的中文标题
updated: '2026-12-29'
description: 一句话概括本篇内容（用于 SEO 与首页最近更新卡片摘要）
---
```
- 正文内可用全局组件 `` 标出知识点标签带、`<InfoGrid :items="[{ title, desc, link, tag }]" />` 做导航卡片。
- **重点：如果该笔记要被学习路线的知识点链接引用，请给二级标题加上显式英文锚点 ID**，写法：`## 中文标题 {#english-id}`。
  - 原因：VitePress 默认锚点由中文字符生成（如 `#mysql-index` 或 `#myql索...`），手写链接猜锚点容易失效或产生死链；显式写 `{#mysql-index}` 能保证链接稳定永不失效。
  - 新增链接后执行 `pnpm build`：VitePress 默认开启 `ignoreDeadLinks: false`，会**自动扫描全站所有 Markdown 链接和带 hash 的锚点链接**，发现死链直接报错阻止构建，确保网站永不出现坏链接。
- 在 `.vitepress/config.ts` 中为新模块/新笔记手动补充侧边栏项（本站刻意**不**用全自动生成深层侧边栏插件，防止把目录平铺成超长无重点导航树；按策展（curation）思路精选侧边栏，只放真正值得读的专题页）。

## 四、维护学习路线（roadmap.ts）

打开 `docs/.vitepress/data/roadmap.ts`：
- 6 个阶段存放在 `stages: LearningStage[]` 数组中。
- 每个知识点字段：
  - `id`：全站唯一字符串 ID（如 `'gis-ogc-services'`），用于面试题 `relatedPointIds` 关联与路线数据索引。保持已有 id 稳定，避免外部已分享的书签链接失效。
  - `level`：`'必学' | '选学' | '进阶'`（控制求职投入深度）。
  - `priority`：`'P0' | 'P1' | 'P2'`（优先级排序，P0 最优先）。
  - `deps`：前置知识点 `id` 数组（不要填成不存在的 id；路线组件会查 `knowledgeIndex` 显示依赖标签）。
  - `doc`：对应笔记 URL，如 `'/gis/fundamentals#ogc'`（带 `#` 锚点时确保目标页有该 `{#ogc}` 锚点，否则构建会因 VitePress 校验 hash 死链报错）。
- `status`（`in-progress` / `planned` / `later`）表示**路线时间建议**，不写死个人已掌握状态；路线页按阶段折叠展示，不维护知识点复选打卡。

## 五、维护面试题库

面试题源文件放在 `scripts/interviews-data/` 目录下，每个题库文件导出一个 `InterviewSet` 对象（与 TypeScript `docs/.vitepress/data/types.ts` 里的 `InterviewSet` 接口一一对应）。

添加新题的步骤：
1. 找到对应题库文件（如 `gis-cesium.mjs` 或 `java-interview.mjs`），在 `questions` 数组末尾新增一项：
   ```javascript
   {
     id: 'gis-custom-01',            // 全局唯一字符串（URL 锚点与搜索索引依赖它）
     question: '新的面试问题标题？',
     tags: ['标签A', '标签B'],
     difficulty: '高频',             // '基础' | '高频' | '进阶'
     answer: `
   ### 参考答案
   面试回答的核心要点……

   ### 原理剖析
   底层机制、为什么这样设计……

   ### 代码示例
   \`\`\`sql
   SELECT ...
   \`\`\`
     `.trim(),
     relatedPointIds: ['gis-ogc-services'], // 关联 roadmap.ts 中的知识点 id（可选）
     relatedDocs: [{ text: '阅读相关专题笔记', link: '/gis/fundamentals#ogc' }] // 关联阅读笔记链接（可选）
   }
   ```
   **注意**：文件在 JS 模板字符串（反引号 `` ` ``）里写 `answer` 最方便：如果代码示例本身含有反引号（如 JS 代码里写模板字符串 `` `hello ${name}` ``），在 `.mjs` 源文件里要写成 `\`` 转义反引号（或者代码示例中避免嵌套反引号），写完后运行 `pnpm run sync:data` 由脚本自动校验并生成 JSON。
2. 执行 `mise exec -- pnpm run sync:data` 运行脚本，脚本会检查 id 唯一性、答案包含「参考答案」「原理剖析」与代码块、关联的知识点 id 是否在 `roadmap.ts` 中存在，并输出 JSON 到 `docs/.vitepress/data/interviews/<slug>.json` 及跨题库索引 `docs/.vitepress/data/interview-index.json`。
3. 如果是新建题库 slug：
   - 新建挂载页 `docs/interview/<分类>/<slug>.md`，内容只写 frontmatter 和 `<InterviewBoard set="新slug" />`（`category` 只能是 `java` / `gis-cesium` / `cs-basics` / `frontend-ai` 之一）。
   - 在 `docs/.vitepress/config.ts` 对应侧边栏加上入口。
   - **无需修改 `docs/interview/index.md` 的题库列表**：它现在通过 `<QuestionDirectory />` 自动读取索引生成卡片与一键刷题入口。
   - 专题笔记末尾的 `<RelatedQuiz />` 会自动根据 `roadmap.ts` 的 `point.doc` 与题目 `relatedPointIds` / `relatedDocs` 推荐本页相关题目。
4. 全站搜索自动收录：`config.ts` 中的 `search.options._render` 会把每个题库挂载页对应的全部题目（题干、标签与参考答案摘要）注入 MiniSearch 索引并带上 `q.id` 锚点。用户通过 `Ctrl+K` 点击结果跳到 `/interview/<分类>/<slug>#<q.id>` 时，`InterviewBoard` 会检测 `location.hash` 自动展开对应题目卡片并滚动到屏幕上方（卡片 DOM id 即 `q.id`）。

## 六、纯静态与零持久化原则

本站是纯静态网站，可能在任意域名、端口或设备上临时打开，因此**不做任何需要持久化的操作**：
- 不写入业务相关的 `localStorage` / `sessionStorage` / Cookie / IndexedDB（仅 VitePress 主题自带的深浅色模式开关除外）。
- 不提供打卡进度保存、跨天间隔排期或备份导入导出。
- 闪卡、收藏、「卡壳重考」等交互状态全部放在 `docs/.vitepress/data/session-store.ts` 的内存 `reactive` 对象中，**刷新或关闭页面即自动清零**。
- 全站刷题统一复用 `QuickStudyDrawer` + `FlashcardSession` 抽屉组件，不要在单个题库或笔记页另起独立的持久化状态。

## 七、部署说明

构建产物是纯静态 HTML/CSS/JS 文件，不依赖后端、不依赖 Node 运行环境（只有构建阶段用 Node）：

### 方式一：GitHub Pages（免费，推荐）
1. 推送代码到 GitHub 仓库（确认 `.gitignore` 已忽略 `node_modules` 和 `docs/.vitepress/dist`、`cache`）。
2. 本站已绑定自定义域名 `kb.zhuyuqinlan.top`：`.github/workflows/deploy.yml` 在推送到 `master`（或 `main`）分支时注入 `VP_BASE=/` 构建根路径站点，且 `docs/public/CNAME` 已写入该域名（VitePress 会将其原样复制到 `dist` 根目录）。同时需保证仓库 Settings → Pages 的 Source 为 **GitHub Actions**，并在 Custom domain 中填写 `kb.zhuyuqinlan.top`、DNS 添加 CNAME 指向 `zhuyuqinlan.github.io`。

### 方式二：Nginx 自托管（内网/自有服务器）
```bash
pnpm run build
# 将 docs/.vitepress/dist 下所有文件上传到服务器，如 /usr/share/nginx/kb-html
```
Nginx 配置片段（开启 Gzip 与 `try_files` 保证 cleanUrls 页面正常刷新，SPA 路由与锚点平滑）：
```nginx
server {
    listen 80;
    server_name kb.your-domain.com;
    root /usr/share/nginx/kb-html;
    index index.html;

    gzip on;
    gzip_types text/plain text/css application/javascript application/json application/xml image/svg+xml;

    location / {
        # cleanUrls: true 时访问 /java/core 对应文件 java/core.html
        try_files $uri $uri.html $uri/ /index.html;
    }

    location ~* \.(js|css|png|jpg|svg|woff2)$ {
        expires 7d;
        add_header Cache-Control "public, max-age=604800";
    }
}
```

### 方式三：Vercel / Cloudflare Pages 静态托管（免费额度）
- Build Command：`pnpm run build`
- Output Directory：`docs/.vitepress/dist`
- Install Command：`pnpm install`
- 注意 Node 版本在项目根 `package.json` 的 `engines.node` 已声明 `>=22`，云平台默认支持；也可在平台环境变量设 `NODE_VERSION=24.22.3`、`PNPM_VERSION=12.21.0` 与本地 mise 版本完全一致。
