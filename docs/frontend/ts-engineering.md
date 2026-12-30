---
title: TypeScript 类型体操与工程级类型安全
updated: '2026-12-30'
description: 结构化类型、协变逆变、类型收窄、infer 递归与模板字面量类型、工具类型手写源码、API 泛型封装与 tsconfig 严格选项、TS 7 原生编译器现状。
---

# TypeScript 类型体操与工程级类型安全

基础工具类型（`Partial`、`Pick`、泛型入门）与 `any` / `unknown` 对比见 [HTML/CSS/JS、TS 与浏览器原理](/frontend/core-browser)，本篇聚焦面试手写题与大型项目真正用得上的类型推导和工程配置。

## 类型系统核心语义 {#type-system-core}

### 结构化类型 vs 名义类型

TypeScript 是**结构化类型（Structural Typing）**：只要两个类型的成员结构兼容（形状一致），就认为它们可以互相赋值，而不要求显式声明继承或同名类。这与 Java 的名义类型（Nominal Typing）不同。

- 直接后果：多传一个字段的对象字面量默认允许赋给普通变量（**弱类型宽严匹配**），但**直接对象字面量**传给函数参数会触发「**多余属性检查（Excess Property Checking）**」。规避方式不是无脑 `as`，而是先赋值给中间变量或用泛型约束。
- 需要名义语义（例如区分 `UserId` 和 `OrderId` 都是 string 但不能混用）时，用**品牌类型（Branded Types）**：交叉一个唯一 symbol 标记，编译后零运行时成本。

```ts
type Brand<T, B extends string> = T & { readonly __brand: B }
type UserId = Brand<string, 'UserId'>
type OrderId = Brand<string, 'OrderId'>

const uid = 'u-1001' as UserId
// const oid: OrderId = uid // 报错！虽然底层都是 string，品牌不同互不兼容

// 结构化类型演示：只要包含 id 字段就能传入
interface HasId { id: string }
const entity = { id: '1', extra: '多余字段在变量传递时不报错' }
const ok: HasId = entity // 通过：结构化兼容
```

### never / unknown / any / void 边界

| 类型 | 语义 | 典型场景与铁律 |
| --- | --- | --- |
| `any` | 关闭类型检查，双向可赋值 | 能不写就不写；一旦流入会污染后续推导 |
| `unknown` | 安全的顶级类型，任何值可赋给它，但用前必须收窄 | `catch (e)` 参数、第三方未标注返回值、API 原始解析结果 |
| `never` | 永远不存在的值（空集），是任何类型的子类型 | 抛错的函数返回类型、无穷循环、**穷尽性检查（Exhaustiveness Check）**与条件类型过滤 |
| `void` | 函数返回值被调用方忽略（或确实无返回） | 回调签名 `() => void` 兼容返回值的函数；**注意 `void` 与 `undefined` 不同**，`undefined` 可以作为值判断，`void` 主要用于返回位置 |

`never` 在分布式条件类型中是「擦除项」：把 `any` 传给分布式条件类型会同时走 true/false 分支得到并集，而 `never` 分发结果仍是 `never`。

### const 断言与 satisfies 的区别

- **`as const`**：把字面量收窄到最具体的只读形态——对象属性变 `readonly`、字符串/数字变字面量类型、数组变只读元组 `readonly [..]`。但它**只做断言不做约束检查**，对象结构写错字段名也不会提示「你不该多写这个字段」。
- **`satisfies`**（TS 4.9+）：**保留表达式自身的精确推导类型**，同时校验它是否满足目标约束类型。既能检查漏字段/多字段/拼写错误，又不会把字面量拓宽成宽泛的 `string` 或丢掉具体键名。

```ts
interface RouteMeta { title: string; icon?: string }

// satisfies：既校验结构，又保留字面量键名供联合类型推导
const routes = {
  home: { title: '首页' },
  map: { title: '三维地图', icon: 'globe' }
} satisfies Record<string, RouteMeta>

type RouteKey = keyof typeof routes // 'home' | 'map'（精确！）
// const bad = { home: { titel: '拼写错误' } } satisfies Record<string, RouteMeta> // 报错

const p = { x: 1, y: 2 } as const // { readonly x: 1; readonly y: 2 }
```

## 协变逆变与类型收窄 {#variance-and-narrowing}

