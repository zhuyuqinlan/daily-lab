# 迭代器

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

for-each 背后的 Iterator 是 Java 集合统一的遍历抽象，也是 fail-fast 机制、ConcurrentModificationException、Iterable/Iterator 分离设计的载体。理解它才能真正掌握"遍历中修改"这一经典问题。

本任务实现自定义 Iterable 集合与迭代器，并复现、解释、规避 CME。

## 目标

完成本任务后，你将能够：
- 解释 Iterable 与 Iterator 的职责分离及 for-each 语法糖本质
- 复现 fail-fast 机制并解释 modCount 原理
- 正确使用 Iterator.remove 与 removeIf 遍历删除
- 为自定义容器实现标准迭代能力

## 功能需求

1. **CME 复现实验（IteratorDemo.java）**
   - foreach 中 add/remove 触发 ConcurrentModificationException 并捕获打印
   - 用迭代器 remove 正确删除；对比 removeIf 实现
   - 打印 ArrayList 源码中 modCount 机制的说明（注释+笔记）
2. **自定义可迭代容器（Playlist.java）**
   - 实现 `Iterable<String>`，内部用数组保存歌名，提供 `add(String)`
   - 返回的 Iterator 支持 hasNext/next；不支持 remove 时抛 `UnsupportedOperationException`
   - 支持增强 for 循环遍历
3. **多遍历策略笔记（iterator-notes.md）**
   - 对比 for-i、foreach、iterator、stream 四种遍历在"遍历中删除"场景的正确性

## 输入

- Playlist 歌名列表（程序内定义）
- 删除条件示例：名称含特定字符

## 输出

- 各实验的异常信息与成功遍历结果
- Playlist 增强 for 与显式 iterator 遍历输出一致

## 约束

1. 使用 Java 8 或更高版本，仅用标准库
2. Playlist 内部实现不可直接委托 ArrayList（自己维护数组与索引）
3. fail-fast 复现需用 JDK 集合而非自定义类

## 性能要求

- 无特殊性能要求，重点在于理解机制

## 异常情况

- Playlist 的 next() 在无元素时抛 `NoSuchElementException`
- 不允许 Playlist 在迭代中 add（fail-fast 可选实现，写明选择）

## 验收标准

1. CME 复现与三种正确删除方式演示齐全
2. Playlist 可被增强 for 与迭代器两种方式遍历，结果一致
3. 空容器迭代行为正确（hasNext 为 false，next 抛异常）
4. 笔记对 modCount/expectedModCount 机制解释正确
5. 编译运行无错误

## 测试要求

1. 空容器、单元素、多元素遍历
2. 遍历中删除全部元素后容器为空
3. 迭代器一次性语义：第二次遍历需重新 iterator()

## 交付要求

1. `IteratorDemo.java`、`Playlist.java`
2. `iterator-notes.md`
3. 附编译运行命令与输出

## 提示

- for-each 编译后就是 iterator() + hasNext/next 循环，javap -c 可验证
- ArrayList 的 Itr 持有 expectedModCount，每次 next 前校验
- 迭代器 remove 会同步 expectedModCount，所以安全
- Playlist 的内部数组扩容可复用 1.5 倍策略
