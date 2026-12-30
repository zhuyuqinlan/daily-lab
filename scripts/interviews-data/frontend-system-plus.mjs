// 前端 TS、工程化与浏览器/Vue 深水区进阶题库（2026 新事实版）
// 注意：答案模板字符串内所有反引号与 ${ 均已转义，代码块内避免嵌套反引号

export const sets = [
  {
    slug: 'frontend-ts-engineering-plus',
    title: '前端 TS 与工程化进阶八股',
    category: 'frontend-ai',
    description: '覆盖 TS 协变逆变与类型收窄、infer 与工具类型手写、模板字面量类型、tsconfig 严格项与 TS 7 原生编译器、pnpm 硬链接寻址、AST 与构建器对比、Tree Shaking、Vite 8 Rolldown、ESLint flat config、微前端模块联邦与 CSS 工程。',
    questions: [
      {
        id: 'fep-01',
        question: 'TypeScript 中协变（Covariance）、逆变（Contravariance）和双变（Bivariance）是什么？strictFunctionTypes 控制什么，为什么方法简写语法会有例外？',
        tags: ['TypeScript', '协变逆变', 'strictFunctionTypes', '类型安全'],
        difficulty: '进阶',
        answer: `### 参考答案
- **核心口诀：读出来的位置（返回值、只读属性）是协变；写进去的位置（函数参数）在严格模式下是逆变。**
- **协变**：子类型可以替代父类型，方向一致。\`Cat extends Animal\`，则 \`() => Cat\` 可以赋值给 \`() => Animal\`（返回猫的函数当然可以被当成返回动物的函数用）。
- **逆变**：方向相反。开启 \`strictFunctionTypes\` 后，独立函数类型 \`fn: (x: T) => void\` 的参数位置是逆变的——\`(a: Animal) => void\` 可以赋值给 \`(c: Cat) => void\`（能处理所有动物的函数必然能处理猫），反过来赋值会报错，否则编译通过却会在运行时把 \`Animal\` 传给内部调用 \`c.meow()\` 的函数导致崩溃。
- **双变（Bivariance）**：允许参数类型双向互赋（更宽松）。开启 \`strictFunctionTypes\` 后，TS **只对用方法简写语法声明的签名**（如 \`interface I { handle(x: Cat): void }\`）保留双变豁免，而属性箭头函数语法（\`handle: (x: Cat) => void\`）严格逆变。
- **为什么给方法留双变后门**：为了向后兼容 \`Array<T>\` 等标准库方法签名（如 \`forEach\`、\`map\` 的回调参数），避免升级 \`strict\` 后海量既有代码全报类型不兼容错。

### 原理剖析
逆变约束的数学本质是「安全替换（Liskov 替换原则）」：原位置需要一个能处理类型 X 的函数，你实际传入一个只能处理 X 子类的函数是不安全的；反之能处理 X 父类的函数则完全安全。JS 中数组原型方法设计时若严格按逆变检查 \`forEach(callback: (item: T) => void)\`，在开启严格检查早期会产生大量破坏性变更，因此 TS 编译器特意让方法声明简写保持双变。面试实战提醒：自己写严格类型安全的回调属性时优先用属性箭头写法 \`cb: (val: T) => void\` 而不是 \`cb(val: T): void\`。

### 代码示例
\`\`\`ts
class Animal { name = 'a' }
class Dog extends Animal { bark() {} }

// 1. 参数逆变：Animal 处理器可安全当作 Dog 处理器使用
let dogHandler: (d: Dog) => void
const animalHandler = (a: Animal) => console.log(a.name)
dogHandler = animalHandler // ✅ 合法
// animalHandler = dogHandler // ❌ strictFunctionTypes 下报错：Dog 处理器不能接收任意 Animal

// 2. 方法简写 vs 属性箭头：双变与逆变的分水岭
interface Methods {
  m1(x: Dog): void   // 方法简写：双变（兼容数组等旧定义）
  m2: (x: Dog) => void // 属性箭头：严格逆变
}

// 3. 读取位置协变：联合/子类型数组赋值
const dogs: Dog[] = [new Dog()]
const animals: Animal[] = dogs // 读元素协变安全（但数组本身支持 push，原生数组可变因此 TS 里数组整体协变存在已知不健全妥协）
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：协变逆变与类型收窄', link: '/frontend/ts-engineering#variance-and-narrowing' }
        ]
      },
      {
        id: 'fep-02',
        question: 'as const 与 satisfies 有什么区别？什么时候用 satisfies 而不是类型注解或断言？',
        tags: ['TypeScript', 'satisfies', 'as const', '类型推导'],
        difficulty: '高频',
        answer: `### 参考答案
- **\`const x: T = {...}\`（显式类型注解）**：会执行约束检查，但会把 \`x\` 的类型**拓宽成 T**（例如 \`{ mode: 'fast' }\` 注解为 \`{ mode: string }\` 后，\`typeof x.mode\` 只是 \`string\`，具体字面量 \`'fast'\` 丢了）。
- **\`as const\`（常量断言）**：**不校验目标接口约束**，只把字面量压到最窄只读形态（属性加 \`readonly\`、字符串/数字转字面量类型、数组转只读元组）。它不会报错提示你多写了一个目标接口不存在的字段，也不保证类型一定满足业务要求。
- **\`satisfies T\`**（TS 4.9+）：**同时做到两件事——既校验右侧表达式是否满足 T 的结构约束（多余属性、缺失属性、拼写错误都会报错），又保留表达式自身的精确推导类型（字面量不被拓宽成 string、具体键名集合不丢失）**。
- **什么时候用 satisfies**：定义「路由表/菜单配置/颜色字典/状态映射表」，既要强约束格式正确，又要从 \`keyof typeof config\` 提取精确的键名联合类型或从值里提取字面量联合类型时，是标准最佳实践。

### 原理剖析
TS 类型推导存在「字面量拓宽（Widening）」机制：默认情况下 \`const obj = { type: 'a' }\` 的属性 \`type\` 推导为 \`string\`（因为对象属性后续可能被重新赋值为其他字符串，TS 不能锁死字面量，除非用 readonly 或 as const）。\`satisfies\` 的巧妙之处在于利用目标类型的字面量上下文（Contextual Typing）和弱宽约束做了一次「按目标约束检查、按原表达式推导结果」的计算。注意 \`satisfies\` **不会修改运行时值**，编译后完全擦除。

### 代码示例
\`\`\`ts
type ThemeColor = 'red' | 'blue' | 'green'

// 1. 显式类型注解：键名被推宽成 string，Map 丢失具体键名信息
const c1: Record<string, ThemeColor> = { primary: 'red', danger: 'blue' }
// keyof typeof c1 是 string，无法提示 'primary'

// 2. satisfies：既校验值必须是 ThemeColor，又保留 primary/danger 精确键名
const c2 = { primary: 'red', danger: 'blue' } satisfies Record<string, ThemeColor>
type ThemeKey = keyof typeof c2 // 'primary' | 'danger' ✅
// const bad = { primary: 'yellow' } satisfies Record<string, ThemeColor> // ❌ 报错 yellow 不合法
// const extra = { primary: 'red', typoKey: 'blue' } satisfies Record<'primary', ThemeColor> // ❌ 多余属性检查报错

// 3. as const 与 satisfies 组合：想要 readonly 字面量 + 接口校验时一起写
const cfg = { mode: 'strict', retries: 3 } as const satisfies { mode: string; retries: number }
// typeof cfg.mode === 'strict'（readonly 字面量），同时校验了结构
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：const 断言与 satisfies 的区别', link: '/frontend/ts-engineering#type-system-core' }
        ]
      },
      {
        id: 'fep-03',
        question: '手写实现 Partial、Required、Pick、Omit、Record、Parameters 和 ReturnType 工具类型，并解释为什么 Omit 的 K 约束用 keyof any 而不是 keyof T？',
        tags: ['TypeScript', '手写题', '工具类型', 'infer'],
        difficulty: '高频',
        answer: `### 参考答案
全部内置工具类型都建立在三个原子上：**\`keyof\` 取键联合、\`in\` 映射遍历键、条件类型 \`T extends U ? A : B\` 做分发过滤**，外加 \`infer\` 在函数签名位置抓取类型参数。
- **\`Omit\` 的 K 为什么用 \`keyof any\`（即 \`string | number | symbol\`）而非 \`keyof T\`**：官方语义里 \`Omit<T, K>\` 的 K 允许包含「T 中不存在的键名」，用 \`Exclude<keyof T, K>\` 做减法自然把它忽略；如果把 K 约束为 \`keyof T\`，写 \`Omit<User, 'nonExistField'>\` 就会直接报错不灵活（但注意若团队希望严格防拼写错误，也可以收紧为 \`keyof T\`）。\`Pick\` 则不同——要从 T 里挑出字段，挑不存在的键毫无意义，所以约束 \`K extends keyof T\`。
- **\`Parameters\` 的参数必须限定函数类型** \`T extends (...args: never[]) => unknown\`：这样非函数类型在 TS 5 严格泛型约束下传进来直接提示约束不满足，而不是静默走到 else 分支。

### 原理剖析
条件类型在「裸泛型参数 T」作为左侧 \`extends\` 左侧时具有**分布式特性（Distributive Conditional Types）**：传入联合类型 \`A | B\` 会被拆成 \`T extends U\` 分别判断再合并结果。这就是 \`Exclude<T, U> = T extends U ? never : T\` 能把联合中符合 U 的成员剔除（剔除项 \`never\` 在联合里自动消失）的原因。写工具类型时还要留意可选属性 \`-?\`：\`Required<T>\` 不加 \`-?\` 时部分老 TS 场景下 \`undefined\` 残留，加 \`-?\` 会同时移除可选修饰符和隐含的 undefined。

### 代码示例
\`\`\`ts
type MyPartial<T> = { [K in keyof T]?: T[K] }
type MyRequired<T> = { [K in keyof T]-?: T[K] }
type MyReadonly<T> = { readonly [K in keyof T]: T[K] }

type MyPick<T, K extends keyof T> = { [K2 in K]: T[K2] }
type MyExclude<T, U> = T extends U ? never : T
type MyOmit<T, K extends keyof any> = MyPick<T, MyExclude<keyof T, K>>

type MyRecord<K extends keyof any, V> = { [K2 in K]: V }

type MyParameters<T extends (...args: never[]) => unknown> =
  T extends (...args: infer P) => unknown ? P : never

type MyReturnType<T extends (...args: never[]) => unknown> =
  T extends (...args: never[]) => infer R ? R : never

// 验证
interface User { id: number; name: string; age?: number }
type U1 = MyOmit<User, 'age'> // { id: number; name: string }
type U2 = MyRequired<User> // { id: number; name: string; age: number }
type P1 = MyParameters<(a: string, b: number) => boolean> // [a: string, b: number]
type R1 = MyReturnType<() => Promise<User>> // Promise<User>
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：内置工具类型手写源码', link: '/frontend/ts-engineering#utility-types-source' }
        ]
      },
      {
        id: 'fep-04',
        question: '手写模板字面量类型 CamelCase 把 snake_case 转 camelCase，并说明模板字面量中多个 infer 的匹配规则和键名重映射过滤的原理？',
        tags: ['TypeScript', '模板字面量', 'infer', 'CamelCase', '类型体操'],
        difficulty: '进阶',
        answer: `### 参考答案
- **CamelCase 手写思路**：检查字符串里是否含下划线 \`_\`，用 \`\${infer Head}_\${infer Tail}\` 切成「第一个下划线之前」和「之后剩下的字符串」两段；结果拼接为 \`Head\`（首段保持原样）+ \`Capitalize<...>\`（把递归处理完剩余尾巴后的结果首字母大写）再递归 \`CamelCase<Tail>\`。
- **多个 infer 的匹配规则**：在模板字面量类型中，TS 对模式里位于非末尾位置的 infer 采用**最小非贪婪匹配（尽量匹配最短的串）**，最后一个 infer 吃掉剩余全部。例如 \`\${infer A}\${infer B}\` 匹配 \`"abc"\` 时 A 是 \`"a"\`、B 是 \`"bc"\`；而在固定字面量边界（如 \`_\`、\`-\`）两侧时，首个 infer 匹配到最近的一个分隔符前。
- **键名重映射 \`as\` 过滤原理**：映射类型 \`{ [K in keyof T as Expr]: ... }\` 中，如果 \`Expr\` 求值为 \`never\`，TS 编译器直接跳过该属性的生成。利用这一点可以按值类型（\`T[K] extends (...) => any\`）筛掉函数属性，或把键名统一加前缀（如 \`get\${Capitalize<K>}\`）。

### 原理剖析
模板字面量类型本质是在类型层面模拟有限自动机字符串状态机：每次递归消耗掉一个字符或一段分隔符之前的子串，剩余字符串作为泛型参数传入下一次递归。TS 编译器内部对**尾递归位置**的条件类型做了尾调用消除优化（约支持上千层递归），因此把递归放在最外层返回位置（如 \`Tail\` 直接递归后再 \`Capitalize\`，或者 \`Flatten\` 递归展开）比层层套复杂索引访问更不容易触达「Type instantiation is excessively deep」报错。

### 代码示例
\`\`\`ts
type CamelCase<S extends string> =
  S extends \`\${infer Head}_\${infer Tail}\`
    ? \`\${Head}\${Capitalize<CamelCase<Tail>>}\`
    : S

type T1 = CamelCase<'user_name'> // 'userName'
type T2 = CamelCase<'get_user_info'> // 'getUserInfo'

// 驼峰转下划线（逐字符切分：首字符 infer 最小匹配为单字符）
type SnakeCase<S extends string> =
  S extends \`\${infer Head}\${infer Rest}\`
    ? Head extends Lowercase<Head>
      ? \`\${Head}\${SnakeCase<Rest>}\`
      : \`_\${Lowercase<Head>}\${SnakeCase<Rest>}\`
    : S

type T3 = SnakeCase<'userNameInfo'> // 'user_name_info'

// 键名重映射 as 实战：剔除函数属性 + 把布尔字段加上 is 前缀演示
type ExtractNonFn<T> = {
  [K in keyof T as T[K] extends (...args: never[]) => unknown ? never : K]: T[K]
}
interface Obj { id: number; save(): void }
type OnlyData = ExtractNonFn<Obj> // { id: number }
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：模板字面量类型与键名重映射', link: '/frontend/ts-engineering#template-literal-types' }
        ]
      },
      {
        id: 'fep-05',
        question: 'tsconfig 里 noUncheckedIndexedAccess、exactOptionalPropertyTypes、isolatedModules 和 verbatimModuleSyntax 分别解决什么问题？开启后有什么坑？',
        tags: ['TypeScript', 'tsconfig', '工程规范'],
        difficulty: '进阶',
        answer: `### 参考答案
- **\`noUncheckedIndexedAccess\`**：开启后通过**下标或字符串索引签名**取值（如 \`arr[0]\`、\`dict[key]\`）的返回类型会自动加上 \`| undefined\`（变成 \`T | undefined\`）。解决 TS 默认相信「数组下标和任意键一定存在」导致越界访问运行时 \`Cannot read properties of undefined\` 的问题。坑：对老项目存量代码报错极多；遍历数组推荐用 \`for (const item of arr)\` 或数组 \`.map()\` 避开。
- **\`exactOptionalPropertyTypes\`**：开启后严格区分**「属性缺省不传」**和**「显式传 undefined」**。接口写 \`{ name?: string }\` 只允许 \`{}\` 或 \`{ name: 'x' }\`，传 \`{ name: undefined }\` 会报错（除非类型显式写成 \`name?: string | undefined\`）。坑：写后端 DTO 展开合并、条件展开 \`...(val !== undefined ? { val } : {})\` 时比默认模式繁琐。
- **\`isolatedModules\`**：要求编译器**在不看其他文件的前提下就能独立转译单个文件**（esbuild、SWC、Oxc、Vite 开发模式都是这样工作的）。主要限制两条：① 重导出类型必须写 \`export type { Foo }\`，否则转译器剥离不掉对类型的导入导致运行时报模块找不到导出；② 禁用跨文件内联的 \`const enum\`。
- **\`verbatimModuleSyntax\`**：强制**按你书写的 import/export 语法原样保留或擦除**。普通 \`import { type A, B }\` 中只有标了 \`type\` 的会被删，\`import type\` 必须显式写；普通值导入即使没被用到也不会被 TS 自作主张删掉。好处：消除编译期擦除与运行时 ESM 模块求值行为不一致（如副作用导入、循环依赖）。坑：以前混用导入类型的写法会报 TS1484 提示加 \`type\` 修饰符。

### 原理剖析
Vite 开发环境用 esbuild/Oxc 转译 TS 时，每个文件是独立进入转译管线的——转译器没有全量类型信息，只能做语法层面的剥离。它判断 \`import { Foo } from './types'\` 是否该删掉，只看代码里有没有以「值」的方式用 \`Foo\`，如果通过 \`export { Foo }\` 转出，单文件视角根本不知道它是类型，于是会保留 re-export 语句引发浏览器运行时报错。这就是为什么现代 Vite 项目 tsconfig 推荐同时开启 \`isolatedModules: true\` 和 \`verbatimModuleSyntax: true\` 让 IDE 提前把问题全标红。

### 代码示例
\`\`\`ts
// tsconfig.json 推荐严格组合片段
// {
//   "compilerOptions": {
//     "strict": true,
//     "noUncheckedIndexedAccess": true,
//     "exactOptionalPropertyTypes": true,
//     "isolatedModules": true,
//     "verbatimModuleSyntax": true,
//     "moduleResolution": "bundler"
//   }
// }

// isolatedModules 下的正确重导出写法：
export type { UserInfo } from './types' // ✅ 显式 type，转译器直接删掉
// export { UserInfo } from './types'     // ❌ isolatedModules 报错

// verbatimModuleSyntax 下：
import type { UserInfo } from './types' // ✅ 纯类型导入，编译后 100% 擦除
import { apiClient, type PageQuery } from './api' // ✅ 混合导入显式区分值与类型
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：tsconfig 严格选项与工程坑', link: '/frontend/ts-engineering#tsconfig-strictness' }
        ]
      },
      {
        id: 'fep-06',
        question: '介绍一下 TypeScript 6 与 TypeScript 7（tsgo / Project Corsa）的关系与现状？迁移到 TS 7 有哪些坑？',
        tags: ['TypeScript 7', 'tsgo', 'Corsa', '2026生态'],
        difficulty: '进阶',
        answer: `### 参考答案
- **演进关系**：TS 5.x 是经典的 JavaScript 实现编译器（代号 Strada）后期的版本线；**TypeScript 6.0 是最后一个基于 JavaScript 代码库发布的主版本**（2026 年推出，负责为 7.0 铺路并调整默认配置）；**TypeScript 7.0 是用 Go 语言原生重写的编译器与语言服务（Project Corsa，开发期命令行工具叫 tsgo，预览包为 \`@typescript/native-preview\`），已于 2026 年 6 月正式 GA**，现在 npm 安装 \`typescript\` 主包拿到的 \`tsc\` 就是原生 7.x 二进制。
- **为什么快 10 倍**：不是语言规则变了，而是「Go 原生机器码运行速度 + 共享内存多线程并行解析、类型检查与代码发射 + 高效内存表示」，官方基准全量构建提速 **8~12 倍**（如 VS Code 全量编译从约 125s 降到 10s 左右），默认约 4 个类型检查 worker，可用 \`--checkers\`（类型检查并行度）和 \`--builders\`（Monorepo 项目引用并行度）调优。
- **迁移坑点（重点）**：
  1. **TS 7.0 暂无稳定程序化编程 API**（官方计划 7.1 提供新 API）：所有依赖 \`import ts from 'typescript'\` 调编译器 API 的工具（\`typescript-eslint\`、Vue 的 \`vue-tsc\`/Volar、Angular 模板类型检查）暂时仍需依赖 TS 6.0。官方提供 \`@typescript/typescript6\` 包（暴露 \`tsc6\` 命令）让两者并存。
  2. **配置默认值继承 6.0 并变硬错误**：\`strict\` 默认 \`true\`、\`types\` 默认 \`[]\`（不再自动把所有 \`@types/*\` 注入全局，需在 tsconfig 显式写 \`"types": ["node"]\`）、\`noUncheckedSideEffectImports\` 默认 \`true\`；\`baseUrl\` 废弃（\`paths\` 直接写相对项目根目录路径）、\`moduleResolution: node10/classic\`、\`target: es5\` 移除（需用 \`nodenext\` 或 \`bundler\`）。

### 原理剖析
JS 实现的旧编译器受限于单线程事件循环、动态对象字典查找开销和 GC 停顿，大型项目全量类型检查动辄两三分钟且内存占用大。Go 原生移植采用与原版几乎一致的类型检查逻辑（忠实移植而非重新设计类型系统），保证 6.0 能编译通过的代码 7.0 结果一致（含 \`stableTypeOrdering\` 稳定类型顺序）。另外 7.0 对模板字面量类型做了人性化修正：按 Unicode 码点而非 UTF-16 代理对切分字符串，emoji 不再被切成半个字符。

### 代码示例
\`\`\`bash
# 纯 ts 项目直接使用 TS 7 高速类型检查
pnpm add -D typescript
npx tsc -b --checkers 4

# 依赖 typescript-eslint 等编译器 API 的项目：官方推荐 alias 并存方案
# package.json devDependencies 配置示例：
# {
#   "devDependencies": {
#     "typescript": "npm:@typescript/typescript6@^6.0.2",
#     "@typescript/native": "npm:typescript@^7.0.2"
#   }
# }
# 此时 npx tsc 走 7.0，而 eslint 等工具继续 import typescript 拿到 6.0 API；VS Code 用官方 TS 7 扩展或暂时切回 6.0 语言服务。
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：TypeScript 6/7 与原生编译器 tsgo 现状', link: '/frontend/ts-engineering#ts6-ts7-tsgo' }
        ]
      },
      {
        id: 'fep-07',
        question: 'pnpm 是如何解决幽灵依赖和依赖版本冲突的？硬链接（hard link）和符号链接（symlink）在 node_modules 里分别起什么作用？',
        tags: ['pnpm', '包管理器', 'Monorepo', '幽灵依赖'],
        difficulty: '高频',
        answer: `### 参考答案
- **硬链接（Hard Link）**：多个文件路径指向**磁盘上同一份数据 inode**。pnpm 把下载解压后的包文件统一按**内容哈希**存放在全局 store（如 \`~/.local/share/pnpm/store\`）里，项目里的真实包目录（\`node_modules/.pnpm/lodash@4.17.21/node_modules/lodash\`）里的每个文件都是**指向全局 store 对应文件的硬链接**——同一份文件在 10 个项目里用也只占一份磁盘空间，读写如同本地文件无需路径跳转解析，删除某个项目链接也不影响其他项目。
- **符号链接（Symlink，软链接）**：相当于「快捷方式」，记录目标路径字符串，指向目录位置。pnpm 的 \`node_modules\` **顶层只放 package.json 里声明过的直接依赖的符号链接**（指向 \`.pnpm\` 下对应目录）；包与包之间的相互依赖也在 \`.pnpm/<pkg>@<version>/node_modules/\` 内用符号链接组织。
- **为什么根治幽灵依赖**：Node 的 \`require/import\` 解析一个包时，会从当前文件目录逐级向上找 \`node_modules/<包名>\`。在 npm 扁平提升模式下，间接依赖 \`lodash\` 可能被平铺到项目顶层 \`node_modules/lodash\`，业务源码偷偷 import 也能成功。而在 pnpm 下，顶层 \`node_modules\` **根本没有未声明包的符号链接**，它们被严格隔离在 \`.pnpm\` 深层目录里，未声明就 import 直接报模块找不到。

### 原理剖析
\`.pnpm\` 里的目录命名不是简单的包名，而是包含了完整的**依赖解析快照哈希**（例如 \`element-plus@2.9.0_vue@3.5.13\`），同一个 \`element-plus\` 如果解析到不同 peerDependencies（比如搭配不同版本 Vue）会对应不同的物理目录符号链接组合，从而天然隔离「peer 依赖串版本」问题。硬链接的限制是**不能跨磁盘分区/文件系统**——如果项目代码在 D 盘而全局 store 在 C 盘，硬链接无法建立，pnpm 会自动检测降级为复制（也可通过 \`pnpm store path\` 或配置把 store 放到同盘提升效率）。

### 代码示例
\`\`\`bash
# 在 pnpm 项目中查看目录真实链接情况
ls -la node_modules
# 输出示意（只有直接依赖出现在顶层）：
# vue -> .pnpm/vue@3.5.13_typescript@5.8.3/node_modules/vue
# .pnpm 内部结构：
# .pnpm/vue@3.5.13/node_modules/vue/          (包文件硬链接到全局 store)
# .pnpm/vue@3.5.13/node_modules/@vue/runtime-dom  -> ../../@vue+runtime-dom.../node_modules/@vue/runtime-dom

# workspace 常见配置与使用
# pnpm-workspace.yaml:
# packages:
#   - 'packages/*'
#   - 'apps/*'
# package.json 内部包依赖："@my/shared": "workspace:*"
# 跨包执行构建（先执行被依赖包）：
pnpm --filter "@my/web..." build
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：包管理器深入与 pnpm 寻址原理', link: '/frontend/engineering-build#package-managers' }
        ]
      },
      {
        id: 'fep-08',
        question: 'AST 编译流程是什么？Babel、SWC、esbuild、Rollup 和 Rolldown 有什么核心区别？为什么 Vite 8 要用 Rolldown 替代 esbuild + Rollup？',
        tags: ['构建原理', 'AST', 'Vite 8', 'Rolldown'],
        difficulty: '高频',
        answer: `### 参考答案
- **AST 编译三阶段**：① **Parse（解析）**：词法分析把代码字符串切成 Token，语法分析按文法组装成抽象语法树（AST），TS/JSX 靠扩展 AST 节点解析；② **Transform（转换）**：用 Visitor 模式深度优先遍历 AST，对特定节点做增删改（如剥离 TS 类型注解、把 JSX 转为 \`jsx()\` 调用、语法降级）——Babel 插件生态正建立在这套标准 Visitor 上；③ **Codegen（代码生成）**：把变换后的 AST 重新打印成字符串代码，并同步生成 Source Map 记录新旧行列映射供线上报错还原源码位置。
- **构建工具对比**：Babel 用 JS 写，插件生态最丰富但单线程慢；SWC（Rust）和 esbuild（Go）用原生语言写，转译与打包极快，esbuild 擅长预构建合并 CJS 碎模块与剥 TS 类型但高级打包优化较弱；Rollup（JS）基于 ESM 静态分析 Tree Shaking 最彻底，产物干净适合打库；**Rolldown（Rust）**由 VoidZero 打造，兼容 Rollup 插件 API 并内建 **Oxc**（Rust 编写的 parser/transformer/linter 底层库）提供高性能解析转换与语义分析。
- **Vite 8 为什么用 Rolldown 统一**：**Vite 8 已于 2026 年 3 月 12 日发布正式稳定版**。Vite 2~7 开发用 esbuild（预构建+转译）、生产用 Rollup（打包摇树），两套解析器、两套插件管线、两套 CommonJS 互操作规则，导致经典顽疾「**dev 正常 build 白屏**」且维护成本翻倍。Rolldown 用同一套 Rust 引擎同时接管开发依赖预构建与生产打包，官方基准比 Rollup 快 **10~30 倍**（如 Linear 生产构建从 46s 降到 6s），并解锁全量打包开发模式（Full Bundle Mode）等新架构。

### 原理剖析
Rolldown 的架构优势是**消除 AST 跨语言序列化损耗**与统一语义层：旧架构里 JS 插件要解析 AST 往往需要 Babel/Acorn 再解析一遍，而 Rolldown 底层用 Rust 的 Oxc 解析一次，通过 Native MagicString 与 Raw AST transfer 尽量减少 Rust 和 JS 插件间传递大对象的开销，并利用 Oxc 语义分析辅助 Tree Shaking。同时它保留了 Rollup 的插件钩子约定，让现有生态迁移成本可控。

### 代码示例
\`\`\`js
// AST 节点结构直观示例：源码 const total = price * count
const astNode = {
  type: 'VariableDeclaration',
  declarations: [{
    type: 'VariableDeclarator',
    id: { type: 'Identifier', name: 'total' },
    init: {
      type: 'BinaryExpression',
      operator: '*',
      left: { type: 'Identifier', name: 'price' },
      right: { type: 'Identifier', name: 'count' }
    }
  }]
}

// Vite 8 迁移配置要点：旧 build.rollupOptions 和 esbuild 配置由兼容层自动转换，
// 新项目推荐直接写 rolldownOptions 与 oxc 选项；Node 要求 20.19+ 或 22.12+。
export default {
  build: {
    rolldownOptions: {
      output: { /* 高级分块 advancedChunks 或兼容 manualChunks */ }
    }
  },
  resolve: {
    tsconfigPaths: true // Vite 8 原生支持开关（默认 false，开启有轻微性能成本）
  }
}
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：Vite 8 与 Rolldown 统一构建原理', link: '/frontend/engineering-build#vite8-rolldown' },
          { text: '阅读：构建底层与构建器对比', link: '/frontend/engineering-build#build-pipeline' }
        ]
      },
      {
        id: 'fep-09',
        question: 'Tree Shaking 的原理和生效条件是什么？sideEffects 字段为什么会导致 CSS 丢失？如何做合理的分包？',
        tags: ['Tree Shaking', 'sideEffects', 'Code Splitting', '打包优化'],
        difficulty: '高频',
        answer: `### 参考答案
- **Tree Shaking 原理与条件**：依赖 **ES Module 静态语法**（顶层 \`import\`/\`export\`、字面量模块路径）在编译前确定模块的导入导出图，标记出「从入口可达且被实际引用」的导出，把未被引用的导出代码从产物中剔除。CommonJS 的 \`require()\` 支持运行时动态拼接路径和条件分支 \`if (env) require('a')\`，难以静态确定，因此 CJS 库几乎摇不动。
- **副作用（Side Effect）决定能不能删**：即使某个导出的函数没被调用，打包器也不敢随便删整个模块文件——因为文件顶层可能有副作用代码（如 \`window.polyfill = ...\`、注册全局组件、执行 CSS 样式注入）。当 \`package.json\` 写了 \`"sideEffects": false\`，等于向打包器承诺「本包所有文件都没有副作用」，只要文件的导出没被用到就整个删掉。
- **为什么 CSS 会丢**：业务或组件库里写 \`import './button.css'\` 是**纯副作用导入**——没有任何命名导出被引用！如果标了 \`"sideEffects": false\`，打包器认为这个文件没导出被使用、又无 JS 副作用，直接连模块带 CSS 一起摇掉。**正确写法**：\`"sideEffects": ["**/*.css", "**/*.less", "**/*.vue"]\`。
- **分包策略**：原则「按变更频率分缓存、按路由懒加载延迟下载」。用路由级动态 \`import()\` 把非首屏页面切成异步 chunk；用 \`manualChunks\`（Vite 8 中写 \`rolldownOptions.output.manualChunks\` 或兼容旧 \`rollupOptions\`）把很少变动的 \`vue\`/\`vue-router\`/\`pinia\` 合成 vendor 长缓存包，把超大体积的 \`cesium\` 单独拆包。避免无意义过度拆分产生大量几 KB 小碎包增加 HTTP 请求开销，更不要为了「分包」全量引入 Element Plus 再拆 vendor（总量没变）。

### 原理剖析
Rollup/Rolldown 对语句做副作用分析时，会对纯函数调用加 \`/*#__PURE__*/\` 注释提示（例如 \`const x = /*#__PURE__*/ computed(...) \` 若 x 未被使用可安全删除调用）。打包成 CommonJS 的 \`lodash\` 内部通过对象属性挂载导出函数，静态分析很难证明修改原型或属性遍历没有副作用；而 \`lodash-es\` 使用独立文件 ESM 命名导出，摇树效率极佳，所以业务应优先使用 \`lodash-es\` 或深路径按需导入。

### 代码示例
\`\`\`json
// package.json 保护样式副作用的正确配置
{
  "type": "module",
  "sideEffects": ["**/*.css", "**/*.scss", "*.vue"]
}
\`\`\`

\`\`\`ts
// vite.config.ts：按变更频率分包示意（Vite 8 支持 rolldownOptions 并兼容 manualChunks）
export default {
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/vue') || id.includes('node_modules/pinia')) return 'vendor-vue'
          if (id.includes('node_modules/cesium')) return 'vendor-cesium'
        }
      }
    }
  }
}
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：Tree Shaking、分包与环境变量安全', link: '/frontend/engineering-build#treeshaking-splitting' }
        ]
      },
      {
        id: 'fep-10',
        question: 'ESLint 9 Flat Config（eslint.config.js）相比旧版 .eslintrc 有什么变化？Oxlint、Prettier、Husky/lint-staged、changesets 在团队规范链中各管什么？',
        tags: ['ESLint', 'Oxlint', '代码规范', 'changesets'],
        difficulty: '进阶',
        answer: `### 参考答案
- **ESLint Flat Config 核心变化**：① **配置格式统一为 JS 模块数组**（根目录 \`eslint.config.js\` 默认导出数组），废弃旧版 \`.eslintrc.{js,json,yml}\` 加 \`.eslintignore\` 的多文件组合（忽略规则也写进数组对象的 \`ignores\` 字段）；② **插件显式 import 成对象**放进配置的 \`plugins\` 字段，不再通过字符串名称隐式去 \`node_modules\` 搜索；③ **没有隐式级联目录继承**：所有配置按数组顺序依次合并，后面的规则覆盖前面的同名规则，不同文件类型通过 \`files: ['**/*.vue']\` 精确限定作用域。
- **Oxlint vs ESLint**：Oxlint 是 Oxc 团队用 Rust 编写的超高速 linter，在大型仓库比 ESLint 快几十到上百倍，覆盖大部分常见 JS/TS/Vue 基础质量规则；短板是部分深度类型感知规则与冷门插件规则不如 ESLint 全。常见组合是 CI/pre-commit 用 Oxlint 秒级兜底 + ESLint 处理框架专属或复杂规则；格式化交给 **Prettier**（只管排版不管逻辑 bug），同时用 \`eslint-config-prettier\` 关掉 ESLint 的格式类冲突规则防两个工具打架。
- **Git 提交卡点链路**：**Husky** 负责把 Git hooks（如 \`pre-commit\`、\`commit-msg\`）脚本装进项目仓库（新克隆 \`pnpm install\` 后自动生效）；**lint-staged** 在 pre-commit 里只对**本次 git add 暂存区的文件**跑 eslint --fix / prettier（避免全仓库跑几分钟，未暂存改动不被误改）；**commitlint** 在 commit-msg 钩子校验提交信息符合 **Conventional Commits**（\`feat:\`、\`fix:\`、\`perf:\`、\`chore(scope): xxx\`），便于自动生成 CHANGELOG。
- **changesets 管什么**：Monorepo 多包发版版本号管理。开发者每次改包跑 \`pnpm changeset\` 生成一个描述「改了哪几个包、升 patch/minor/major、变更说明」的 \`.changeset/xxx.md\` 文件一起提交；合并到主干后由 CI 汇总所有 changeset 自动统一升级各包版本号、同步更新依赖这些内部包的版本引用、生成 CHANGELOG 并发布 npm。

### 原理剖析
旧版 \`.eslintrc\` 的 \`extends\`、\`overrides\`、\`root\`、目录嵌套合并和字符串插件 resolve 顺序非常复杂，排查「这条规则到底被谁覆盖了」经常要开 \`--print-config\` 调试。Flat Config 把模型降维成纯 JS 数组的顺序展开合并，配置逻辑就是普通 JS 代码（可以 \`map\`、条件展开、直接 import 其他配置包），确定性强且执行性能更好。

### 代码示例
\`\`\`js
// eslint.config.js —— ESLint 9 扁平配置示例
import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import pluginVue from 'eslint-plugin-vue'

export default tseslint.config(
  { ignores: ['**/dist/**', '**/node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...pluginVue.configs['flat/recommended'],
  {
    files: ['**/*.vue'],
    languageOptions: { parserOptions: { parser: tseslint.parser } }
  },
  {
    files: ['src/**/*.{ts,vue}'],
    rules: { '@typescript-eslint/no-explicit-any': 'warn' }
  }
)
\`\`\`

\`\`\`json
// package.json：lint-staged 最小配置
{
  "scripts": { "prepare": "husky" },
  "lint-staged": {
    "*.{js,ts,vue}": ["eslint --fix", "prettier --write"]
  }
}
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：质量与规范工具链', link: '/frontend/engineering-build#code-quality' }
        ]
      },
      {
        id: 'fep-11',
        question: '微前端中 qiankun 的沙箱隔离和 Module Federation（模块联邦）有什么区别？shared singleton 配错会发生什么？什么时候不该用微前端？',
        tags: ['微前端', 'qiankun', 'Module Federation', '模块联邦'],
        difficulty: '进阶',
        answer: `### 参考答案
- **定位不同**：qiankun 属于**应用级集成框架**（基于 single-spa），核心是「一个基座壳应用按路由动态挂载/卸载多个独立构建部署的子应用」，重点是生命周期调度与运行时隔离；Module Federation（模块联邦）是**构建/运行时模块级共享方案**——任何一个应用都能把自己的组件、页面或工具模块通过 \`exposes\` 暴露出去，别的应用通过 \`remotes\` 像 import 本地模块一样在运行时按需加载它，弱化甚至不需要中心基座。
- **qiankun 沙箱与样式隔离**：JS 沙箱默认用 \`proxySandbox\`——用 \`Proxy\` 代理 window，子应用写全局变量只写进代理对象的虚拟缓存里，不污染真实 window（老的 snapshot 快照沙箱靠卸载时恢复 diff，性能差且不支持多实例）。样式隔离默认加作用域前缀（\`experimentalStyleIsolation\`），但对挂到 \`document.body\` 的弹窗（Dialog/Tooltip）和全局 CSS 重置无效；开启 Shadow DOM 严格隔离（\`strictStyleIsolation\`）又会带来第三方 UI 库弹窗挂载位置和样式穿透问题。
- **模块联邦 shared singleton 配错的后果**：如果主应用和远程子应用**各自打包了一份 Vue 且没配 shared**，页面中同时存在两套 Vue 运行时——provide/inject 跨应用失效、Pinia store 出现两份互不感知、Router 路由状态分裂、响应式 ref 跨实例失效。如果配了 \`shared: { vue: { singleton: true, requiredVersion: '^3.5.0' } }\` 强制共用单例，但某子应用用了超出共享范围的特性或版本要求不兼容（strictVersion 为 true 时直接报错或回退加载两份），就会出现「远程组件渲染崩溃或 hooks 调用上下文错乱（invalid hook call / inject 找不到实例）」。
- **什么时候不该上微前端**：单团队、人员少于 10 人、技术栈统一 Vue3、只是业务模块多——直接 **Monorepo（pnpm workspace）拆内部包 + 单 SPA 模块化** 简单得多。微前端只在「多团队独立交付发布、历史多技术栈并存、巨型组织需要故障隔离与独立灰度」时收益大于复杂度（通信、公共依赖版本治理、样式污染、登录态同步、联调成本都很高）。

### 原理剖析
qiankun 的 Proxy 沙箱本质是「拦截子应用对全局属性的读写，重定向到一张私有 lookup 表」，但它拦不住所有副作用——子应用往 \`document.head\` 动态插入的 \`<style>\` 标签、挂到 \`body\` 的 DOM、启动的全局 MutationObserver，卸载时都需要额外清理（qiankun 会尝试清理部分动态样式节点但侵入式脚本残留仍需自己处理）。模块联邦则在运行时维护一张「共享依赖协商表」：先看本地/宿主有没有满足版本范围且标记了 singleton 的实例，有就复用并跳过下载远程包内的重复依赖代码，因此能显著减少多包重复打包体积。

### 代码示例
\`\`\`ts
// 模块联邦典型 shared 配置（Host 与 Remote 对应配置，vue 强制单例）
export const federationConfig = {
  name: 'portal_host',
  remotes: {
    mapApp: 'https://map.example.com/mf-manifest.json' // 或 remoteEntry.js 地址
  },
  shared: {
    vue: { singleton: true, requiredVersion: '^3.5.0' },
    'vue-router': { singleton: true, requiredVersion: '^4.5.0' },
    pinia: { singleton: true, requiredVersion: '^2.3.0' }
  }
}
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：微前端与模块联邦', link: '/frontend/engineering-build#micro-frontend' }
        ]
      },
      {
        id: 'fep-12',
        question: 'Tailwind CSS v4 相比 v3 和 UnoCSS 有哪些变化？什么是 CSS 层叠层 @layer 和容器查询？怎么实现流式响应式尺寸？',
        tags: ['CSS工程', 'Tailwind CSS v4', '容器查询', 'clamp'],
        difficulty: '进阶',
        answer: `### 参考答案
- **Tailwind CSS v4 核心变化**：① **引擎重写为 Oxide（Rust）**：扫描源码文本提取完整候选类名速度极快（微秒级），配置方式从以 \`tailwind.config.js\` 为主转向 **CSS-first**——直接在 CSS 文件写 \`@import "tailwindcss";\` 用 CSS 原生引入，用 \`@theme { --color-brand: #0ea5e9; }\` 定义设计令牌（自动生成对应原子类 \`bg-brand\`），通过 \`@source\` 显式指定扫描源。② **天然结合原生 CSS Cascade Layers（\`@layer\`）和现代 CSS 特性**组织 theme/base/utilities，减少预处理器依赖。和 UnoCSS 对比：Tailwind 是事实标准原子类体系，生态插件与心智成熟；UnoCSS 主打**即时按需生成、高度可编程的规则引擎**（支持 attributify 属性化写法 \`flex="..."\`、变体分组 \`<div class="hover:(bg-gray-400 font-medium)">"\`），适合追求极致定制与极简产物的团队。
- **Tailwind 动态类名坑**：扫描器是**纯字符串文本扫描**，不执行 JS！源码写 \`text-\${color}-500\` 时，源码里根本不存在 \`text-red-500\` 完整字符串，生产构建不会生成这条样式。必须写完整类名或建立显式映射表（\`{ red: 'text-red-500', blue: 'text-blue-500' }[color]\`）/ safelist。
- **CSS @layer（层叠层）**：显式声明样式层级优先级顺序（如 \`@layer reset, vendor, utilities;\`），**高层里的低权重选择器也能覆盖低层里的高权重选择器**，摆脱为了覆盖第三方组件库样式狂加 \`!important\` 或嵌套 \`.a .b .c\` 的恶性循环；未放进任何 layer 的普通样式默认优先级高于所有 layer 内样式。
- **容器查询（Container Queries）与 \`clamp()\`**：媒体查询 \`@media\` 只能看浏览器视口宽度；\`@container\` 让组件根据**自己所在父容器的宽度**自适应（父容器设 \`container-type: inline-size\`），同一个卡片放主区域宽栏显示横排、塞进侧栏自动变竖排。\`clamp(min, preferred, max)\` 实现平滑流式尺寸（如字号/间距在最小值和最大值之间随视口连续缩放），减少硬编码断点跳变。

### 原理剖析
传统 CSS 优先级由「来源重要性 → 层叠层 → 选择器特异性（权重）→ 源码出现顺序」决定。其中「层叠层」排在「选择器权重」**前面**，意味着 utilities 层里一个单类 \`.mt-4\`（权重 0,1,0）可以稳赢 components/vendor 层里的 \`.card .title.mt-4\`（权重 0,3,0）——这正是 Tailwind v4 利用 \`@layer\` 让用户写的原子类可以稳定覆盖组件库样式的底层原理。

### 代码示例
\`\`\`css
/* styles.css —— Tailwind CSS v4 CSS-first 与层叠层、容器查询示例 */
@import "tailwindcss";

@theme {
  --color-brand: oklch(0.6 0.2 250); /* 定义品牌色令牌，自动可用 bg-brand / text-brand */
}

@layer vendor, custom-overrides; /* 先声明顺序：custom-overrides 优先级高于 vendor */

@layer custom-overrides {
  /* 单类低权重就能覆盖低层里的高权重第三方类名 */
  .map-dialog { border-radius: 12px; }
}

.card-wrapper {
  container-type: inline-size; /* 声明为行内尺寸查询容器 */
  width: 100%;
}
.card-title {
  font-size: clamp(14px, 2cqi + 10px, 22px); /* cqi 是容器内联尺寸 1% 单位，也可用 vw */
}
@container (max-width: 420px) {
  .card-layout { flex-direction: column; } /* 父容器窄于 420px 时自动纵向排列，与屏幕宽度无关 */
}
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：CSS 工程进阶', link: '/frontend/engineering-build#css-engineering' }
        ]
      }
    ]
  },
  {
    slug: 'frontend-browser-vue-plus',
    title: '浏览器渲染、内存安全与 Vue 深水区八股',
    category: 'frontend-ai',
    description: '覆盖合成层与 Layout Thrashing、V8 分代 GC 与内存泄漏堆快照排查、XSS/CSRF/CSP/Token 存储权衡、CORS 预检条件、SSR Hydration 注水、Vue Block Tree 与 LIS Diff、Vue 3.5 响应式重构、watch 竞态取消、Cesium Proxy 坑与 Vue 3.6 Vapor Mode。',
    questions: [
      {
        id: 'fbv-01',
        question: '为什么 CSS 动画用 transform 和 opacity 比改 top/width 流畅得多？合成层（Layer）提升有什么坑？什么是 Layout Thrashing？',
        tags: ['浏览器渲染', '合成层', '回流重绘', '性能优化'],
        difficulty: '高频',
        answer: `### 参考答案
- **渲染流水线分层对比**：改 \`top\`、\`width\`、\`margin\` 属于几何属性变更，会触发完整链路 **Layout（重排）→ Paint（重绘）→ Raster（光栅化）→ Composite（合成）**，全部发生在主线程且波及父/子/兄弟节点重新计算位置；改 \`color\`、\`background-color\` 不触发重排但触发**重绘与重新光栅化**；而改 \`transform\` 和 \`opacity\` 在元素**已被提升为独立合成层**的前提下，**只需要合成器线程在 GPU 上对已栅格化好的图层纹理做矩阵位移或透明度混合（Composite 阶段），完全不重排、不重绘，甚至不占用主线程**——所以主线程 JS 卡顿时合成器 transform 动画仍能流畅播放。
- **合成层提升的坑（内存与层爆炸）**：合成层不是免费的，每个独立图层都要在 GPU 分配独立纹理缓冲，一张全屏图层约 8MB 显存。坑有三个：① 滥用 \`will-change: transform\` 或 \`translateZ(0)\` 给列表几百个元素强开层导致**GPU 内存耗尽掉帧甚至移动端页面崩溃**；② 「层重叠挤压」：给一个高层元素建了合成层，它底下与它重叠的兄弟元素为了不被错误遮挡可能被浏览器一并提升为独立合成层，引发连锁建层；③ 把 \`will-change\` 永久留在页面上不清理。**最佳实践：只在动画开始前短暂加 will-change，动画结束移除；transform 位移用 \`translate\` 代替改 \`top/left\`**。
- **Layout Thrashing（布局抖动/强制同步布局）**：浏览器本来会把多次样式修改合并到帧末只算一次布局；但如果代码「**写 DOM 样式 → 立刻读几何属性（offsetWidth/getBoundingClientRect）→ 再写 → 再读**」，每次读都迫使浏览器立即把脏布局算完，一帧内触发几十上百次强制同步重排。**解法：读写分离，先一次性读完所有几何数据，再集中写 DOM**。

### 原理剖析
GPU 合成的本质是纹理位图变换：元素的光栅化像素已经存成一张纹理贴在显存里，改变位置只是更新顶点变换矩阵（Model Matrix），GPU 拥有数千个并行核心处理这类仿射变换和 Alpha 混合几乎是零压力的。而 Layout 是 CPU 上的递归约束求解（文档流、弹性盒、网格计算尺寸与换行），DOM 节点越多 Layout 越贵。另外 \`getComputedStyle\` 读取涉及布局的属性同样会强制刷新样式和布局，不要以为只有 \`offsetWidth\` 才会触发。

### 代码示例
\`\`\`js
// ❌ Layout Thrashing：写-读交替导致每轮循环强制一次同步 Layout
boxes.forEach((box) => {
  box.style.width = '100px'
  console.log(box.offsetWidth) // 读：浏览器被迫立即重排才能算出准确宽度
})

// ✅ 读写分离：批量读后集中写，最多只触发一次布局
const widths = boxes.map(() => 100) // 纯计算
boxes.forEach((box, i) => { box.style.width = widths[i] + 'px' })

// ✅ 动画结束后清理 will-change，释放显存
const card = document.querySelector('.card')
card.style.willChange = 'transform'
card.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(200px)' }], { duration: 300 })
  .finished.then(() => { card.style.willChange = 'auto' })
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：渲染引擎与合成器深水区', link: '/frontend/browser-sec-ssr#rendering-and-compositor' }
        ]
      },
      {
        id: 'fbv-02',
        question: 'V8 新生代和老生代的垃圾回收算法分别是什么？循环引用会不会导致内存泄漏？列出 4 种经典前端内存泄漏场景和 WeakMap/FinalizationRegistry 的区别。',
        tags: ['V8', '垃圾回收', '内存泄漏', 'WeakMap'],
        difficulty: '高频',
        answer: `### 参考答案
- **新生代 Scavenge（半空间复制算法）**：新生代分大小相等的 **From（活动）**和 **To（空闲）**两个半空间。Minor GC 时只遍历 From 中的**存活对象复制到 To**（紧凑排列消除碎片），幸存达到一定年龄（或 To 放不下）的对象晋升到老生代，最后原 From 直接整块清空，两者身份互换。优点：存活对象少时极快；缺点：牺牲一半空间利用率，只适合放短生命周期对象。
- **老生代 Mark-Sweep + Mark-Compact**：采用**可达性分析**（从 GC Roots：window、当前调用栈局部变量、闭包上下文、DOM 引用出发标记可达对象）清除不可达对象，再对碎片多的区域做压缩搬移（Compaction）保持连续空间。为减少 Stop-The-World 卡顿，现代 V8 结合**三色标记 + 写屏障 + 增量标记 + Orinoco 并发标记清理**把大量工作放到后台线程。
- **循环引用会不会泄漏**：**不会（仅因循环引用本身）**。现代 V8 用可达性分析判断垃圾，A 引用 B、B 引用 A 但**没有任何根节点能到达它们**时，整体不可达直接一起回收（只有当年上古 IE 用引用计数算法才会因循环引用泄漏）。
- **四大经典内存泄漏场景**：① **未解绑的全局事件监听/定时器**（window resize 闭包拽住组件实例）；② **闭包意外保留大对象**（同一上下文的大 ArrayBuffer 被小函数闭包 Context 拽住）；③ **Detached DOM**（DOM 已从文档移除但全局数组/Map 还引用着节点）；④ **Map/对象缓存无限增长无淘汰**（key 越堆越多从不清理，需用 LRU/TTL 或 WeakMap）。
- **Weak 家族区别**：\`WeakMap\` 对 **key 弱引用、对 value 强引用**（若 value 里又引用了 key 自身，key 照样回收不了），不可遍历无 size；\`WeakRef\` 用 \`.deref()\` 单独弱引用一个对象（保证当前同步 Job 内拿到后不被立刻回收）；\`FinalizationRegistry\` 在对象被 GC 后**异步不确定时机**回调清理钩子——**执行时机无保证，页面关闭时可能根本不跑，绝不能依赖它做关键资源释放**。

### 原理剖析
新生代复制算法的时间复杂度只与「存活对象数量」成正比，而新生代的对象 90% 以上在一次 Minor GC 时就死了，所以复制代价极低。老生代则相反，存活对象多，用复制算法每次搬移所有老对象太贵，所以用「标记 + 清除/压缩」。排查泄漏时要在 Chrome DevTools Memory 面板**每次拍快照前先手动点垃圾桶图标 Collect garbage**，再拍两张快照用 **Comparison 视图按 Delta/Size Delta 排序**，顺着 Retainers 引用链找到最顶端的 Root 引用来源。

### 代码示例
\`\`\`ts
// 1. 防事件监听与 DOM 泄漏的现代标准写法：用 AbortSignal 一键解绑
const controller = new AbortController()
window.addEventListener('resize', onResize, { signal: controller.signal })
window.addEventListener('keydown', onKey, { signal: controller.signal })
// 组件卸载时执行一句即可把所有绑了该 signal 的监听一次性移除
onUnmounted(() => controller.abort())

// 2. WeakMap 对 value 强引用导致「假弱引用泄漏」示例
const domToMeta = new WeakMap<HTMLElement, { el: HTMLElement }>()
const div = document.createElement('div')
// ❌ 错误：value 里又引用了 key（div），value 被 WeakMap 强引用，这条链保住了 div 无法回收！
domToMeta.set(div, { el: div })
// ✅ 正确：value 存纯数据，不要反向引用 DOM key
domToMeta.set(div, { label: '纯元数据', role: 'marker' } as any)
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：V8 内存管理与垃圾回收', link: '/frontend/browser-sec-ssr#v8-memory-gc' }
        ]
      },
      {
        id: 'fbv-03',
        question: '存储型、反射型、DOM 型 XSS 有什么区别？CSP nonce 是如何防 XSS 的？DOMPurify 和 Trusted Types 起什么作用？',
        tags: ['XSS', 'CSP', 'DOMPurify', 'Trusted Types', '前端安全'],
        difficulty: '高频',
        answer: `### 参考答案
- **三类 XSS 区别**：
  - **存储型**：恶意脚本持久化存进后端数据库（评论、昵称、富文本正文），所有访问该内容的用户都会执行，**传播范围最广危害最大**。
  - **反射型**：恶意脚本作为参数放在 URL 里（如 \`?q=<script>...</script>\`），后端未转义直接拼进响应 HTML 返回，需诱骗用户点击链接触发，不存数据库。
  - **DOM 型**：**不经过后端拼 HTML**，纯前端 JS 把不可信输入（\`location.hash\`、\`location.search\`）直接传给危险 Sink（\`innerHTML\`、\`v-html\`、\`document.write\`、\`eval\`）导致脚本执行。
- **CSP 与 nonce 防 XSS 原理**：服务端通过 HTTP 响应头下发 \`Content-Security-Policy: default-src 'self'; script-src 'self' 'nonce-随机串'; object-src 'none'; base-uri 'self'\`。**nonce 机制**：后端每次请求响应生成一个**一次性随机密码学串**（如 \`x7k9p2\`）放进 CSP 头，同时服务端模板给自己合法的 \`<script nonce="x7k9p2">\` 标签打上这个 nonce 属性。浏览器执行内联脚本前核对标签 nonce 是否在白名单内——攻击者通过 XSS 注入的 \`<script>偷cookie</script>\` 没有正确 nonce 直接拒绝执行；攻击者也无法从 DOM 里读到 nonce 值（浏览器会将 DOM 读取到的 nonce 属性值置为空字符串隐藏）再伪造。注意：① nonce 每次响应必须重新生成不能写死；② 有 nonce 时 \`'unsafe-inline'\` 被浏览器忽略；③ **nonce 只作用于 \`<script>\` 标签，HTML 上的 \`onclick="..."\` 内联事件属性照样被 CSP 拦截**，代码里事件应统一用 \`addEventListener\`。另外配 \`base-uri 'self'\` 防注入 \`<base href>\` 劫持相对脚本地址。
- **DOMPurify**：专门防 XSS 的富文本 HTML 白名单消毒库。自己写正则删 \`<script>\` 极其脆弱（大小写混写、属性斜杠分隔、HTML 实体编码都能绕过）；DOMPurify 先按浏览器 DOM 规范解析成 DOM 树，再按白名单标签/属性剔除 \`on*\` 事件、\`javascript:\` 协议和危险标签（如 \`svg/onload\`、\`iframe\` 默认禁）。
- **Trusted Types（可信类型）**：CSP 配 \`require-trusted-types-for 'script'\` 后，浏览器强制规定**给 innerHTML 等危险注入点赋普通字符串直接抛错**，只能赋由 \`trustedTypes.createPolicy('policy', { createHTML: s => DOMPurify.sanitize(s) })\` 创建的受信策略返回的对象——把「必须经过消毒函数」变成浏览器层强制约束，连第三方组件库乱用 innerHTML 都堵死。配合 Cookie 设 \`HttpOnly\` 还能保证即使万一 XSS 发生，脚本也偷不走 Cookie 里的 SessionId。

### 原理剖析
CSP 是**纵深防御**手段而非替代输出转义的万能药：它依赖服务端模板渲染时正确给合法 script 标签写入 nonce（如果页面渲染逻辑本身允许用户输入改写模板属性或注入非 script 的 meta/iframe 标签，仍需 \`object-src 'none'\`、\`frame-src\` 等指令配合）。Trusted Types 的价值在于把应用里成百上千处 DOM 写入点收口到少数几个 Policy 中，审计 XSS 风险时只需审查 Policy 实现而不必全文搜 \`innerHTML\`。

### 代码示例
\`\`\`ts
import DOMPurify from 'dompurify'

// 1. 富文本安全渲染：白名单仅允许排版标签和链接安全属性，href 只允许 http/https
const cleanHtml = DOMPurify.sanitize(userHtml, {
  ALLOWED_TAGS: ['p', 'strong', 'em', 'a', 'ul', 'li'],
  ALLOWED_ATTR: ['href'],
  ALLOWED_URI_REGEXP: /^(?:https?:|mailto:)/i
})
container.innerHTML = cleanHtml

// 2. Trusted Types 策略示例（配合 CSP: require-trusted-types-for 'script'）
const policy = window.trustedTypes?.createPolicy('default-sanitize', {
  createHTML: (input: string) => DOMPurify.sanitize(input)
})
if (policy) {
  container.innerHTML = policy.createHTML(userHtml) // 赋 TrustedHTML 对象被浏览器放行
}
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：XSS 三类细分与纵深防御', link: '/frontend/browser-sec-ssr#web-security-deep' }
        ]
      },
      {
        id: 'fbv-04',
        question: 'CSRF 和 XSS 的本质区别是什么？HttpOnly Cookie 能防住 CSRF 吗？Token 存 localStorage 还是 Cookie 更安全？CORS 什么时候会发 OPTIONS 预检？',
        tags: ['CSRF', 'Cookie', 'Token存储', 'CORS'],
        difficulty: '高频',
        answer: `### 参考答案
- **CSRF 与 XSS 本质区别**：**XSS 是在目标站里执行攻击者的脚本**（脚本运行在目标站同源环境内，能读 localStorage、读接口响应，不受同源策略限制）；**CSRF 是在攻击者的网站里诱导浏览器向目标站盲发一个请求**，利用的是「浏览器发请求会自动携带目标站 Cookie」的机制。攻击者**读不到响应体**（受同源策略限制），但只要「动作做了」就达到目的（如转账、改绑邮箱）。XSS 是「代码执行权被夺」，CSRF 是「身份 Cookie 被借刀」。
- **HttpOnly 能不能防 CSRF**：**不能！** \`HttpOnly\` 只是禁止 JS 用 \`document.cookie\` 读到这个 Cookie 值，但浏览器在跨站向目标站发 form/img/fetch 请求时**照样自动把 HttpOnly Cookie 放进请求头里带过去**。防 CSRF 靠：Cookie 设 \`SameSite=Lax\`（现代浏览器默认，拦截跨站 POST form 和 \`<img>\`，允许外链点进来 GET 导航携带）或 \`Strict\`、后端校验自定义头 \`X-CSRF-Token\`、校验 \`Origin\`/\`Referer\`。
- **Token 存 localStorage vs Cookie 真实权衡**：存 localStorage 需要 JS 手动放进 \`Authorization: Bearer xxx\` 头发送——**天然防传统 CSRF**（外站读不到本域 localStorage 也拼不出带 token 的请求头），但**一旦 XSS 发生，脚本直接 \`localStorage.getItem('token')\` 把 token 偷传去攻击者服务器，用户异地被长期登录冒用**。存 HttpOnly Cookie 则**防 XSS 偷 token 值**，但面临 CSRF 需配 SameSite + CSRF Token。工程折中：短期 Access Token 放内存（或 localStorage）+ Refresh Token 放 \`HttpOnly; Secure; SameSite=Strict\` Cookie 仅开放专用刷新端点并配 CSRF 防护，核心永远是先防 XSS。
- **CORS OPTIONS 预检精确触发条件**：跨源请求只要不是「简单请求」就会先发 \`OPTIONS\` 预检。简单请求必须**同时满足**：① 方法仅为 \`GET\`/\`HEAD\`/\`POST\`；② 手动添加的请求头仅限 CORS 白名单头（\`Accept\`、\`Accept-Language\`、\`Content-Language\`、\`Content-Type\` 等少数几个）——**加任何 \`Authorization\` 或自定义 \`X-*\` 头必触发预检**；③ POST 的 \`Content-Type\` 只能是 \`application/x-www-form-urlencoded\`、\`multipart/form-data\`、\`text/plain\` 之一——**Axios 默认发 JSON（\`application/json\`）必触发预检**。跨域带 Cookie 时响应 \`Access-Control-Allow-Origin\` 不能是 \`*\` 且需 \`Access-Control-Allow-Credentials: true\`。

### 原理剖析
CSRF Token 为什么比单靠 Referer 检查可靠：Referer 可被部分隐私策略或极端浏览器配置省略，而自定义请求头 \`X-CSRF-Token\` 在外站用 \`<form>\` 根本构造不出来；外站想用 \`fetch\` 加自定义头，浏览器会先发 OPTIONS 预检询问目标站允不允许这个自定义头，目标站 CORS 配置不放行外站 Origin 预检即失败，真实请求根本不会发出（Fetch 规范保证非简单请求预检不过不发真实报文）。注意对于满足简单请求条件的跨站 POST form，浏览器是**先直接发真实请求、等响应回来再检查 CORS 头决定让不让 JS 读响应**——这也是为什么 CSRF 攻击能用表单盲发成功而 CORS 拦不住它的根本原因！

### 代码示例
\`\`\`http
# 1. 跨域携带 Cookie 时后端必须返回的安全响应头组合
Access-Control-Allow-Origin: https://app.example.com
Access-Control-Allow-Credentials: true
Access-Control-Allow-Methods: GET, POST, PUT, DELETE
Access-Control-Allow-Headers: Content-Type, Authorization, X-CSRF-Token
Access-Control-Expose-Headers: Content-Disposition
Access-Control-Max-Age: 86400
Set-Cookie: refresh_token=xxx; HttpOnly; Secure; SameSite=Strict; Path=/api/auth/refresh
\`\`\`

\`\`\`ts
// 2. 前端读取需后端 Expose 的自定义响应头（下载文件拿文件名）
const res = await fetch('https://api.example.com/export', { credentials: 'include' })
const disposition = res.headers.get('Content-Disposition') // 无 Expose-Headers 时这里读到 null！
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：CSRF 攻击条件与 XSS 区别、CORS 预检', link: '/frontend/browser-sec-ssr#web-security-deep' }
        ]
      },
      {
        id: 'fbv-05',
        question: 'SSR 的完整流程是什么？什么是 Hydration（注水）？常见的 Hydration Mismatch（注水不匹配）原因和解决方案有哪些？对比 CSR/SSG/SSR/ISR 适用场景。',
        tags: ['SSR', 'Hydration', 'Nuxt 4', '渲染模式'],
        difficulty: '进阶',
        answer: `### 参考答案
- **SSR 两阶段完整流程**：① **服务端渲染阶段**：Node 服务端根据请求 URL 匹配路由组件并预取异步数据，执行 Vue 的 \`renderToString\`（或流式 \`renderToNodeStream\`）渲染出完整 HTML 字符串塞进页面 \`<div id="app">\` 内，同时把预取的数据序列化注入内联脚本（如 \`window.__INITIAL_STATE__\` / Nuxt 的 \`__NUXT_DATA__\`）返回给浏览器——此时用户**首屏立即看到内容但点击还没反应**；② **客户端注水阶段（Hydration）**：浏览器加载 JS bundle 执行 \`createSSRApp(App).mount('#app')\`，**在服务端已有的真实 DOM 上**重建组件实例树、绑定事件监听、恢复响应式状态与生命周期，让页面变得可交互，且不需要重新 innerHTML 重排一遍。
- **Hydration Mismatch（注水不匹配）四大常见原因与解决**：
  1. **两端渲染值不一致**：模板直接写 \`{{ Date.now() }}\`、\`{{ Math.random() }}\` 或不同时区时间格式化 → 服务端和客户端首次执行结果不同。解决：固定值由服务端数据给，客户端专属值放 \`onMounted\` 里赋值更新，或用 Vue \`useId()\` 保证两端一致 ID。
  2. **顶层直接访问浏览器对象**：在 setup 顶层或模板表达式里用 \`window.innerWidth\`、\`localStorage\` → 服务端抛 \`window is not defined\` 或客户端条件分支结果不同。解决：放 \`onMounted\` 或 \`import.meta.client\` 判断内。
  3. **非法 HTML 嵌套被浏览器解析器自动修正**：如 \`<p>\` 内放 \`<div>\`、\`<table>\` 直接放 \`<div>\`、\`<p>\` 套 \`<p>\` → 服务端生成的字符串 HTML 和浏览器解析出的 DOM 结构不一致。解决：严格遵守 HTML 嵌套规范（段落内只放行内元素）。
  4. **纯客户端渲染组件未隔离**：用 \`<ClientOnly>\` 组件包裹只在客户端工作的模块（三维地球、依赖 window 的富文本编辑器），让服务端和客户端首屏都渲染一致的 fallback 占位。
- **渲染模式对比**：**CSR**（客户端渲染，首屏慢 SEO 弱，服务端最轻，适合后台/GIS 三维工作台）；**SSG**（构建时生成纯静态 HTML，最快最 SEO，内容不变才适合如文档博客）；**SSR**（每次请求服务端实时渲染，首屏快 SEO 好数据新，但服务端 CPU 开销大，适合电商详情/新闻门户）；**ISR**（静态生成 + 设置过期时间后台异步重生成缓存，兼顾 SSG 速度与准实时，适合商品页资讯聚合）。另外 **Astro Islands（群岛架构）**默认输出零 JS 纯 HTML，只对标记的局部交互「岛屿」组件下发 JS 注水，适合内容型站点追求极致首屏性能。

### 原理剖析
SSR 里服务端渲染出的 HTML 相当于提前算好的「视觉快照」，注水则是把「交互大脑」接回这具躯体。如果客户端首次 render 生成的 vnode 树跟 DOM 对不上，Vue 无法安全复用节点（随便乱复用可能把错误文本保留下来），就会放弃增量对齐退化为客户端重新挂载渲染，触发可见闪烁并丢失用户已经输入的表单内容。Nuxt 中 **\`useFetch\` vs \`$fetch\`** 关键区别也在 SSR 数据流：\`useFetch\` 把服务端请求结果序列化进 payload 传给客户端复用且支持相同 key 并发去重，避免注水时再重复请求一次相同接口；\`$fetch\` 只做纯请求适合事件回调手动提交。

### 代码示例
\`\`\`vue
<!-- Nuxt 4 页面：SSR 友好写法示例（useFetch 复用预取数据 + ClientOnly 隔离纯客户端组件） -->
<script setup lang="ts">
const route = useRoute()
// SSR 阶段拉取并写入 payload，客户端 hydrate 不再重复请求相同数据
const { data: poi, pending } = await useFetch('/api/pois/' + route.params.id, {
  key: 'poi-' + route.params.id
})

useHead(() => ({
  title: poi.value?.name ? poi.value.name + ' - 详情' : '加载中'
}))

const isMounted = ref(false)
onMounted(() => { isMounted.value = true }) // 需要客户端时间的场景在挂载后赋值，避免 mismatch
</script>

<template>
  <article v-if="poi">
    <h1>{{ poi.name }}</h1>
    <ClientOnly fallback-tag="div" fallback="地图加载中...">
      <ThreeMapViewer :lon="poi.lon" :lat="poi.lat" />
    </ClientOnly>
    <p v-if="isMounted">当前时间：{{ new Date().toLocaleTimeString() }}</p>
  </article>
</template>
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：渲染模式与 Hydration 注水机制', link: '/frontend/browser-sec-ssr#rendering-modes-ssr' }
        ]
      },
      {
        id: 'fbv-06',
        question: 'Vue 3 编译时做了哪些优化（patchFlag、hoistStatic、Block Tree）？为什么 Vue 更新比传统虚拟 DOM 更快，和 React 对比有什么优势？',
        tags: ['Vue3', '编译优化', 'Block Tree', 'patchFlag'],
        difficulty: '高频',
        answer: `### 参考答案
Vue 3 在**编译模板阶段就把「哪些东西会变」分析好并写进渲染函数**，运行时不再盲人摸象全量比对，主要靠三大机制：
1. **Patch Flag（动态节点标记）**：编译器给含动态绑定的元素打上位掩码标记（如文本动态 \`TEXT=1\`、class 动态 \`CLASS=2\`、动态属性 \`PROPS=32\`）。同时收集 \`dynamicProps\` 数组列出具体哪几个 prop 是动态的。运行时 patch 时**只看标记位数**：只标了 TEXT 就只更新 \`textContent\`，完全不去比对 id、style 等其他属性。
2. **静态提升（\`hoistStatic\`）**：把没有任何动态绑定的静态 vnode 对象**提升到 render 函数外部**在模块加载时只创建一次。组件重渲染时这些节点直接复用旧引用——diff 第一步检查 \`oldVNode === newVNode\` 为 true **直接整棵子树跳过**。
3. **Block Tree（块级树 / dynamicChildren）**：含动态根或 \`v-if\`/\`v-for\` 结构的模板节点被编译为一个 **Block**，并在编译时把所有后代里的动态节点**拍平收集进一个一维数组 \`dynamicChildren\`**。组件更新时**不需要按模板树形层级逐层递归比对静态节点**，而是**直接 for 循环遍历这个只包含动态节点的扁平数组**逐个 patch。树里有 1000 个静态标签只有 3 个动态插值时，更新就只处理那 3 个节点。
- **与 React 对比优势**：React 函数组件状态更新默认会重新执行组件函数生成整棵新 JSX（vnode）树并全量递归 diff，除非开发者手动用 \`React.memo\` / \`useMemo\` / \`useCallback\` 做记忆化剪枝（心智负担和误用成本高）；Vue 把「静态剪枝与依赖追踪」自动化前置到了编译器和响应式系统，不需要开发者手写 memo 就能跳过静态子树，且响应式 effect 精确知道组件依赖了哪些数据。

### 原理剖析
Vue 3.2+ 的 Block 机制在生成 vnode 时通过 \`openBlock()\` 开启上下文，内部 \`createElementVNode\` 遇到带 patchFlag 的节点就 push 到当前 Block 的 \`dynamicChildren\` 数组里（若遇到子 Block 则作为子块引用存入）。更新 Block 时直接遍历 \`oldVNode.dynamicChildren\` 与 \`newVNode.dynamicChildren\` **一一对应按位置 patch**（因为静态节点增删如 v-if/v-for 本身会改变 Block 结构，外层结构指令已被编译成独立的 Block 边界处理），省掉了传统 keyed diff 里的大量同层比较开销。

### 代码示例
\`\`\`vue
<!-- 模板示例 -->
<template>
  <div class="dashboard">
    <header class="title">系统概览（纯静态）</header>
    <ul class="static-list"><li>静态项A</li><li>静态项B</li></ul>
    <p>当前在线人数：{{ onlineCount }}</p>
    <button :disabled="isFull">扩容</button>
  </div>
</template>

<!-- 编译成 Block 后的核心结构（简化示意）：
  - header 和 ul 被 hoistStatic 提升为模块常量，引用永不变 diff 直接跳过
  - 根 div 成为 Block，dynamicChildren = [文本为 onlineCount 的 p 节点, 带动态 disabled 的 button 节点]
  - 更新时只遍历 dynamicChildren 这 2 个元素！
-->
<script setup lang="ts">
import { ref } from 'vue'
const onlineCount = ref(120)
const isFull = ref(false)
</script>
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：编译器三阶段与 Block Tree', link: '/frontend/vue-advanced#compiler-and-block-tree' }
        ]
      },
      {
        id: 'fbv-07',
        question: 'Vue 3 带 key 的列表 Diff 完整流程是什么？为什么用 LIS（最长递增子序列）？index 当 key 为什么会有问题？',
        tags: ['Vue3', 'Diff算法', 'LIS', 'key'],
        difficulty: '高频',
        answer: `### 参考答案
- **为什么 key 很重要**：key 是 vnode 的身份标识，Vue 据此判断「新节点和旧节点是不是同一个东西，能否复用 DOM」。**用数组 \`index\` 当下标 key 的经典事故**：在列表**头部插入**一项时，新第一项拿到旧第一项的 index=0，Vue 认为 key 相同复用了旧组件 DOM 和内部状态，只改 text/props，导致**原本属于第 1 行 input 框里用户手输的值/选中状态串到了新插入的那一行**，并且所有节点都要跟着改内容失去复用意义。必须用**业务稳定唯一 ID** 做 key（如 \`item.id\`）。
- **带 key Diff 四步（\`patchKeyedChildren\`）**：
  1. **同步头部**：从新数组头开始比，key 相同则 patch 复用指针右移，遇到不同停止。
  2. **同步尾部**：从新数组尾往前比，key 相同 patch 复用指针左移，遇到不同停止。
  3. **处理剩余单边**：如果旧数组已经走完、新数组还有剩余 → 把新增节点**挂载**到正确位置（锚点前）；如果新数组走完旧数组还有剩余 → **卸载**多余旧节点。大多数增删操作到这一步就结束了，效率极高。
  4. **处理中间未知区（乱序区）**：为剩余新节点建立 \`key -> 新下标\` 的 Map；遍历旧剩余节点去新 Map 找对应新下标：找不到说明被删了直接卸载；找到则记录进 \`newIndexToOldIndexMap\`（长度等于新剩余节点数，位置是新顺序，值是旧下标，0/-1 初始化表示新挂载）。随后**对 old 在新下标中的映射序列求 LIS**：LIS 中的旧下标在新序列里本来就是递增的（相对顺序没变），**这些节点原地不动**，只需**倒序遍历新序列把不在 LIS 里的节点用 \`insertBefore\` 移动到稳定锚点前**。
- **为什么用 LIS**：它从数学上保证了**最少移动次数 = 新剩余节点总数 - LIS 长度**，且移动总数远小于把乱序节点全部重排。算法上用「贪心维护最小末尾数组 + 二分查找 + pre 前驱数组回溯」把求 LIS 的复杂度从朴素动态规划 O(n²) 降到 **O(n log n)**。遍历和移动时用倒序从后往前做是因为每次插入的锚点（后一个已确定正确位置的 DOM 节点）已经稳定就位，移动当前节点到它前面永远不会插错位置。

### 原理剖析
举例：旧列表 key 顺序 \`[A, B, C, D]\`，新列表变成 \`[B, D, A, C]\`。经过双端同步（首尾都不匹配）进入中间处理，按新顺序 \`[B, D, A, C]\` 对应的旧下标分别是 \`[1, 3, 0, 2]\`（假设 B 是旧下标1、D 是旧下标3、A 是旧下标0、C 是旧下标2）。这个映射序列 \`[1, 3, 0, 2]\` 的最长递增子序列是 \`[1, 3]\`（对应 B 和 D），于是 B、D 不动，只把 A 插到 B 前、再把 C 插到 D 后（倒序处理先放 C 再放 A），只动 2 次 DOM 就完成了重排；若不用 LIS 可能移动 3~4 次。对于持有 iframe、复杂 Canvas 或 WebGL 上下文的 DOM 节点，**少一次 DOM 移动就少一次重排重绘与状态丢失风险**。

### 代码示例
\`\`\`ts
// 用 Vue 思路演示 newIndexToOldIndexMap 的移动策略（简化示意）
// 新 key 顺序: [B, D, A, C]，对应旧下标序列: [1, 3, 0, 2]，LIS 对应的数组索引位置为 [0, 1]（值 1 和 3 递增）
const mapped = [1, 3, 0, 2]
// LIS 稳定不动的是 mapped 索引 0（B）和索引 1（D）
// 倒序从后往前处理不在 LIS 里的位置：
// 位置 3（C，不在 LIS）移动到当前锚点之后/对应新位置；位置 2（A，不在 LIS）移动到 B 前面
// 最终顺序精确变为 [B, D, A, C] 且移动次数 = 4 - 2 = 2 次达到最小值

// 二分查找维护递增尾巴（LIS 核心片段）
function longestIncreasingLength(nums: number[]): number {
  const tails: number[] = []
  for (const n of nums) {
    let lo = 0, hi = tails.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (tails[mid] < n) lo = mid + 1
      else hi = mid
    }
    tails[lo] = n
  }
  return tails.length // nums = [1, 3, 0, 2] 时返回 2
}
console.log(longestIncreasingLength([1, 3, 0, 2])) // 2
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：Diff 算法与 LIS 最小移动', link: '/frontend/vue-advanced#diff-and-lis' }
        ]
      },
      {
        id: 'fbv-08',
        question: 'Vue 3.5 对响应式系统做了哪些底层重构？为什么能降低约 56% 内存并提升性能？props 解构在 3.5 有什么变化？',
        tags: ['Vue 3.5', '响应式原理', 'Props解构', '版本计数'],
        difficulty: '进阶',
        answer: `### 参考答案
Vue 3.5 对响应式系统底层做了一次彻底重构（尤雨溪团队在 2024 年发布的 3.5 版本核心亮点之一），官方实测**内存占用降低约 56%**、大型响应式更新性能显著提升。核心三点：
1. **链表式双向依赖追踪（Link 节点双向链表）**：旧版每个属性维护一个 \`Dep\`（内部包 \`Set\` 存 effect），每个 effect 也保存一堆依赖集合引用（双向 Set 结构）。每次重新收集或清理依赖都要做大量 Set 的遍历、删除和新建，且每个属性、每个 effect 都要创建多个 Set 对象占内存。3.5 引入极轻量的 **\`Link\` 节点对象**：一条链（\`nextSub\`/\`prevSub\`）把订阅**同一个属性**的所有 effect 串起来，另一条链（\`nextDep\`/\`prevDep\`）把**同一个 effect 订阅的**所有属性串起来。清理和重连依赖只需改前后指针（O(1) 指针操作），几乎不产生临时 Set 垃圾，GC 压力大幅下降。
2. **版本计数（Version Counting）取代盲目脏检查递归**：每个依赖 \`Dep\` 维护一个 \`version\` 整数（值真正改变才 \`version++\`），每条 \`Link\` 记录上次同步时的版本号。更新传播时通过比较版本号快速判断上游依赖**自上次同步后有没有真的变**——不需要为了确认上游 computed 脏没脏就去立即递归执行一遍上游 computed getter（避免了「父 computed 重算但返回值没变，下游子组件还是白重渲染一遍」的无效渲染），也避免了深层 computed 链的全量递归脏检查开销。
3. **Props 解构稳定响应式（Reactive Props Destructure 正式化）**：Vue 3.5 之前 \`const { foo } = defineProps({ foo: String })\` 解构出的 \`foo\` 只是普通局部常量快照，解构瞬间失去响应式，必须用 \`toRefs\` 或 \`props.foo\`。3.5 起编译器把源码里对解构变量 \`foo\` 的引用**自动编译改写为 \`props.foo\`**——所以 \`watch(() => foo, ...)\` 能直接监听解构变量变化、把 \`foo\` 传给函数时传的是最新值，Props 解构在开发体验上与 \`props.foo\` 等价。

### 原理剖析
极简版响应式手写（WeakMap → Map → Set 收集 effect）有两个老大难：一是分支切换时旧分支的 dep 里残留 effect（脏依赖），二是每次重跑 effect 都要先遍历所有旧 dep 把自己删掉再重新加入新 dep，当依赖数上千时（如大表格每格一个响应式对象）清理成本 O(N) 极高。Vue 3.5 的双向链表结构让「摘除某个 Link」和「插入新 Link」都是常数时间；版本号比对则让 Vue 能够在「值没变」时立刻短路中断向下传递更新，这与 SolidJS 的细粒度信号系统思路有相通之处，但保留了 Vue 组件渲染 effect 的模型。

### 代码示例
\`\`\`vue
<!-- Vue 3.5+ 响应式 Props 解构正式生效，不再需要 toRefs 或手动 props.xxx -->
<script setup lang="ts">
import { watch } from 'vue'

const props = defineProps<{
  keyword: string
  pageSize?: number
}>()

// 解构出来的变量在编译时自动改写为 props.keyword，保持响应式！
const { keyword, pageSize = 20 } = props

// ✅ 3.5 起这样写可以正常追踪 keyword 变化（3.4 中这里监听的是普通字符串常量永远不触发！）
watch(() => keyword, (val) => {
  console.log('搜索词变为：', val)
})

function handleSearch(kw: string = keyword) {
  // 默认参数 keyword 编译后读取 props.keyword，拿到的是最新值而非初始快照
  console.log(kw, pageSize)
}
</script>
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：手写 mini 响应式与 Vue 3.5 重构', link: '/frontend/vue-advanced#mini-reactivity' }
        ]
      },
      {
        id: 'fbv-09',
        question: 'Vue 的 nextTick 和调度器（Scheduler）是怎么实现的？watch 默认 flush 时机是什么？搜索框连续输入接口乱序返回（竞态）怎么用新 API 优雅解决？',
        tags: ['Vue3', 'nextTick', 'Scheduler', 'watch竞态', 'onWatcherCleanup'],
        difficulty: '高频',
        answer: `### 参考答案
- **调度器与批量更新**：组件渲染函数作为副作用注册在响应式系统里，但它的执行器不是立即同步执行 render，而是调用 \`queueJob(job)\` 把组件更新函数放进一个数组队列，并用 \`Promise.resolve().then(flushJobs)\` **在微任务阶段统一执行**。队列用 \`Set\`/id 去重：同步代码里连续修改 10 次 \`count.value\`，同一个渲染 job 只会进队列一次，最终微任务里只 render 一次 DOM。
- **flush 时机三种模式**：\`pre\`（watch 默认，在组件自身 DOM 更新**之前**触发，因此回调里读 DOM 拿到的是旧 DOM，修改 state 还能合并进本轮渲染）、\`post\`（在组件 DOM 更新**之后**触发，适合在 watch 里改完数据后立刻读新 DOM 尺寸，等价于 DOM 已更新时执行）、\`sync\`（同步立即执行，不排队，慎用）。**nextTick 原理**：内部基于同一个 Promise 微任务链，返回的 Promise 挂在当前正在 flush 的微任务 Promise 后面（\`currentFlushPromise.then(...)\`），所以 \`state.x++\` 后 \`await nextTick()\` 能确保 DOM 已完成本轮 patch。
- **watch 异步竞态与 onWatcherCleanup**：场景：监听搜索词发请求，用户快速输入 \`a\` → \`ab\`，请求 A 比请求 AB 晚回来，如果用响应回来时直接写结果，旧的 \`a\` 结果就会覆盖 \`ab\`。Vue 提供**副作用清理回调**：在 watch 回调第三个参数 \`onCleanup\` 或 Vue 3.5 新增的全局函数 **\`onWatcherCleanup(fn)\`** 里注册清理函数，它会在**下一次 watch 回调执行之前、以及 watch 停止（组件卸载）时**自动执行。在清理函数里调 \`AbortController.abort()\` 取消上一个未完成的请求，旧请求抛 \`AbortError\` 不再污染界面。
- **onWatcherCleanup 相对回调参数 onCleanup 的优势**：前者可以在 watch 回调里调用的**任意嵌套辅助函数内部**注册清理器（不需要把 onCleanup 参数一层层透传下去），而且一个 watch 里可以注册**多个**清理函数一起执行（如同时 abort 请求 A 和清除 loading 定时器）。注意 \`onWatcherCleanup\` 必须在 watch 回调**同步执行阶段**（遇到第一个 await 之前）调用，放在 await 之后会因当前 active watcher 上下文丢失而报 warning。

### 原理剖析
Vue 的微任务队列实现是单飞 Promise：用一个 \`isFlushPending\` 标志保证如果当前已经有排队的微任务刷新，后续 enqueue 不会重复调用 \`Promise.then(flushJobs)\`；flush 过程中允许新 job 入队并在同一轮循环里排干（同时有递归更新超过 100 次的死循环保护熔断）。而 watch 清理函数本质是 Vue 把副作用生命周期绑定到了依赖触发周期上：每次新触发前执行 \`cleanup()\`，天然契合「取消上次副作用、开启本次副作用」的响应式数据流模型（和 RxJS switchMap 的取消前序流思想一致）。

### 代码示例
\`\`\`ts
import { ref, watch, onWatcherCleanup, nextTick } from 'vue'

const keyword = ref('')
const result = ref<string[]>([])
const loading = ref(false)
const listEl = ref<HTMLUListElement | null>(null)

async function doSearch(kw: string) {
  const controller = new AbortController()
  // ✅ 注意：必须在第一个 await 之前同步调用注册
  onWatcherCleanup(() => controller.abort())
  try {
    const res = await fetch('/api/search?q=' + encodeURIComponent(kw), { signal: controller.signal })
    return (await res.json()) as string[]
  } catch (e) {
    if ((e as Error).name === 'AbortError') return null // 被取消的旧请求静默忽略
    throw e
  }
}

watch(keyword, async (kw) => {
  if (!kw) { result.value = []; return }
  loading.value = true
  const data = await doSearch(kw)
  if (data !== null) {
    result.value = data
    loading.value = false
    await nextTick() // 等待列表 DOM 渲染完成后再测量或滚动
    listEl.value?.scrollTo({ top: 0 })
  }
})
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：调度器、flush 与 nextTick', link: '/frontend/vue-advanced#scheduler-and-rendering' },
          { text: '阅读：onWatcherCleanup 取消竞态请求', link: '/frontend/vue-advanced#vue35-and-memo' }
        ]
      },
      {
        id: 'fbv-10',
        question: '把 Cesium Viewer 或 Three.js Mesh 直接放进 Vue 的 ref()/reactive() 会发生什么？怎么用 shallowRef、shallowReactive 和 markRaw 正确处理，以及配合 useTemplateRef 获取容器？',
        tags: ['Cesium', 'markRaw', 'shallowRef', 'Vue性能'],
        difficulty: '高频',
        answer: `### 参考答案
把 \`Cesium.Viewer\`、\`Cesium.Cesium3DTileset\`、Three.js 场景对象或 ECharts 实例放进 \`ref(viewer)\` 或 \`reactive({ viewer })\` 会有**性能和功能双重灾难**：
1. **深度代理性能雪崩**：Vue 的 \`ref\` 拿到对象时会自动调用 \`reactive\` 做递归 Proxy 代理（Vue 3 虽然是访问到嵌套属性时才惰性代理，但 Cesium 渲染循环一帧几十次遍历大量 Scene/Camera/Cartesian3/Matrix4 属性，都会命中 Proxy 的 \`get\` 拦截器触发 track 依赖收集和 Reflect 反射开销）。结果三维引擎渲染循环大量时间浪费在 Vue 代理层，**地球帧率从 60fps 跌到卡顿甚至个位数**。
2. **直接运行报错（品牌检查/私有字段失效）**：Cesium、Three.js 或部分底层 WebGL 库在类内部用私有字段（\`#field\`）或内部 \`WeakMap\` 校验实例身份，要求方法调用时的 \`this\` 必须是**原生未代理对象**。被 Proxy 包装后，\`this\` 变成 Proxy 代理体，调用方法时直接抛 \`TypeError: Cannot read private member ... from an object whose class did not declare it\` 或上下文不兼容错误。此外 Vue 试图代理 WebGL 原生对象和 TypedArray 也可能触发非预期行为。
- **正确解决方案（按场景三选一或叠加）**：
  - **普通局部变量 \`let viewer\`**：只在组件内部用、不需要在模板里直接响应它变化的，放 setup 局部普通变量最简单（如生命周期内初始化和销毁）。
  - **\`shallowRef\`（最推荐用于地图实例）**：只追踪 \`.value\` **这一层引用替换**（例如切换加载新 Viewer 时 \`viewerRef.value = newViewer\` 能触发视图更新），**绝不递归代理 \`.value\` 内部任何属性**（改 viewer 内部相机位置不会触发组件重渲染，也完全没有性能负担）。
  - **\`shallowReactive\`**：只代理根层属性（增删改根属性触发响应式），嵌套对象保持原始不代理——适合管理一组非深度响应式的配置字典。
  - **\`markRaw(obj)\`**：给对象打上 \`__v_skip: true\` 标记，让 Vue 在**任何情况下都不会把它转成 Proxy**——适合把 Viewer 存进 Pinia store（避免全局 store 深代理大实例）或某个复杂 reactive 对象属性里的场景（可配合 \`shallowRef(markRaw(viewer))\` 双保险）。
  - 容器 DOM 引用：Vue 3.5+ 推荐 \`useTemplateRef<HTMLElement>('mapContainer')\` 拿到精确类型 DOM 引用，在 \`onMounted\` 里初始化、\`onBeforeUnmount\` 里先销毁事件 handler 再 \`viewer.destroy()\` 释放 WebGL 上下文。

### 原理剖析
Vue 响应式与外部命令式渲染引擎（WebGL 引擎、Canvas 引擎、Three.js 动画循环）的正确协作原则是「**Vue 只管 UI 面板状态，引擎实例归原生世界管，两者之间用显式函数调用或窄化桥接数据同步**」。比如相机经纬度实时变化不需要每 16ms 推进 Vue 触发模板重渲染——可以节流（100ms）把格式化后的经纬度字符串写入一个单独的小 \`ref\` 给面板显示，或者封装一个独立的展示小组件用原生 DOM \`textContent\` 更新。基础组件封装见站内 Cesium 封装实践页。

### 代码示例
\`\`\`vue
<script setup lang="ts">
import { shallowRef, markRaw, onMounted, onBeforeUnmount, useTemplateRef } from 'vue'
import * as Cesium from 'cesium'
import 'cesium/Build/Cesium/Widgets/widgets.css'

// Vue 3.5 useTemplateRef 精准获取容器 DOM
const mapContainer = useTemplateRef<HTMLDivElement>('mapContainer')
// shallowRef：只追踪 .value 替换，内部几十万属性不代理；markRaw：双重防止被任何 reactive 深度代理
const viewerRef = shallowRef<Cesium.Viewer | null>(null)
let handler: Cesium.ScreenSpaceEventHandler | null = null

onMounted(() => {
  if (!mapContainer.value) return
  const viewer = markRaw(new Cesium.Viewer(mapContainer.value, { animation: false, timeline: false }))
  viewerRef.value = viewer
  handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
})

onBeforeUnmount(() => {
  handler?.destroy()
  handler = null
  const v = viewerRef.value
  if (v && !v.isDestroyed()) v.destroy() // 释放 WebGL Context、瓦片缓存和渲染定时器
  viewerRef.value = null
})
</script>

<template>
  <div ref="mapContainer" class="map-box"></div>
</template>

<style scoped>
.map-box { width: 100%; height: 100%; }
</style>
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：markRaw 与 shallowRef 防 Cesium 被代理', link: '/frontend/vue-advanced#vue35-and-memo' }
        ]
      },
      {
        id: 'fbv-11',
        question: '什么是 Vue 3.6 的 Vapor Mode？它和传统虚拟 DOM 模式在原理、编译产物、适用场景和当前限制上有什么区别？',
        tags: ['Vue 3.6', 'Vapor Mode', '无虚拟DOM', '2026新特性'],
        difficulty: '进阶',
        answer: `### 参考答案
- **核心原理差异**：传统 Vue 模式是**虚拟 DOM + 运行时 diff**——状态变化触发组件 render 函数执行生成一棵新的 vnode 树，借助 patchFlag、静态提升和 Block Tree 剪枝后与旧树做 diff，找出差异再调真实 DOM API 更新。**Vapor Mode（蒸汽模式）是「无虚拟 DOM（Virtual DOM-free）」编译模式**（思路对标 SolidJS、Svelte 5）：编译器在**编译期就静态分析出模板中哪个具体 DOM 节点、哪个具体属性或文本绑定哪个响应式变量**，直接生成操作真实 DOM 节点（如 \`node.nodeValue = count.value\`、创建元素、插入子节点）并挂到细粒度响应式 \`effect\` 上的代码——**运行时状态更新直接精准改对应的那个真实 DOM 节点，既不创建 vnode 对象也不做 vnode 树 diff**。
- **编译产物与性能对比**：因为去掉了 vnode 创建和比对开销，Vapor 在极高频更新、复杂交互组件和深层嵌套动态场景下**运行性能可接近 SolidJS / Svelte 5**，内存占用和初始 JS 运行时开销更低，同时**保留 Vue 的响应式 ref、生命周期钩子、\`<script setup>\` 语法体验和指令习惯**。普通 VDOM 模式仍有极快编译优化，在变动结构复杂且混合第三方组件场景依然成熟通用。
- **当前阶段与生态（截至 2026 年 12 月）**：Vue 3.6 目前处于 **RC（Release Candidate，如 3.6.0-rc.x）阶段逼近正式版，尚未正式 GA**。生态上 **Nuxt 4.6 已支持 Vapor interop 模式**（需安装 \`vue@^3.6.0-rc.x\`，应用根保持 VDOM，组件级用 \`<script setup vapor>\` 或 \`vapor\` 属性按需开启；**Nuxt 3 已 EOL，当前主力是 Nuxt 4**）。纯 Vapor 独立应用根可用 \`createVaporApp(App)\` 挂载。
- **当前限制**：
  1. **不支持 Options API**（必须写 Composition API + \`<script setup>\`）。
  2. 不支持直接手写 \`h()\` render 函数组件及**部分高级 slot/动态内置组件组合**（具体边界随 RC 迭代收敛，需以官方当版说明为准）。
  3. **混合使用靠 interop 模式**：Vapor 组件和普通 VDOM 组件可嵌套混用，但 Vapor 的高性能只体现在它自己的组件内部，外层 VDOM 父组件渲染更新依然走 VDOM patch。
  4. **选型建议**：在 RC 阶段不要一口气全站替换。优先在新写的纯 Composition API 高性能组件（实时三维 GIS HUD 浮层、高频行情/监控大屏数字跳动、大数据看板卡片）做试点验证；依赖大量 Options 写法或只提供 VDOM 版本的重型第三方 UI 库页面继续使用标准 VDOM 模式。

### 原理剖析
Vapor 编译器把模板拆成「静态骨架（静态 DOM 结构一次性创建/克隆）+ 动态绑定片段（文本插值、动态 class、事件监听）」。编译产物里静态标签的创建（\`template\` 克隆节点）只做一次，而动态部分被编译成类似 \`renderEffect(() => { p.nodeValue = "Count: " + count.value })\` 的细粒度副作用函数。因为响应式系统本身就精确追踪了 \`count.value\` 被这个 effect 读取，所以 \`count\` 改变时只有这一个文本 effect 重跑，直接改 DOM 文本节点——这就是「细粒度更新跳过 VDOM diff」的本质。

### 代码示例
\`\`\`vue
<!-- VaporCounter.vue —— 在 script setup 上加 vapor 属性按组件开启（Vue 3.6 RC+） -->
<script setup vapor lang="ts">
import { ref } from 'vue'

const count = ref(0)
// 使用普通的 ref 与组合式 API，写法与标准 Vue 3.5 完全一致
</script>

<template>
  <div class="counter">
    <!-- Vapor 编译后直接维护引用到这个文本节点并更新 nodeValue，无 vnode 创建与 diff -->
    <span>数值：{{ count }}</span>
    <button @click="count++">增加</button>
  </div>
</template>
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：Vue 3.6 Vapor Mode 专节', link: '/frontend/vue-advanced#vapor-mode' }
        ]
      },
      {
        id: 'fbv-12',
        question: 'Vue 组件通信中 provide/inject 怎么做类型安全与响应式？自定义 v-model 的 defineModel 比传统写法好在哪？v-memo 和 Teleport 各有什么使用注意点？',
        tags: ['Vue3', 'provide/inject', 'defineModel', 'Teleport', 'v-memo'],
        difficulty: '进阶',
        answer: `### 参考答案
- **provide / inject 类型安全与响应式规范**：不要用普通字符串当 key（容易撞名且 TS 推不出值类型），用 \`export const MyKey: InjectionKey<MyType> = Symbol('desc')\` 类型的 Symbol 作 key，这样 \`inject(MyKey)\` 返回类型自动推导为 \`MyType | undefined\`，调用方解构或校验即可。跨层级共享响应式状态时要**传 ref 本身而不是 \`ref.value\` 裸值**（传 \`props.xxx\` 或 \`state.count\` 裸值同样会断掉响应式），并将修改方法收敛封装（通过 \`readonly(ref)\` 包装防止下游子组件直接乱改祖先状态）。
- **defineModel（Vue 3.4+）优势**：传统自定义 \`v-model\` 要写三件套：\`defineProps(['modelValue'])\` + \`defineEmits(['update:modelValue'])\` + 一个 \`computed({ get, set })\` 包装。用 \`const model = defineModel<string>()\` 一行宏替代全部样板——它返回一个 \`ModelRef\`（可直接当普通 ref 读写，赋值时自动触发 \`update:modelValue\` 事件），天然支持默认值、类型泛型、\`defineModel('title')\` **多个 v-model 同时绑定不同属性**以及自定义修饰符处理。
- **\`v-memo\` 注意点**：它是给元素/组件子树做**依赖数组浅比较（\`===\`）缓存**，数组元素没变就整棵跳过更新。坑：如果数组里只写了 \`item.id === selectedId\`，但模板里还渲染了 \`item.name\` 且外部是**原地修改 \`item.name\`（引用没变）**，不在数组里的新值就不会触发更新——**所有会影响这段模板渲染的数据源都必须放进 v-memo 数组里**。\`v-once\` 则是彻底只渲染一次后续永不变。
- **\`<Teleport to="body">\` 注意点**：主要解决弹窗被父容器 \`overflow: hidden\` 裁切、以及**父级带 \`transform\` 导致内部 \`position: fixed\` 相对父容器而非视口定位**的问题。注意点：① **scoped 样式与层级样式坑**——组件 \`<style scoped>\` 靠给元素加 \`data-v-hash\` 属性生效，Teleport 移走后的元素若依赖祖先层级选择器或父组件穿透样式（如 \`.parent .dialog\`）会失效，建议给传送根节点写独立的全局 class 样式；② 焦点管理、ESC 关闭和全局点击外部关闭逻辑需自行兼容（点击弹窗内容时事件监听在 document 上注意别误判为「点击外部」）；③ SSR 时目标容器在服务端尚不存在需注意客户端挂载后再传送（Vue 3.5 支持 teleport 挂载协调与 \`:disabled\` 开关）。

### 原理剖析
InjectionKey 类型安全的实现利用了 TS 声明合并与 \`InjectionKey<T>\` 接口对 \`Symbol\` 的泛型扩展（\`interface InjectionKey<T> extends Symbol { ... }\` 内部携带了 \`__type?: T\` 幽灵类型字段，运行时完全不存在该属性、零字节开销，只在编译期承载 T 类型供 \`inject\` 函数签名提取）。同样 \`defineModel\` 也是**编译宏**：它只在 \`<script setup>\` 编译阶段被 Vue 编译器处理展开成标准 props 声明和 emits 声明并生成 ref 代理，运行时 Vue 内核依然是同一套 props/emits 机制，所以完全兼容父组件写 \`:model-value\` + \`@update:model-value\` 的手动绑定方式。

### 代码示例
\`\`\`vue
<!-- ChildInput.vue：defineModel 与 Teleport 弹窗组合示例 -->
<script setup lang="ts">
const value = defineModel<string>({ required: true, default: '' })
const visible = defineModel<boolean>('visible', { default: false })

defineOptions({ inheritAttrs: false }) // 避免外部传入的 class 同时落到弹窗内部多个元素上
</script>

<template>
  <!-- Teleport 到 body 避免父级 overflow:hidden 裁切，:disabled 可控制是否传送 -->
  <Teleport to="body">
    <div v-if="visible" class="my-modal-mask" @click.self="visible = false">
      <div class="my-modal-body">
        <!-- 外部传 class 通过 $attrs 手动绑定到内部 input 上 -->
        <input v-model="value" v-bind="$attrs" />
        <button @click="visible = false">关闭</button>
      </div>
    </div>
  </Teleport>
</template>

<style>
/* 注意：Teleport 内容用不带 scoped 前缀的普通全局样式或专属命名空间类，避免 scoped 选择器层级失效 */
.my-modal-mask { position: fixed; inset: 0; background: rgba(0,0,0,.4); display: flex; align-items: center; justify-content: center; z-index: 1000; }
.my-modal-body { background: #fff; padding: 24px; border-radius: 8px; }
</style>
\`\`\``,
        relatedPointIds: [],
        relatedDocs: [
          { text: '阅读：provide/inject、defineModel 与 attrs', link: '/frontend/vue-advanced#composition-patterns' },
          { text: '阅读：v-memo 与 watch 竞态清理', link: '/frontend/vue-advanced#vue35-and-memo' }
        ]
      }
    ]
  }
]