### 协变（Covariance）、逆变（Contravariance）与双变（Bivariance）

判断口诀：**「读出来的位置是协变，写进去的位置是逆变」**。

- **协变**：子类型可替换父类型（`Cat` 可赋给 `Animal`），读属性返回值符合直觉。
- **逆变**：参数位置方向相反。`strictFunctionTypes` 开启后，**独立函数类型**的参数位置严格逆变：`(x: Animal) => void` 可以赋给 `(x: Cat) => void`（因为能处理所有动物的函数一定能处理猫），反过来则不行（只处理猫的函数不能接收狗）。
- **方法签名双变（Bivariance）**：为了兼容数组方法（如 `Array.prototype.forEach`），`strictFunctionTypes` 对 `interface` 中 `method(x: T): void` 的**方法简写语法**豁免逆变，采用双变（更宽松），而 `fn: (x: T) => void` 属性箭头语法严格逆变。

```ts
class Animal { name = '' }
class Cat extends Animal { meow() {} }

let handleAnimal: (a: Animal) => void = (a) => { console.log(a.name) }
let handleCat: (c: Cat) => void = handleAnimal // 协变安全（Animal 函数可当 Cat 函数用）
// handleAnimal = handleCat // strictFunctionTypes 下报错：Animal 传进只认 Cat 的函数会调 c.meow 崩溃

type Callback = (x: Cat) => void
// 逆变核心：参数能收 Animal 的函数可安全替代参数只收 Cat 的函数
const safeCb: Callback = (x: Animal) => console.log(x.name)
```

### 类型收窄 narrowing 与判别联合

常用收窄手段：`typeof`（string/number/boolean/symbol/function/undefined/bigint/object）、`instanceof`（类实例）、`in`（判断 key 是否存在）、等值比较（`===`）、自定义**类型谓词函数 `x is T`**，以及最强大的**判别联合（Discriminated Unions）**——用字面量字段（如 `type: 'circle'`）区分联合各分支，switch 后在每个 case 自动收窄到对应形状，最后 `default` 分支赋给 `never` 做穷尽性校验：漏加新成员时编译直接报错，改需求不怕漏改分支。

```ts
type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'rect'; width: number; height: number }

function area(s: Shape): number {
  switch (s.kind) {
    case 'circle': return Math.PI * s.radius ** 2
    case 'rect': return s.width * s.height
    default: {
      const neverShape: never = s // 若 Shape 新增分支，这里立即报类型错
      return neverShape
    }
  }
}

// 自定义类型谓词 x is T：解决 typeof 无法区分子类/复杂结构的问题
function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}
function parseName(input: unknown) {
  if (isNonEmptyString(input)) return input.trim() // 收窄为 string
}
```

## infer 与递归条件类型 {#infer-and-conditional}

### infer 的原理与 infer extends

`infer` 只能在**条件类型 `extends ? :` 的真分支**中使用，作用是在模式匹配时**声明并捕获一个待推导的类型变量**。一个条件类型里可以有多个 `infer`：多个捕获位置处于同一位置结构时，TS 会取交集或并集（具体看逆变/协变位置，协变位置多个 infer 通常合并为联合类型）。TS 4.7+ 支持 `infer U extends Constraint` 直接给推导结果加约束，减少嵌套条件。

### 手写高频条件类型

- 取数组元素类型 `MyElementType<T> = T extends (infer U)[] ? U : never`
- 取元组首元素 `First<T extends unknown[]> = T extends [infer H, ...unknown[]] ? H : never`
- 实现 `Awaited`：递归解开嵌套 Promise。

```ts
type Elem<T> = T extends (infer U)[] ? U : never
type E1 = Elem<string[]> // string

type MyAwaited<T> = T extends Promise<infer U> ? MyAwaited<U> : T
type A1 = MyAwaited<Promise<Promise<string>>> // string

// 递归反转元组 + 参数元组拼接：注意 TS 对递归深度默认限制（约 50~1000 层尾递归优化）
type Reverse<T extends unknown[]> =
  T extends [infer First, ...infer Rest] ? [...Reverse<Rest>, First] : []

type R = Reverse<[1, 2, 3]> // [3, 2, 1]

// 手写 Flatten（拍平一层嵌套元组）
type Flatten<T extends unknown[]> = T extends [infer H, ...infer R]
  ? H extends unknown[] ? [...H, ...Flatten<R>] : [H, ...Flatten<R>]
  : []
```

