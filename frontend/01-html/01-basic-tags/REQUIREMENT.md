# 基础标签

## 难度: ★☆☆☆☆ | 预计时间: 1-2小时

## 背景

HTML 是网页的骨架，语义标签是骨架的关节。本任务以"个人菜谱站"为贯穿场景，掌握标题/段落/列表/链接/图片等高频标签的正确用法——重点是语义正确而非视觉好看。

## 目标
完成本任务后，你将能够：
- 正确使用 h1-h6/p/ul/ol/li/a/img 等基础标签
- 理解语义化：标签描述"是什么"而非"长什么样"
- 编写规范 HTML5 文档结构（doctype/lang/meta）
- 用浏览器开发者工具检查页面结构

## 功能需求
1. **菜谱首页（recipes/index.html）**
   - 完整文档结构：`<!DOCTYPE html>`、html lang="zh-CN"、meta charset/viewport、title
   - 内容：站点标题（h1）、简介段落、菜谱分类列表（ul：家常菜/烘焙/汤羹）、若干菜谱条目（h2+段落+材料清单 ol）
2. **单篇菜谱页（recipes/mapo-tofu.html）**
   - 面包屑导航（链接回首页）、h1 菜名、难度/耗时信息（strong/em 的语义使用）、食材清单（ul）、步骤（ol）、小贴士（blockquote）、配图（img：src/alt/width）
3. **链接与图片规范**
   - 相对路径链接互通（index↔详情页）；外链带 target 与 rel 说明；所有 img 必有有意义的 alt
4. **检查实验（html-lab.md）**
   - 用 DevTools Elements 面板对照 DOM 结构截图记录
   - 用 W3C validator（https://validator.w3.org 或本地 vnu.jar）校验两页面零错误

## 输入
- 菜谱文案内容（content-seed.md 提供素材）
- 示例图片（本地 images/ 目录，或占位图服务）

## 输出
- 两个 HTML 页面、检查实验记录

## 约束
1. 纯 HTML，零 CSS/JS（本任务禁用 style 属性与 style 标签）
2. 标签语义正确：禁用"div 万物"（本任务甚至允许 div 但要求给现有语义标签的场合不用 div）
3. W3C 校验零错误零警告（警告需逐条解释为何可接受）

## 性能要求
- 无特殊性能要求，重点在于语义正确

## 异常情况
- 图片缺失时的 alt 展示行为观察（broken image 与 alt 的关系）
- 链接 404 的自查（相对路径错误案例记录）

## 验收标准
1. 两页面 W3C 校验通过
2. 全部 img 有意义 alt（无"图片"/空 alt 滥用）
3. 相对链接互通无 404
4. 标题层级连续不跳级（h1→h2→h3）
5. DevTools 记录完整

## 测试要求
1. validator 报告留存
2. 标题层级检查（手动+说明）
3. 断链检查（工具或人工列表）

## 交付要求
1. recipes/ 目录（index.html、mapo-tofu.html、images/）
2. `html-lab.md`（含校验截图）
3. content-seed.md 素材文件

## 提示
- 语义化的灵魂一问："这段内容是什么"——是列表就用 ul/ol，是引用就用 blockquote
- alt 写"图片里有什么+作用"，不是文件名；纯装饰图 alt=""（并说明该用法）
- 标题是文档大纲：先写 h1-h3 的大纲再填内容，层级自然不乱
- W3C validator 是免费的老师：报错信息常常直接教你正确写法
