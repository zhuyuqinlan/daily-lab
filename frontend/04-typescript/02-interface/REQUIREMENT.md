# 接口

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

接口（interface/type）描述"数据的形状"：字段、类型、可选性、只读性。它是 TS 工程的词汇表——团队对"什么是菜谱"的统一认知。本任务建立菜谱站的类型词汇库。

## 目标
完成本任务后，你将能够：
- 用 interface/type 定义对象形状（可选/只读/索引签名/方法）
- 理解 interface 与 type 的异同与选择
- 使用类型组合（交叉/联合/Partial/Pick）
- 建立项目的类型组织结构（types/ 目录）

## 功能需求
1. **类型词汇库（src/types.ts）**
   - interface Recipe{...}/interface Ingredient；readonly 字段；可选字段（notes?）
   - type Category='home'|'bake'|'soup'；union/intersection 组合（Recipe & {author: string}）
2. **interface vs type 实验（ts-interface-lab.md）**
   - 声明合并（interface 同名合并）vs type 报重复——两者差异实验
   - 选择准则总结（对象形状 interface/联合工具 type 的团队约定）
3. **类型工具初用**
   - Partial<RecipeForm>（表单草稿）/Pick<Recipe,'title'|'difficulty'>（列表摘要）/Omit（脱敏视图）
4. **实践：全站类型化**
   - 03-javascript 项目的数据流全部标注（数据对象/函数签名/事件 payload）
5. **索引签名与 Record**
   - 字典类型 Record<Category, Recipe[]>；索引签名与 unknown 值的严谨写法

## 输入
- 03-javascript 项目

## 输出
- types 库、类型化项目、实验记录

## 约束
1. 类型集中管理（types/ 目录），禁散落魔法形状
2. strict + noUncheckedIndexedAccess（索引访问防 undefined）
3. 工具类型优先手写（Partial/Pick 不重复造轮子）

## 性能要求
- 无特殊性能要求

## 异常情况
- 可选属性 undefined 与"缺字段"的两种含义辨析
- 索引签名吞噬具体属性检查的问题
- 交叉类型的属性冲突（never）案例

## 验收标准
1. 类型词汇库覆盖全部数据流
2. interface/type 差异实验与团队准则
3. 工具类型三件套正确应用
4. 项目全量类型化编译通过
5. Record/索引签名用法正确

## 测试要求
1. 声明合并实验记录
2. 工具类型转换验证（悬停截图）
3. noUncheckedIndexedAccess 的保护验证

## 交付要求
1. src/types.ts + 类型化项目
2. `ts-interface-lab.md`
3. 编译通过证明

## 提示
- interface 与 type 80% 场景可互换：团队统一就好——常见约定：对象用 interface、联合与工具用 type
- Partial/Pick/Omit 是"类型代数"：从基础类型派生新类型，改一处全站同步
- 索引签名是逃生门：能写死字段就写死，Record 兜底动态键
- 类型文件是"数据字典"：新人读完 types.ts 就懂了业务模型——这是最好的入门文档