## 模板字面量类型与键名重映射 {#template-literal-types}

模板字面量类型 `` `${A}_${B}` `` 能把字符串字面量、数字、boolean 拼接成新的字面量类型；和 `infer` 搭配就能做字符串切分、命名风格转换、路由参数类型提取。

### 手写 CamelCase / KebabCase

```ts
// 蛇形转驼峰：切出第一个下划线前后的两段，把剩余尾巴递归转换后再用 Capitalize 首字母大写
type CamelCase<S extends string> =
  S extends `${infer Head}_${infer Tail}`
    ? `${Lowercase<Head>}${Capitalize<CamelCase<Tail>>}`
    : S

type T1 = CamelCase<'user_name_info'> // 'userNameInfo'

// 驼峰转下划线：逐个字符切分（模板字面量中第一个 infer 默认最小匹配首字符），大写字母前插下划线
type SnakeCase<S extends string> =
  S extends `${infer Head}${infer Rest}`
    ? Head extends Lowercase<Head>
      ? `${Head}${SnakeCase<Rest>}`
      : `_${Lowercase<Head>}${SnakeCase<Rest>}`
    : S

type T2 = SnakeCase<'userNameInfo'> // 'user_name_info'
```

### Map Type `as` 键名重映射与过滤

在映射类型 `{ [K in keyof T as NewKey]: T[K] }` 中，`as` 子句能**改写键名**；如果让 `NewKey` 计算为 `never`，这个键就会被**过滤掉**，比 `Pick`/`Omit` 灵活得多。同时 `-readonly` / `-?` 可以去掉修饰符，`+?` 加上可选修饰符（`+` 可省略）。配合 `keyof` 与 `as const` 还能实现「根据值类型自动筛出某类字段名」。

```ts
// 过滤掉函数类型属性（常用于把 Model 类型转成纯数据 DTO）
type DataFields<T> = {
  [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]: T[K]
}

// 把接口所有字段加上 get 前缀并首字母大写
type Getters<T> = {
  [K in keyof T as K extends string ? `get${Capitalize<K>}` : never]-?: () => T[K]
}

interface UserModel {
  id: number
  name: string
  isAdmin: boolean
  save(): void // 函数属性
}

type Data = DataFields<UserModel> // { id: number; name: string; isAdmin: boolean }
type UGetters = Getters<UserModel>
// { getId: () => number; getName: () => string; getIsAdmin: () => boolean; getSave: () => () => void }

// 提取特定值类型的所有键：FilterKeys<UserModel, boolean> = 'isAdmin'
type FilterKeys<T, V> = {
  [K in keyof T]-?: T[K] extends V ? K : never
}[keyof T] // 索引访问联合类型把值收集成联合，所以包一层 [keyof T]
```

## 内置工具类型手写源码 {#utility-types-source}

面试手写工具类型不靠背，掌握三个原子积木即可全部推出来：**`keyof` 遍历键、`in` 映射、条件类型过滤**。以下源码可直接用于白板手写：

