# Java 集合面试题

> **优先级：P0** | 面试高频，几乎必问

## 学习目标
- 系统整理 Java 集合框架的高频面试题
- 能流畅回答 HashMap、ConcurrentHashMap 相关问题
- 理解集合的底层实现原理，不只是会用

## 高频面试题清单
- ArrayList vs LinkedList 区别、扩容机制
- HashMap 底层结构（数组 + 链表 + 红黑树）
- HashMap 扩容流程、负载因子为什么是 0.75
- HashMap 多线程下的问题（死循环、数据丢失）
- ConcurrentHashMap 在 JDK 7 和 JDK 8 中的实现区别
- ConcurrentHashMap 的分段锁（JDK7）vs CAS+synchronized（JDK8）
- HashSet 底层实现（基于 HashMap）
- TreeMap / LinkedHashMap 的特点和使用场景

## 验收标准
- [ ] 整理一份集合面试题文档，每题有完整答案
- [ ] 能手画 HashMap 的数据结构图并讲解 put 流程
- [ ] 能说出 ConcurrentHashMap 在 JDK8 中的并发安全实现
- [ ] 模拟面试中能流畅回答集合相关提问，不卡顿
