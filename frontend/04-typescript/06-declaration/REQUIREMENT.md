# 声明文件

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

declare 让 TS 认识"没有类型的 JS"：.d.ts 声明文件描述外部库/全局变量/环境。本任务学会读第三方声明、为 JS 库写声明、处理环境类型。

## 目标
完成本任务后，你将能够：
- 消费第三方类型（DefinitelyTyped/@types）
- 为无类型 JS 模块编写 .d.ts
- 声明环境全局（window 扩展/环境变量）
- 使用三斜线与 declare 语法

## 功能需求
1. **第三方类型消费**
   - 安装 @types/lodash 类比（或实际小库）：类型自动生效验证；缺类型库时的报错与处理
2. **自写声明（types/legacy-utils.d.ts）**
   - 为 03-javascript 的 utils.js（JS 文件）写声明：函数签名/重载
   - 函数重载声明（formatDate 的多种入参）
3. **环境声明（types/global.d.ts）**
   - window.__APP_CONFIG__ 全局扩展（declare global）
   - import.meta.env 类型的补充声明
4. **实践（declaration-lab.md）**
   - allowJs/checkJs 体验：JS 文件用 JSDoc 获得部分检查——与 .d.ts 的分工
   - 类型查找机制：node_modules/@types 与 paths 的解析顺序记录

## 输入
- 03-javascript 的 JS 工具文件
- 需要类型的第三方库

## 输出
- 声明文件、实验记录

## 约束
1. .d.ts 只含声明零实现
2. 全局扩展必须放模块内 declare global（防污染纪律）
3. 自写声明与实际行为一致（运行时验证一次）

## 性能要求
- 无特殊性能要求

## 异常情况
- 声明与实现不符的"骗人声明"危害案例
- declare const window 扩展的命名冲突
- @types 版本与库版本不匹配的报错

## 验收标准
1. 第三方类型消费链路通
2. 自写 .d.ts 让 JS 模块获得完整类型（悬停验证）
3. 重载声明分派正确
4. 环境声明全局可用且类型安全
5. 类型查找机制笔记完整

## 测试要求
1. 声明生效的悬停截图
2. 重载分派验证
3. global 扩展的使用证明

## 交付要求
1. types/ 目录（legacy-utils.d.ts/global.d.ts）
2. `declaration-lab.md`
3. JSDoc+checkJs 对照

## 提示
- .d.ts 是"类型的外交照会"：它不执行，只承诺"这个模块长这样"——承诺错了运行时照炸
- 给旧 JS 库补类型的正确姿势：先用 any 跑通，再按实际用法逐步收紧声明
- window 上挂全局配置是常见需求：declare global 扩展要放在模块文件里才生效
- JSDoc+checkJs 是 JS 文件的"轻量 TS"：不想改后缀也能获得 60% 的检查