```ts
// 1. Partial：所有属性加 ?
type MyPartial<T> = { [P in keyof T]?: T[P] }

// 2. Required：所有属性去 ?（-? 同时去掉可选属性推导出的 undefined 噪音）
type MyRequired<T> = { [P in keyof T]-?: T[P] }

// 3. Pick：约束 K 必须是 keyof T 的子集
type MyPick<T, K extends keyof T> = { [P in K]: T[P] }

// 4. Omit：先用 Exclude 把 T 的键去掉指定 K，再 Pick
type MyExclude<T, U> = T extends U ? never : T
type MyOmit<T, K extends keyof any> = MyPick<T, MyExclude<keyof T, K>>
// 注：K 不一定都在 keyof T 里，所以约束用 keyof any（string | number | symbol）

// 5. Record：构造键集合 K 到值 V 的映射
type MyRecord<K extends keyof any, T> = { [P in K]: T }

// 6. Readonly 与 DeepReadonly
type MyReadonly<T> = { readonly [P in keyof T]: T[P] }

// 7. Parameters / ReturnType：通过函数参数逆变位置 infer 抓取参数元组与返回类型
type MyParameters<T extends (...args: never[]) => unknown> =
  T extends (...args: infer P) => unknown ? P : never

type MyReturnType<T extends (...args: never[]) => unknown> =
  T extends (...args: never[]) => infer R ? R : never

// 8. ConstructorParameters 与 InstanceType：抓构造器签名（abstract new ... 兼容抽象类）
type MyConstructorParameters<T extends abstract new (...args: never[]) => unknown> =
  T extends abstract new (...args: infer P) => unknown ? P : never

// 9. Extract：从联合类型 T 中筛出能赋给 U 的成员
type MyExtract<T, U> = T extends U ? T : never

// 10. NonNullable：剔除 null 与 undefined
type MyNonNullable<T> = T extends null | undefined ? never : T

// 11. 参数重载提取：最后一个签名生效规则
type Overloaded =
  | ((id: number) => string)
  | ((name: string) => number)

// 注意函数交叉 & 会让重载提取行为复杂化，简单场景直接提取最后签名：
type LastParam<T> = T extends (...args: infer A) => unknown ? A[number] : never
```

**为什么 `MyParameters` 抓的是参数元组**：函数类型 `(...args: P) => R` 里 `P` 本身就是元组 `[string, number]`，所以 `infer P` 直接得到完整元组而不是单个参数类型。同理 `InstanceType<T>` 用 `T extends abstract new (...args: never[]) => infer R ? R : never` 就能拿到类实例类型。

## API 请求泛型封装与统一响应解包 {#api-type-patterns}

### 从后端包装结构自动解包 `data`

后端统一返回 `{ code: number, message: string, data: T }`。在 Axios 拦截器里成功时直接 `return res.data`（剥掉 HTTP 外层），让 `request<T>` 直接返回 `Promise<T>`，调用方少写一层 `.data`；分页数据再套一层 `PageResult<T>` 泛型。

OpenAPI 工程实践：后端有 Swagger/OpenAPI 文档时，优先用 **`openapi-typescript`** 根据 `openapi.json` 生成精确的路径与 schema 类型（`paths['/users/{id}']['get']['responses'][200]`），杜绝手写 TS 与后端字段漂移。下面先写零依赖手写版泛型封装：

```ts
// 1. 通用包装与分页结构
interface ApiEnvelope<T> { code: number; message: string; data: T }
interface PageResult<T> { records: T[]; total: number; page: number; size: number }

// 2. 泛型请求器：业务方只传业务数据类型 T，自动推导 Promise<T>
async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers }
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${res.statusText}`)
  const body: unknown = await res.json() // json() 返回值不可信，先当 unknown

  // 类型收窄校验包装结构（严格项目可用 zod / valibot 做运行时 schema 校验）
  if (typeof body !== 'object' || body === null || !('code' in body) || !('data' in body)) {
    throw new Error('接口返回格式不符合统一包装规范')
  }
  const envelope = body as ApiEnvelope<T>
  if (envelope.code !== 0) throw new Error(`业务异常 ${envelope.code}: ${envelope.message}`)
  return envelope.data
}

// 3. 定义业务实体（Create/Update 用 Omit / Partial 自动派生，保持单一数据源）
interface PoiItem {
  id: number
  name: string
  lon: number
  lat: number
  createdAt: string
}
type PoiCreateDto = Omit<PoiItem, 'id' | 'createdAt'>
type PoiUpdateDto = Partial<PoiCreateDto>

// 4. 调用处获得完整 IDE 类型提示，无需手写 any 断言
async function loadPois(keyword: string) {
  const page = await request<PageResult<PoiItem>>(`/api/pois?keyword=${encodeURIComponent(keyword)}`)
  // page 自动推导为 PageResult<PoiItem>：下面 total 和 records[0]?.lon 都有类型保护
  return { list: page.records, count: page.total }
}

