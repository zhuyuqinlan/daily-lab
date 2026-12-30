# 个人技术学习知识库

基于 **VitePress + Vue 3** 的个人静态知识库网站，专注三块内容：**学习路线、专题笔记、面试八股**。覆盖 Java 后端、GIS 与 Cesium、计算机基础、前端工程、AI 与 Agent 五大技术栈的成体系笔记，内置「**主动回忆盲测 + 笔记自动关联自测 + 原地闪卡重考**」闭环。面试题由 `scripts/interviews-data/*.mjs` 统一编译生成（参考 JavaGuide、小林coding、CS-Notes、OGC/Cesium 官方规范与最新 Agent 面经高频考点），题量与套数见站内题库总览实时统计。

## 快速启动（使用 mise 管理 Node 和 pnpm）

根目录 `mise.toml` 已锁定运行时版本（`node 24.22.3`、`pnpm 12.21.0`）：

```bash
mise install
mise trust
mise exec -- pnpm install

mise exec -- pnpm dev       # 启动本地开发服务器（默认 http://localhost:5173）
mise exec -- pnpm build     # 构建生产静态站点到 docs/.vitepress/dist，并自动校验链接与锚点
mise exec -- pnpm preview   # 本地预览构建产物
```

若已在当前 shell 激活 mise 环境，可直接运行 `pnpm dev`、`pnpm build`。

## 质量检查与测试

```bash
mise exec -- pnpm run test       # 题库索引完整性与无状态抽题工具单元测试
mise exec -- pnpm run typecheck  # vue-tsc 类型检查
mise exec -- pnpm run check      # 一键跑完：单测 + 类型检查 + 全站构建 + 死链与锚点校验
```

## 学习闭环（怎么用最高效）

1. **定目标读笔记**：从 [学习路线](/roadmap) 按阶段和前置依赖挑 P0/P1 知识点，进入专题笔记精读并跑通代码示例。
2. **原地闪卡自测**：右上角常驻「▶ 刷题」按钮（快捷键 `Alt+S`），在笔记页、路线页、题库页都能**不跳页面直接弹出闪卡刷题**。每篇笔记末尾也有「闪卡自测本页相关题」。
3. **主动回忆 + 本轮重考**：闪卡先口述再按 `空格` 看答案，`1` 标卡壳会自动插回本轮稍后重考，`2` 标答对跳过，支持 `Ctrl+Z` 撤销误触；列表也支持「盲测模式」。
4. **纯静态零持久化**：本站不在浏览器写入任何进度状态（不用 `localStorage` 打卡、不做跨天排期、不需要导出/导入 JSON 备份），在任意域名、任意端口、任意设备打开即用，刷新即清零。

## 个人情况与目标

- 普通二本应届毕业生，1 年全栈开发经验（Java / Vue / Cesium）
- Java 基础一般
- 目标：4～6 个月内跳槽，期望薪资 8K～12K
- 目标岗位：Java 后端开发，GIS / Web3D / Cesium 开发

## 学习主线

1. **计算机基础与 Java 基础**：集合源码、并发、JVM、网络、算法。
2. **Spring Boot 与数据层**：Spring、MyBatis、MySQL/PostgreSQL、Redis、消息队列。
3. **高并发与系统设计**：JVM 调优、缓存/限流/削峰、分布式与微服务认知。
4. **GIS 与 Cesium（差异化并行）**：坐标系与投影、OGC 服务、GDAL/GeoServer/PostGIS、Cesium 架构、3D Tiles 与性能优化。
5. **AI Agent（后期第二曲线）**：Function Calling、RAG、MCP 与工作流工程化。
6. **综合项目与面试冲刺**：项目作品沉淀、简历 STAR 表达与模拟面试。

## 目录结构

```text
├── mise.toml / package.json     # 环境与构建配置
├── docs/                        # 网站全部源码（Markdown 驱动）
│   ├── index.md                 # 首页
│   ├── roadmap.md               # 学习路线页
│   ├── java/                    # Java 后端笔记
│   ├── gis/                     # GIS 与 Cesium 独立模块（重点）
│   ├── cs-basics/               # 计算机基础与算法笔记
│   ├── frontend/                # 前端笔记
│   ├── ai/                      # AI 与 Agent 笔记
│   ├── interview/               # 面试八股页面（题库总览与各分专题题库挂载页）
│   ├── projects/                # 项目方案与简历指南
│   ├── guide/                   # 调研选型、重构说明与维护规范
│   └── .vitepress/              # 配置、主题组件与路线数据
├── scripts/
│   ├── interviews-data/         # 面试题库源数据（按技术栈分专题的 .mjs 源文件）
│   ├── sync-interviews.mjs      # 题库编译为 JSON 并校验（同时生成跨题库索引 interview-index.json）
│   ├── verify-questions.mjs     # 题库索引完整性与无状态抽题工具单元测试
│   └── verify-links.mjs         # 构建后全站链接与锚点检查
└── .github/workflows/deploy.yml # GitHub Pages 自动部署
```

## 部署

构建产物 `docs/.vitepress/dist` 是纯静态文件，可直接部署到 GitHub Pages、Nginx 或任意静态托管服务。推送到 `master` 或 `main` 分支会触发 GitHub Actions 构建并部署到 GitHub Pages（已绑定自定义域名 `kb.zhuyuqinlan.top`，根路径 `/` 部署）。详细说明见站内文档 `/guide/contributing`。
