# PostCSS

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

PostCSS 是 CSS 的 Babel：插件管线处理样式——自动前缀（Autoprefixer）、未来语法（嵌套/变量转译）、压缩。browserslist 在 CSS 世界同样指挥一切。

## 目标
完成本任务后，你将能够：
- 搭建 PostCSS 插件管线（autoprefixer/嵌套/压缩）
- 验证 browserslist 对 CSS 产物的影响
- 体验 CSS 未来语法（嵌套）的转译
- 编写简单的自定义 PostCSS 插件

## 功能需求
1. **管线搭建（postcss.config）**
   - autoprefixer：写无前缀语法→产物出现 -webkit- 等（对照 browserslist 目标验证）
   - 嵌套转译（postcss-nesting）：CSS 原生嵌套写法→展平产物；cssnano 压缩对比
2. **browserslist 联动实验（postcss-lab.md）**
   - 目标改为"旧浏览器"→前缀增多/语法降级——同源码双产物对照
3. **与构建工具集成**
   - Vite/Webpack 的 postcss 配置接入（菜谱站样式过管线）
4. **自定义插件（plugins/postcss-plugin-*.js）**
   - 示例：把自定义单位 `--space(2)` 编译为实际值；或收集所有颜色值生成令牌清单（visitor 思想）
5. **现代对照（postcss-notes.md）**
   - 原生 CSS 嵌套已落地：PostCSS 的保留价值（兼容层与插件生态）——论证

## 输入
- 菜谱站样式（02 阶段成果）

## 输出
- 管线配置、自定义插件、实验记录

## 约束
1. 前缀产物与 browserslist 目标一一对应（双目标对照）
2. 自定义插件有单元测试（输入→输出断言）
3. 管线只对样式生效（构建集成验证）

## 性能要求
- 无特殊性能要求

## 异常情况
- autoprefixer 过度前缀（目标过旧）的产物膨胀
- 嵌套转译与原生嵌套的语法差异（& 规则）
- 插件顺序对产物的影响实验

## 验收标准
1. 管线三插件全部生效（产物证据）
2. browserslist 双目标对照完整
3. 集成到构建工具可用
4. 自定义插件通过测试
5. 现代对照论证清晰

## 测试要求
1. 双目标产物对照
2. 插件单测
3. 顺序实验记录

## 交付要求
1. postcss.config + plugins/
2. `postcss-lab.md`、`postcss-notes.md`
3. 产物存档

## 提示
- PostCSS 的心智与 Babel 完全同构：AST 进、插件改、产物出——学完 Babel 这就是复习课
- Autoprefixer 是"别手写前缀"的终极答案：你的目标浏览器（browserslist）决定它补什么
- 原生 CSS 嵌套落地后 PostCSS 的角色变了：从"必需品"变"兼容层"——但插件生态（minify/lint/自定义）让它依然有价值
- 自定义 PostCSS 插件是 CSS 工程化的钥匙：设计令牌校验、类名规范检查——CSS 也能有 CI