async function createPoi(dto: PoiCreateDto) {
  return request<PoiItem>('/api/pois', { method: 'POST', body: JSON.stringify(dto) })
}
```

**为什么建议用 zod 做边界校验**：TS 类型只在编译期存在，运行期 `fetch` 回来的 JSON 并不真的服从你传的 `<PageResult<PoiItem>>`。对外部不可信数据用 `z.object({...}).parse(raw)` 做运行时校验后，用 `z.infer<typeof schema>` **从 schema 反推 TS 类型**（Schema First），一份定义同时拿到运行时校验和编译期类型，彻底消除手写类型漂移。

## const 对象、enum 取舍与模块声明补充 {#const-enum-and-dts}

### `as const` 对象 vs `enum`

TS 的 `enum` 不是纯类型——它会生成一段真实的 IIFE 运行时代码注入产物（数字枚举还会生成反向映射 `{ 0: 'A', A: 0 }`），导致打包体积增加；开启 `isolatedModules` 时 `const enum` 跨文件内联还受限，因此 **TS 5 `erasableSyntaxOnly` 与许多现代团队规范直接推荐用 `as const` 对象替代 `enum`**。

```ts
// 推荐：纯 JS 对象，运行期就是普通对象，无额外 IIFE 开销，可erasableSyntaxOnly编译
export const LayerStatus = {
  Loading: 'loading',
  Ready: 'ready',
  Error: 'error'
} as const

// 一键同时得到「值」和「类型」（同名值与类型空间互不冲突）
export type LayerStatus = (typeof LayerStatus)[keyof typeof LayerStatus]
// 等价于 'loading' | 'ready' | 'error'

// 适用 enum 的唯一常见场景：需要 bit flags 位运算 flags = Flag.A | Flag.B 且团队接受运行时产物
```

### `declare module` 补充第三方类型与全局变量

1. **扩展第三方模块（Module Augmentation）**：文件顶部必须有一个顶层 `import`（让当前 `.d.ts` 被视为模块而不是全局脚本），然后用 `declare module 'xxx' { interface Foo { ... } }` 合并接口。
2. **给未提供类型的包写声明**：建 `types/xxx.d.ts`，用 `declare module 'some-untyped-lib' { ... }` 声明导出形状；只在文件里写 `declare module` 而没有 `export {}` 时它是在声明**环境模块**，注意不要在声明外部模块的 `.d.ts` 里意外混入全局脚本语法。
3. **扩展 `Window` 全局类型**：`Window` 是全局接口，用 `interface Window { __CESIUM_BASE_URL__?: string }` 声明合并，不要用 `(window as any)` 到处强转。

```ts
// env.d.ts / types/global.d.ts
export {} // 确保本文件是 ES 模块（存在顶层 import/export 时这是模块扩充而非环境声明）

declare global {
  interface Window {
    __APP_CONFIG__?: { apiBase: string; token?: string }
  }
}

// 为第三方库补充类型：声明合并接口
declare module 'some-map-lib' {
  interface MapOptions {
    maxZoom?: number // 补全库原类型漏掉的配置项
  }
}

// 完整给一个无类型模块写声明（可单独放 vendor.d.ts，不加 export {}）
// declare module 'untyped-vendor' {
//   export function init(opts: { url: string }): void
// }

