# 泛型

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

泛型让函数与类型"参数化"：同一逻辑适配多种类型且不丢失类型信息。`fetchJson<T>(url): Promise<T>` 是它的经典形态。泛型是 TS 进阶的分水岭：会读会写泛型才算真正掌握 TS。

## 目标
完成本任务后，你将能够：
- 编写泛型函数（单参/多参/约束 extends）
- 编写泛型接口与类型（API 响应包装）
- 使用泛型默认值与 keyof 约束
- 阅读常见库的泛型签名

## 功能需求
1. **泛型函数练习（src/generics.ts）**
   - `groupBy<T>(items, keyFn): Map<string, T[]>`；`firstOrNull<T>(arr): T | null`
   - 约束泛型：`pluck<T, K extends keyof T>(items, key): T[K][]`——键名合法性编译期保证
2. **泛型类型练习**
   - `type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string }`：判别联合+泛型
   - `interface Repository<T> { find(id): T | null; save(item: T): void }`：菜谱/用户两个实例化
3. **约束与默认值**
   - `<T extends { id: string }>` 约束；泛型默认 `<T = unknown>`
4. **读库练习（generics-lab.md）**
   - 解读 Array.prototype 方法与 Promise 的 TS 签名；仿写 PromiseAll 的简化类型
5. **实践落地**
   - 02 的 storage 工具泛型化：`createStore<T>(key)` 读写同一类型

## 输入
- 菜谱站类型库

## 输出
- 泛型实现、实验记录

## 约束
1. 泛型参数命名规范（T/U/K 或语义名）
2. 能用 keyof 约束的不得用 string 糊弄
3. 每个"类型体操"注明适用场景（不过度炫技）

## 性能要求
- 无特殊性能要求

## 异常情况
- 泛型推断失败需显式标注的场景
- extends 约束错误信息阅读
- 分布式条件类型的现象（联合类型被拆开）——记录现象即可

## 验收标准
1. 泛型函数全部编译通过且推断正确
2. pluck 的键名约束生效（错误键编译失败演示）
3. ApiResult 判别联合使用收窄
4. Repository 双实例化类型安全
5. 读库笔记完成

## 测试要求
1. 推断正确性（悬停截图）
2. 约束失败的编译错误记录
3. 泛型 storage 的类型一致性

## 交付要求
1. `src/generics.ts`
2. `generics-lab.md`
3. storage 泛型化 diff

## 提示
- 泛型的心法："类型是参数"——T 像函数参数一样传入，让一份逻辑服务无数类型
- `K extends keyof T` 是最实用的一招：键名参数与对象类型绑定，拼错键名编译期就炸
- 泛型默认值给库作者用：不指定也能跑（unknown/默认形状），指定了更精确
- 判别联合（ok: true|false）+ 泛型 = 类型安全的 API 结果：这是前端最常用的泛型模式
