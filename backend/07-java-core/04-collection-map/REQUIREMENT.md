# Map 集合

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

HashMap 是 Java 集合体系中最重要也最常被面试考察的结构：数组+链表+红黑树、扩容 rehash、哈希扰动，环环相扣。理解它的实现原理，等于同时复习了哈希表数据结构与工程权衡（时间 vs 空间）。

本任务从使用、源码机制、手写简化版三个层次掌握 Map，并覆盖 TreeMap/LinkedHashMap 的排序与顺序能力。

## 目标

完成本任务后，你将能够：
- 解释 HashMap 的 put/get 完整流程（扰动、定位、冲突、树化）
- 说明扩容触发条件与 JDK8 的高低位拆分优化
- 掌握 TreeMap 排序与 LinkedHashMap 访问顺序特性
- 识别 key 可变性、hashCode 不一致等使用陷阱

## 功能需求

1. **机制验证实验（HashMapDemo.java）**
   - 覆写 key 的 hashCode 恒定返回 1，观察链表退化（插入 1000 个元素并计时对比正常 hashCode）
   - 用反射打印 table 长度变化，验证默认 16、负载因子 0.75、翻倍扩容
   - 演示 TreeMap 按 key 排序与 LinkedHashMap 按插入/访问顺序遍历的差别
2. **简化版 HashMap（MyHashMap.java）**
   - 内部 `Node[] table`，支持 `put/get/remove/size`
   - 冲突用单链表解决，链表长度 ≥8 且 table ≥64 时可先记录 TODO 注释说明树化条件（本任务只要求链表版，并在注释中说明 JDK8 的树化逻辑）
   - 扩容：超过阈值翻倍并 rehash
3. **陷阱笔记（map-notes.md）**
   - key 可变性导致丢失、Objects.hash 与手写 hash 的差异、foreach 中 remove 的正确姿势、null key 支持

## 输入

- 实验与 MyHashMap：String 或自定义 key/value，条目数 ≤10 万

## 输出

- 实验计时与 table 长度序列
- MyHashMap 行为与 HashMap 一致的验证输出

## 约束

1. 使用 Java 8 或更高版本；MyHashMap 不实现 Map 接口也可，但方法签名保持一致
2. 扩容必须重算索引（演示 JDK8 高低位优化思路可用注释说明）
3. 不允许直接委托 HashMap 实现 MyHashMap

## 性能要求

- MyHashMap 插入 10 万随机 key 总耗时低于 500ms

## 异常情况

- null key 允许（存于 0 号桶），null value 允许（与 HashMap 对齐）
- remove 不存在的 key 返回 null
- 扩容时若传入自定义 key 在扩容后 hashCode 变化，在笔记中说明后果

## 验收标准

1. hash 恒为 1 的退化实验计时对比明显（≥10 倍差距）
2. table 长度序列验证扩容时机（12、24、48...阈值处扩容）
3. MyHashMap 通过全部功能测试且性能达标
4. TreeMap/LinkedHashMap 差异实验输出清晰
5. 笔记四类陷阱均可复现；编译运行无错误

## 测试要求

1. MyHashMap：put 覆盖、remove、扩容前后同一 key 可读、10 万条插入顺序遍历无需有序
2. key 冲突密集场景（构造同 hash）的正确性
3. null key/value 路径

## 交付要求

1. `HashMapDemo.java`、`MyHashMap.java`
2. `map-notes.md` 实验数据与陷阱笔记
3. 附编译运行命令

## 提示

- 扰动函数 (h = key.hashCode()) ^ (h >>> 16) 是为了让高位参与定位
- index = (n-1) & hash 成立的前提是 n 是 2 的幂
- JDK8 扩容拆分：新索引要么原位要么原位+oldCap，可用 (hash & oldCap) 判断
- LinkedHashMap 构造传 accessOrder=true 可实现 LRU 基础
