# Meta 标签

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

meta 标签是页面的"元数据声明"：字符集、视口、SEO（description/robots）、社交分享（Open Graph）、PWA（theme-color）。它们不可见却深刻影响搜索、分享与移动体验。

## 目标
完成本任务后，你将能够：
- 掌握核心 meta：charset/viewport/description/robots
- 配置 Open Graph 与 Twitter Card 社交分享
- 理解 canonical 与重复页面问题
- 用工具验证社交分享卡片效果

## 功能需求
1. **全站 meta 补全**
   - 每页：charset、viewport（移动适配）、description（每页唯一且准确）、robots（index 页 index,follow / 表单页 noindex）
   - canonical（详情页含查询参数场景的规范 URL 说明）
2. **社交分享（Open Graph）**
   - og:title/description/image/url/type；Twitter Card（summary_large_image）
   - 分享图（1200×630 占位图）与文案打磨
3. **验证实验（meta-lab.md）**
   - 社交卡片调试器（Meta Sharing Debugger 或 opengraph.xyz）验证 og 标签解析
   - viewport 缺失与存在的移动渲染对比（DevTools 设备模拟）
   - robots noindex 的行为说明（Search Console 思路或工具模拟）
4. **结构化数据初探**
   - Recipe 结构化数据（schema.org JSON-LD）给菜谱详情页：菜名/食材/耗时——用 Rich Results Test 验证

## 输入
- 全站页面
- 占位分享图（生成）

## 输出
- meta 补全的全站页面、实验记录

## 约束
1. description 手写且每页唯一（禁同一句全站复制）
2. OG 图片尺寸合规（1200×630）
3. JSON-LD 结构化数据经 Rich Results 验证零错误

## 性能要求
- 无特殊性能要求

## 异常情况
- viewport 缺失导致的移动端缩放问题（对比记录）
- og:image 相对路径在调试器中的解析失败案例
- 重复 meta（继承与覆盖）的说明

## 验收标准
1. 全站 meta 齐全且 description 唯一
2. 社交卡片调试器解析成功（截图）
3. robots 策略符合页面性质
4. Recipe 富结果验证通过
5. viewport 对比实验完成

## 测试要求
1. 调试器验证截图
2. Rich Results 验证结果
3. 设备模拟对比记录

## 交付要求
1. 全站页面（meta 版）
2. `meta-lab.md`
3. 分享图与 JSON-LD 文件

## 提示
- description 是"免费广告位"：搜索结果里那段摘要——为每页手写，别让搜索引擎自己猜
- viewport 缺失是移动端灾难的第一名：一行代码的差距，天壤之别的体验
- OG 标签让分享链接"有头有脸"：调试器会告诉你爬虫到底看到了什么
- 结构化数据是 SEO 的进阶门票：Recipe 标记让菜谱在搜索结果里带星级和耗时
