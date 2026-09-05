# Set 集合

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Set 语义是"不重复的集合"，但其实现家族各有所长：HashSet 基于哈希无序、LinkedHashSet 保插入序、TreeSet 基于红黑树有序。去重、交集并集、有序去重是后端代码的高频操作。

本任务聚焦 Set 的选型、去重契约（equals/hashCode）与集合运算实现。

## 目标

完成本任务后，你将能够：
- 依据有序性需求在三个 Set 实现间正确选型
- 解释"为什么重写 equals 必须重写 hashCode"在 Set 中的后果
- 实现集合的交、并、差运算
- 用 LinkedHashSet 实现稳定的去重保序

## 功能需求

1. **去重契约实验（SetContractDemo.java）**
   - 自定义类 Person 只重写 equals 不重写 hashCode，插入 HashSet 出现"重复"元素
   - 修正后验证去重生效；用 TreeSet 演示需实现 Comparable 或传 Comparator
   - 演示已入 Set 的对象修改参与 hashCode 的字段后 remove 失败
2. **集合运算工具（SetOperations.java）**
   - `Set<T> union(Set<T> a, Set<T> b)`、`Set<T> intersection(Set<T>, Set<T>)`、`Set<T> difference(Set<T>, Set<T>)`
   - 不修改入参集合，返回新集合
3. **保序去重（LinkedDedup.java）**
   - `List<String> dedupKeepOrder(List<String> input)` 用 LinkedHashSet 实现首次出现顺序去重

## 输入

- Person：name(String)、age(int)
- dedupKeepOrder 输入：可含重复的字符串列表（≤10 万条）

## 输出

- 各实验打印元素个数与内容，标注"错误去重"与"正确去重"对比
- 集合运算结果与保序去重结果

## 约束

1. 使用 Java 8 或更高版本，只用 JDK 标准集合
2. 集合运算复杂度要求 O(n+m)，禁止对每元素 O(n) 扫描另一集合
3. equals/hashCode 必须成对重写（实验中故意拆开是为演示后果）

## 性能要求

- 10 万条 dedupKeepOrder 低于 100ms；集合运算 10 万元素低于 200ms

## 异常情况

- 入参为 null 抛 `NullPointerException`（或返回空集，写明约定并保持一致）
- TreeSet 插入不可比较对象抛 `ClassCastException`，实验中捕获并解释

## 验收标准

1. 未重写 hashCode 的去重失败实验输出可复现问题
2. 修改已入集合元素导致 remove 失败的实验清晰
3. 三个集合运算结果正确且不改入参
4. 保序去重通过大规模用例且性能达标
5. 编译运行无错误

## 测试要求

1. 空集、单元素、全重复、无重复的运算与去重
2. Person 姓名相同年龄不同、全同、全异三类去重
3. 大小写敏感约定（明确 "A" 与 "a" 是否同一元素）

## 交付要求

1. `SetContractDemo.java`、`SetOperations.java`、`LinkedDedup.java`
2. 简要运行说明
3. 控制台输出粘贴

## 提示

- HashSet 的 contains 先看 hash 定桶再 equals，两者缺一不可
- TreeSet 是"排序代替散列"，元素必须可比较
- 集合运算可先把小集合装入 HashSet 再遍历大集合
- 保序去重也可用 stream distinct()，思考其内部实现与手写的差异
