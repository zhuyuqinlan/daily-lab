# 对象方法与拷贝

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Object 的方法定义了所有 Java 对象的"基本契约"：equals/hashCode 决定相等性与哈希集合行为，clone 决定拷贝语义，compareTo 决定排序契约。这些方法的违约（只重写一个、浅拷贝引用共享）是高频面试题与高频 bug 的双重来源。

## 目标

完成本任务后，你将能够：
- 遵守 equals/hashCode 契约并复现违约事故
- 辨析 ==、equals、compareTo 三种"比较"的语义
- 实现深浅拷贝的多种方案并对比
- 用 Objects 工具类写出健壮的比较代码

## 功能需求

1. **equals/hashCode 契约（EqualsContractLab.java）**
   - 五原则验证：自反/对称/传递/一致/非 null（BigDecimal 违反对称性的经典案例）
   - 事故复现：只重写 equals 不重写 hashCode，HashSet 出现"重复元素"与 remove 失效
   - 重写后验证恢复；hashCode 的一致性（同一对象多次调用相同）
2. **三种比较辨析（CompareLab.java）**
   - ==（引用）/equals（相等）/compareTo（排序序）三者的语义与混用陷阱
   - compareTo 与 equals 的一致性约定：不一致时 TreeSet 与 HashSet 行为差异实验（复用 04-collection-map）
3. **深浅拷贝（DeepCopyLab.java）**
   - 浅拷贝：clone() 的引用共享问题（内嵌可变对象被连带修改）
   - 深拷贝三方案对照：递归 clone/拷贝构造器/序列化（或 JSON 往返）——环引用与性能对比
   - Cloneable 接口的设计缺陷讨论（为什么 Effective Java 建议慎用 clone）
4. **Objects 工具与最佳实践**
   - Objects.equals/hash/requireNonNull 的健壮写法

## 输入

- 菜谱数据模型（含内嵌可变对象：配料列表）

## 输出

- 契约实验与拷贝实验的代码与证据

## 约束

1. 事故复现必须真实运行（禁止只写结论）
2. 深拷贝三方案都用同一数据结构验证（控制变量）
3. 生产代码默认禁用 clone（改用拷贝构造/工厂——结论写进笔记）

## 性能要求

- 无特殊性能要求，重点在于契约理解

## 异常情况

- CloneNotSupportedException 的处理路径
- 浅拷贝后修改内嵌对象的"连带污染"证据
- 序列化深拷贝对 transient 字段的丢失说明

## 验收标准

1. 契约违约事故复现并修复（证据齐全）
2. 三种比较语义辨析清晰
3. 深拷贝三方案对照完整（含环引用处理）
4. Cloneable 缺陷讨论有依据
5. 与 04-collection-map 的知识衔接正确

## 测试要求

1. 五原则断言矩阵
2. HashSet 事故复现记录
3. 深拷贝三方案的修改隔离测试

## 交付要求

1. `EqualsContractLab.java`、`CompareLab.java`、`DeepCopyLab.java`
2. 附编译运行命令
3. 契约笔记

## 提示

- equals/hashCode 的铁律："equals 相等则 hashCode 必相等"——违反它的代价在 HashSet 里当场现形
- 深浅拷贝的分界线："拷贝后修改内嵌对象，原对象会不会被牵连"——会就是浅
- clone 的三宗罪：绕过构造器、Cloneable 空接口、浅拷贝默认——所以现代方案是拷贝构造器或序列化
- TreeSet 用 compareTo 判"相等"，HashSet 用 equals 判"相等"——两个"相等"不一致时，同一个对象在两边的命运不同
