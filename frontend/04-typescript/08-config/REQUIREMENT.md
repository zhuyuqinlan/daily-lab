# 配置

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

tsconfig 是 TS 的"行为总开关"：strict 家族、编译目标、模块解析、输出策略。理解关键开关的意义比背配置重要——每个 strict 选项都对应一类运行时错误。

## 目标
完成本任务后，你将能够：
- 逐项理解并开启 strict 家族
- 配置 target/module/moduleResolution 的匹配关系
- 为浏览器与 Node 两种环境分别配置
- 建立项目 tsconfig 基线

## 功能需求
1. **strict 家族实验（config-lab.md）**
   - 逐个开关实验（strictNullChecks/noImplicitAny/strictFunctionTypes/noUncheckedIndexedAccess…）：每项关闭时的危险代码（能编译但运行炸）与开启后的拦截
2. **编译目标匹配**
   - target（ES2020）/module（ESNext）/moduleResolution（bundler）的组合说明；lib 配置（DOM+ES2020）
3. **双环境配置**
   - tsconfig.json（基础）+ tsconfig.app.json + tsconfig.node.json 的 extends 结构（Vite 风格）
4. **项目基线（tsconfig 文档注释）**
   - 每个非默认项的行内注释说明理由——配置即文档

## 输入
- 菜谱站 TS 项目

## 输出
- 三文件配置结构、实验记录

## 约束
1. strict 全开；每关闭项必须注释理由（本任务要求零关闭）
2. 双环境分别编译验证（浏览器代码不含 Node API 的检查）
3. 配置变更全部经实验验证（不抄网上配置）

## 性能要求
- 无特殊性能要求

## 异常情况
- target 过低导致的语法降级 vs 过高导致的兼容问题
- moduleResolution 选错（node vs bundler）的模块找不到现象
- lib 缺 DOM 导致的 document 报错

## 验收标准
1. strict 家族逐项实验记录（危险代码样例齐全）
2. 编译三件套组合匹配正确
3. extends 结构双环境编译通过
4. 配置文档化（行内注释全覆盖）
5. 基线可复用（其他项目直接拷）

## 测试要求
1. 每项 strict 的正反例
2. 双环境编译通过证明
3. 组合错误复现记录

## 交付要求
1. tsconfig 三文件
2. `config-lab.md`
3. 危险代码样例集

## 提示
- strict 家族每项都对应一类线上事故：strictNullChecks 拦"undefined 不是对象"、noImplicitAny 拦"静默 any"——逐个实验一遍终身受益
- target/module/moduleResolution 三件套要配套：它们分别是"编译成什么语法/什么模块格式/怎么找模块"
- 配置的最好文档是行内注释：半年后你自己也会问"当时为什么这么配"
- 双环境（浏览器/Node）分 tsconfig 是现代前端标配：DOM 类型不该出现在 Node 代码里
