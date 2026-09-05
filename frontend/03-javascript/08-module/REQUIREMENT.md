# 模块系统

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

模块解决"代码组织与命名冲突"：ESM（import/export）是标准，历史上有 script 全局与 CommonJS。本任务把菜谱站脚本模块化，理解 ESM 的静态结构与加载行为。

## 目标
完成本任务后，你将能够：
- 使用 export/import 的全部形态（默认/具名/聚合/重导出）
- 理解模块的作用（作用域隔离/单例/依赖声明）
- 配置 ESM 运行环境（type=module/本地服务器）
- 了解 CommonJS 与 ESM 的差异

## 功能需求
1. **模块化重构（js/ 目录）**
   - 拆分：utils.js（格式化函数）/api.js（模拟数据访问）/search.js（搜索逻辑）/main.js（入口）
   - 具名导出为主、单一默认导出的取舍记录
2. **ESM 行为实验（labs/module-lab.md）**
   - 模块单例：两次 import 同一模块的共享状态验证
   - 循环依赖：A 引 B、B 引 A 的行为记录与破解
   - 静态结构：import 不能在条件语句中（对比动态 import()）
3. **动态导入**
   - `import('./heavy.js')` 按需加载：点击"高级筛选"才加载模块——加载时机验证（Network）
4. **CommonJS 对照（module-notes.md）**
   - require/module.exports 的写法与运行时加载特性；与 ESM 的差异表（静态/动态/拷贝 vs 绑定）
   - 浏览器环境为何直接用 ESM（历史 script 全局污染实验复现）

## 输入
- 既有菜谱站脚本
- 本地服务器（ESM 需 http）

## 输出
- 模块化后的 js/ 结构、实验记录

## 约束
1. script type="module"；禁用全局变量跨文件通信
2. 每个 js 文件单一职责（≤150 行）；导出有 JSDoc
3. 循环依赖实验后必须消除（重构为依赖注入或拆分）

## 性能要求
- 动态导入的懒加载生效（Network 证据）

## 异常情况
- 直接双击 html 打开（file://）ESM 的 CORS 报错记录
- 具名导出拼写错误的静默 undefined
- 循环依赖下的 undefined 导入复现

## 验收标准
1. 模块拆分合理（职责/行数/导出清晰）
2. 单例与静态结构实验结论正确
3. 循环依赖复现并消除
4. 动态导入懒加载生效
5. CommonJS 对照表完整

## 测试要求
1. 模块单例断言
2. 动态加载 Network 截图
3. file:// 报错记录

## 交付要求
1. js/ 模块目录 + main.js 入口
2. `module-lab.md`、`module-notes.md`
3. 重构前后结构对比

## 提示
- ESM 的两大魔法：每个模块是独立作用域（全局污染绝迹）、import 是静态声明（工具能静态分析——tree shaking 的基础）
- 循环依赖是设计问题的信号：能拆就拆，能注入就注入——别硬扛 undefined
- 动态 import() 返回 Promise：它就是"代码分割"的种子，构建工具的懒加载全靠它
- file:// 打不开 ESM 是 CORS 限制不是 bug：`python -m http.server` 一行解决
