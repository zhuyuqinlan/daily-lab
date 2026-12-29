---
title: Java 后端开发总览
updated: '2026-12-29'
description: Java 后端主线的模块地图、阅读顺序与求职优先级
---

# Java 后端开发总览

Java 后端是你本阶段跳槽的**第一主线**。本模块摒弃「从第一行语法开始抄书」的方式，面向有 1 年全栈经验、但自述 Java 基础一般的开发者，直接围绕「面试必问原理 + 项目必用能力」组织。



## 阅读与学习顺序

| 顺序 | 专题笔记 | 对应学习阶段 | 核心问题（学完后你应该能脱口而出） |
| --- | --- | --- | --- |
| 1 | [Java 核心：集合、泛型、IO 与反射](/java/core) | 阶段一（第 1～5 周） | HashMap 为什么容量是 2 的幂？为什么树化阈值是 8？泛型擦除带来什么坑？ |
| 2 | [JVM 原理与并发编程](/java/jvm-concurrency) | 阶段一（第 1～5 周） | volatile 如何保证可见性？synchronized 锁升级过程？线程池参数怎么配？OOM 怎么排查？ |
| 3 | [Spring Boot、MyBatis 与数据库缓存](/java/spring-data) | 阶段二（第 4～10 周） | Spring 循环依赖怎么解决？事务为什么失效？MVCC 快照读原理？Redis 缓存一致性与穿透怎么防？ |
| 4 | [消息队列、分布式与系统设计](/java/middleware) | 阶段二末 + 阶段三（第 9～14 周） | MQ 怎么做到不丢消息与消费幂等？CAP 到底在说什么？秒杀/短链系统怎么设计？ |

## 本模块面试八股入口

- [Java 基础、集合与并发八股](/interview/java/java-basic-collection)：String、== 与 equals、泛型、HashMap、ConcurrentHashMap、JMM、volatile、synchronized、线程池等高频题。
- [JVM、Spring、MySQL 与 Redis 八股](/interview/java/spring-mysql-redis)：双亲委派、GC  Roots、IoC/AOP、循环依赖、事务失效、索引失效、MVCC、缓存三大问题等。
- 计算机网络与操作系统相关题目见 [计算机网络与操作系统八股](/interview/cs-basics/network-os)。
