# 模块

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

TS 的模块系统在 ESM 之上加了类型导出（export type）、命名空间的历史包袱、路径别名等工程能力。本任务规范 TS 项目的模块组织。

## 目标
完成本任务后，你将能够：
- 区分值导出与类型导出（export type/import type）
- 配置路径别名（@/types）并让工具链识别
- 组织模块结构（types/models/api 分层）
- 理解 isolatedModules 与命名空间弃用

## 功能需求
1. **模块重构（src/ 分层）**
   - types/（纯类型）/models/（类与领域逻辑）/api/（数据访问）/utils/——按层组织，禁止循环依赖
2. **type 导出纪律**
   - 纯类型用 `export type`/`import type`（isolatedModules 下的必要性实验）
   - 值+类型混合导出（class、enum）的处理
3. **路径别名**
   - tsconfig paths："@types/*" 别名配置；编辑器跳转验证；运行时解析的配合（tsc 只管类型——运行时需 bundler/server 配合的说明）
4. **命名空间清退（module-lab.md）**
   - namespace 的历史作用与三斜线引用；现代替代（ESM+普通对象）
   - 模块解析策略（node/bundler）的配置说明

## 输入
- 菜谱站 TS 项目

## 输出
- 分层模块结构、配置、实验记录

## 约束
1. isolatedModules 开启；import type 纪律执行
2. 模块依赖单向（types←models←api←ui 层级），用依赖检测（人工或工具）验证
3. 别名 ≤3 个（防滥用）

## 性能要求
- 无特殊性能要求

## 异常情况
- import type 缺失在 isolatedModules 的编译错误
- paths 别名运行时 404（无 bundler 配合）的现象记录
- 循环依赖的 TS 静默通过 vs 运行时 undefined

## 验收标准
1. 分层结构清晰无循环
2. type 导出纪律执行（isolatedModules 通过）
3. 别名配置三处一致（tsconfig/编辑器/运行说明）
4. 命名空间清退笔记完整
5. 模块解析策略说明正确

## 测试要求
1. 依赖方向检查记录
2. 别名跳转验证
3. isolatedModules 错误复现

## 交付要求
1. src/ 分层目录 + tsconfig
2. `module-lab.md`
3. 依赖图（文字版）

## 提示
- import type 的意义不只是规范：它向打包器声明"这个导入运行时不存在"——零成本擦除
- 路径别名的三角一致性：tsconfig paths、编辑器、运行时解析（bundler/server）三处都要配——只改 tsconfig 会得到"编辑器里能跳、运行时报 404"
- 分层单向依赖是模块架构的底线：types 最底层（谁都可用它，它谁都不依赖）
- namespace 是 ESM 之前的遗产：新代码见一个清一个（常量集合用 as const 对象替代）
