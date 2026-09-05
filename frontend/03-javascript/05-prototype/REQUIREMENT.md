# 原型链

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

JS 没有"类"的传统实现，只有对象与原型：访问属性时沿 __proto__ 链向上查找。ES6 class 是原型语法糖。理解原型链=理解 JS 的对象模型，也是读懂"方法为什么能共享"的关键。

## 目标
完成本任务后，你将能够：
- 画出并验证对象的原型链（__proto__/prototype/getPrototypeOf）
- 区分构造函数、原型方法与实例属性
- 用 class 语法并解释其原型本质（语法糖验证）
- 实现继承（class extends 与原型式）并辨析

## 功能需求
1. **原型链探索（labs/prototype.html）**
   - 构造函数 Recipe：实例、Recipe.prototype、Object.prototype 的链式验证（__proto__ 逐级打印）
   - 属性查找过程演示：实例属性遮蔽原型同名属性；delete 实例属性后"恢复"读原型
2. **方法共享验证**
   - 100 个实例共享同一 prototype 方法（引用相等断言）——对比每实例闭包方法的内存差异
3. **class 语法与糖验证**
   - class Recipe 与构造函数版等价性：typeof Recipe、prototype 一致性
   - 静态方法/实例方法/getter 的落点验证（在 class 上还是在 prototype 上）
4. **继承实现**
   - class Dessert extends Recipe：super 调用、方法重写与 super.method；instanceof 跨级成立
   - 原型式继承（Object.create）一例与 class 的对比
5. **实践与笔记（prototype-notes.md）**
   - 用 class 重构菜谱站数据模型（Recipe/Dessert），含 hasOwnProperty 遍历的注意事项
   - __proto__ 与 prototype 的关系图解（自己画）

## 输入
- 菜谱数据结构

## 输出
- 实验页面、class 模型、笔记

## 约束
1. 生产代码用 class 语法；原型手写仅存在于实验（标注）
2. 继承不超过两层（组合优先的说明）
3. 遍历实例属性用 Object.keys/entries（for-in 会带原型链——实验验证该差异）

## 性能要求
- 100 实例方法共享内存对比有数据（heap 对比或理论说明）

## 异常情况
- 给 prototype 添加属性对已有实例"生效"的动态性验证
- 箭头函数做类方法的 this 陷阱
- 忘调 super() 的构造报错

## 验收标准
1. 原型链逐级验证与图解正确
2. 方法共享与内存差异验证
3. class 语法糖本质验证
4. 继承实现（class+原型式）行为正确
5. 菜谱站 class 重构落地

## 测试要求
1. 链查找/遮蔽断言
2. instanceof 跨级断言
3. for-in 与 Object.keys 差异记录

## 交付要求
1. `labs/prototype.html` + models js
2. `prototype-notes.md`（含手绘图）
3. 重构 diff

## 提示
- 原型链一句话："找属性，自己没有就顺着 __proto__ 一路向上问，问到 Object.prototype 还没有就 undefined"
- prototype 是函数的"书包"，__proto__ 是对象的"回家路"——实例的 __proto__ 指向构造函数的 prototype
- class 是语法糖的证据：typeof Recipe === 'function'、方法都挂在 prototype 上——糖衣之下是老原型
- for-in 会遍历原型链：遍历自家属性用 Object.keys，这个习惯能省掉无数怪 bug
