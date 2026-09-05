# Babel

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Babel 是 JS 编译器：解析→转换→生成三阶段，靠插件把新语法降级、扩展语法（JSX/TS）转标准。理解 AST 与插件编写，就理解了"代码可以被程序改写"——一切前端魔法（宏/DSL）的地基。

## 目标
完成本任务后，你将能够：
- 理解 Babel 三阶段与 AST 结构
- 配置 preset/plugins 与 browserslist 联动
- 编写自定义 Babel 插件（visitor 模式）
- 理解 polyfill 的注入策略

## 功能需求
1. **AST 探索（babel-lab.md）**
   - AST Explorer 拆解一段代码的节点结构（CallExpression/MemberExpression…）；ast 对照表
2. **配置实验**
   - preset-env + browserslist：目标浏览器变化→产物语法变化（const→var 的降级对照）
   - 与 TS 的关系（@babel/preset-typescript：只擦类型不做检查——与 tsc 的分工）
3. **polyfill 策略**
   - useBuiltIns: usage + corejs：按需注入的证据（产物里搜索）；与全量 import 的体积对比
4. **自定义插件（plugins/babel-plugin-*.js）**
   - 需求示例：把 `console.log` 编译期替换为带文件行号的 logger；或自动给组件加 displayName——visitor 遍历改节点
5. **产物验证**
   - 插件效果在构建产物中验证；与 Vite 的集成（vite 插件包装或 esbuild 差异说明）

## 输入
- 菜谱站或独立实验项目

## 输出
- 配置、自定义插件、实验记录

## 约束
1. 插件基于 @babel/core 的 visitor 模式实现（含节点替换/插入）
2. browserslist 目标与产物降级一一对应（证据）
3. polyfill 注入策略对比数据完整

## 性能要求
- usage 模式产物体积显著小于全量 corejs（数据）

## 异常情况
- preset 顺序的影响与推荐（ts→env 的排列问题）
- 插件 visitor 修改节点后的遍历继续问题（skip/重新入队）
- Babel 擦类型 vs tsc 检查的分工混淆（为何还要 tsc --noEmit）

## 验收标准
1. AST 结构对照表完成
2. browserslist 联动降级实验齐全
3. polyfill 策略对比数据完整
4. 自定义插件可用且产物验证
5. Babel/tsc 分工笔记清晰

## 测试要求
1. 降级产物对比
2. polyfill 体积数据
3. 插件效果验证

## 交付要求
1. babel 配置 + plugins/
2. `babel-lab.md`
3. 产物存档

## 提示
- Babel 的三段式："解析成 AST→visitor 遍历改写→生成代码"——掌握了 visitor 模式，代码改写就成了一门手艺
- browserslist 是"目标浏览器"的统一语言：Babel/postCSS/autoprefixer 都听它的——一处配置全家生效
- Babel 擦 TS 类型但不做检查：类型安全还得靠 tsc --noEmit——编译与检查是两条流水线
- polyfill 的按需注入（usage）是体积与兼容的平衡术：全量 corejs 是几百年前的做法
