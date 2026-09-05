# 虚拟线程

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

虚拟线程（Java 21 正式，JEP 444）让"一个请求一个线程"的简单模型重新可行：百万级轻量线程处理 IO 密集负载。它回应了反应式的复杂性与线程池的调优负担——是近两年 Java 面试的新高频。

## 目标

完成本任务后，你将能够：
- 解释虚拟线程与载体线程的关系（挂载/卸载）
- 实测虚拟线程在 IO 密集场景的吞吐优势
- 识别 pinning 问题（synchronized 阻塞）及版本差异
- 形成虚拟线程的适用边界判断

## 功能需求

1. **基础使用（VirtualThreadBasics.java）**
   - 创建三式：Thread.ofVirtual()/Executors.newVirtualThreadPerTaskExecutor()/线程工厂
   - 与平台线程的 API 对等性验证（Thread API 通用）
2. **吞吐对比实验（ThroughputLab.java）**
   - IO 密集任务（sleep 模拟 RPC 100ms）× 10000：平台线程池（200 线程）vs 虚拟线程——总耗时与内存对比
   - 百万虚拟线程存活实验（内存占用测量——复用 05-06 工具）
   - CPU 密集任务对照：虚拟线程无优势（预期与实测）
3. **pinning 实验（PinningLab.java）**
   - synchronized 块内阻塞导致的载体线程 pin：吞吐塌陷复现（JDK 21）；换 ReentrantLock 后恢复
   - 排查手段：-Djdk.tracePinnedThreads=full 的输出解读（JDK 21/23；JEP 491 在 JDK 24 移除限制——版本差异记录）
4. **边界与生态（virtual-threads-notes.md）**
   - 适用：IO 密集/thread-per-request；不适用：CPU 密集/长期 CPU 占用
   - 与线程池的关系（池化虚拟线程是反模式——为什么）、ThreadLocal 的内存放大（复用 09-13）
   - 结构化并发概念（StructuredTaskScope 预览特性——JEP 453）与 ScopedValue 概念

## 输入

- 模拟 IO 任务与压测脚本（复用 09-07/11 工具）

## 输出

- 对比实验数据、pinning 实验、边界笔记

## 约束

1. JDK 21+（版本与 JEP 编号记录）；实验注明 JDK 版本
2. 对比实验控制变量（同任务同机器）
3. 预览特性（结构化并发）标注"预览"

## 性能要求

- IO 密集 10k 任务：虚拟线程总耗时显著低于 200 线程池（数据记录，预期 ≥5 倍）
- 百万虚拟线程内存 <10GB 量级（实测记录）

## 异常情况

- synchronized 内 sleep 的 pin 塌陷复现与 Lock 修复对照
- 虚拟线程池化的反模式讨论（为什么 newVirtualThreadPerTaskExecutor 不设上限）
- CPU 密集任务下虚拟线程的吞吐持平或更差（预期验证）

## 验收标准

1. 三种创建方式与 API 对等性验证
2. IO 密集吞吐对比数据完整
3. pinning 复现与修复对照（版本差异记录）
4. 适用边界笔记清晰（正反两例）
5. 结构化并发概念记录

## 测试要求

1. 吞吐对比数据表
2. pinning 塌陷与修复对照
3. 内存测量记录

## 交付要求

1. `VirtualThreadBasics.java`、`ThroughputLab.java`、`PinningLab.java`
2. `virtual-threads-notes.md`
3. 数据存档

## 提示

- 虚拟线程的心智模型："线程变便宜了，昂贵的是载体线程"——阻塞时卸载载体去服务别的虚拟线程，IO 就绪再挂回来
- pinning 的判断口诀："synchronized 里做 IO，虚拟线程变平台线程"——JDK 24 前，热点路径的 synchronized 是吞吐杀手
- 线程池化的反模式：虚拟线程本该"用完即弃"，池化它等于给便宜货套库存管理——per-task executor 才是正解
- 它不替代响应式，而是"让简单代码重新变快"：thread-per-request 的回归是 Java 服务端编程范式的回归——面试谈架构时这是加分视角