declare module '*.glb' {
  const url: string
  export default url // 让 import url from './a.glb' 有类型提示
}
```

## tsconfig 严格选项与工程坑 {#tsconfig-strictness}

| 选项 | 作用与踩坑点 |
| --- | --- |
| `strict: true` | 开启严格家族总开关（含 `noImplicitAny`、`strictNullChecks`、`strictFunctionTypes` 等），现代新项目必开 |
| `noUncheckedIndexedAccess` | 索引签名/数组下标取值 `arr[i]` 自动加 `undefined`（类型变 `T \| undefined`）。**能根治大量线上越界 undefined 报错，但刚开启时老代码报错极多**，建议逐步推进配合 `.at(i)` 判空 |
| `exactOptionalPropertyTypes` | 区分「属性不存在」与「属性值为 undefined」：`{ a?: string }` 不再允许显式传 `{ a: undefined }`。坑：与后端 DTO 展开可选字段合并、`{ ...opts, a: undefined }` 场景冲突 |
| `paths` | TS 模块路径别名（如 `@/*` -> `./src/*`）。**只影响类型检查与编辑器跳转，不改写构建产物路径！** Vite 构建需在 `resolve.alias` 同步配置，或 Vite 8 开启 `resolve.tsconfigPaths: true`；Node 直接运行时需额外配置 |
| `isolatedModules` | 要求每个文件可独立转译（单文件剥离类型即可，如 esbuild/SWC/Oxc）。坑：**重导出类型必须写 `export type { Foo }`**，否则转译器不知道 `Foo` 是类型会保留无效 import；不能用 `const enum` 跨文件内联 |
| `verbatimModuleSyntax` | 保留你写的 `import`/`export` 原貌（`import type` 强制显式写出类型导入，普通 `import` 不会被 TS 自动擦除）。好处是与 ESM 运行时行为完全一致，消除循环引用与未使用导入歧义 |
| `moduleResolution` | 现代 bundler 项目选 `"bundler"`；Node ESM 选 `"nodenext"`；`node`（旧称 node10）已在 TS 6 废弃，不支持现代 package.json `exports` 字段 |

**泛型常见报错与约束**：写 `function getProp<T, K extends keyof T>(obj: T, key: K): T[K]` 时 `K extends keyof T` 既限制了 key 必须属于 T，又让返回值精确等于 `T[K]`（联合类型键对应值类型的并集）。慎用 `obj[key]` 上的 `as` 强转和 `@ts-ignore`——`@ts-ignore` 会在错误消失后依然压制未来报错，优先用 `@ts-expect-error`（问题修复后它会反过来提醒删除注释）。

## TypeScript 6/7 与原生编译器 tsgo 现状 {#ts6-ts7-tsgo}

截至 2026 年 12 月，TypeScript 工具链已经历两代演进，面试回答务必区分阶段，不要把过时传闻当新事实：

1. **TypeScript 5.x 到 6.0**：5.x 后期引入 `erasableSyntaxOnly`（只允许可被直接擦除的 TS 语法，禁 `enum`、参数属性 `constructor(private x)`、namespace 值等，便于 Node 22+ 原生 strip-types 直接运行 TS）。**TS 6.0 是最后一个基于 JavaScript 代码库（Strada）实现的主版本**（2026 年 2 月出 Beta、随后 GA），承担向 7.0 过渡职责：默认开启 `strict: true`、`module: esnext`、`noUncheckedSideEffectImports: true`、`types: []`（`@types` 不再默认全量自动包含，需要显式写 `"types": ["node"]`）；废弃并强报错旧选项 `baseUrl`、`moduleResolution: node10/classic`（改用 `bundler`/`nodenext`，`paths` 直接写相对项目根路径）、`target: es5`、`import ... assert {}`（改为 `with {}`）。
2. **tsgo 与 Project Corsa → TypeScript 7.0（已 GA）**：微软用 Go 语言原生移植编译器与语言服务，代号 **Project Corsa**，开发预览期通过 npm 包 `@typescript/native-preview` 提供 `tsgo` 可执行文件。**TypeScript 7.0 已于 2026 年 6 月正式发布**，npm 安装 `typescript` 主包即可获得原生二进制 `tsc`（7.x），官方基准全量构建提速 **8~12 倍**，支持多线程解析/类型检查与发射（`--checkers` 控制并行 worker 数、`--builders` 控制 Monorepo 项目引用并行数）。
3. **工程落地限制（重点）**：**TS 7.0 没有提供稳定的程序化编程 API**（官方计划 7.1 提供新 API）。因此依赖 `import ts from 'typescript'` 编译器 API 的工具——例如 `typescript-eslint`、Vue 的 `vue-tsc`/Volar 语言服务、MDX/Angular 模板类型检查——**目前仍需依赖 TypeScript 6.0**。微软官方给出的过渡方案是安装兼容包 `@typescript/typescript6`（提供 `tsc6` 和 6.0 API），通过 npm alias 并存：`"typescript": "npm:@typescript/typescript6@^6.0"` 做编辑器/API 支持，`"@typescript/native": "npm:typescript@^7.0"` 跑高速 CLI 全量检查。
4. **语言细节变化**：TS 7.0 模板字面量类型 `infer` 切分字符串改为按 Unicode 码点（Code Point）切分，emoji 如 `"😀abc"` 首字符推导为 `"😀"` 而不再是半个 UTF-16 代理项 `"\ud83d"`。

相关笔记：
- [前端工程化、构建工具链与微前端/Monorepo](/frontend/engineering-build)
- [Vue 3 底层进阶、编译优化与新特性](/frontend/vue-advanced)
