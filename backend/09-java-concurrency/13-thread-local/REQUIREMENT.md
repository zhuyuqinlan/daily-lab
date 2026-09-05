# ThreadLocal

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

ThreadLocal 让每个线程拥有一份独立变量副本：SimpleDateFormat 的线程安全、请求上下文传递都靠它。但"ThreadLocal 导致内存泄漏"也是高频追问——答案藏在 ThreadLocalMap 的弱引用设计里。09-12 已实践其应用，本任务深入原理。

## 目标

完成本任务后，你将能够：
- 描述 ThreadLocalMap 的结构与挂载位置（Thread 对象内）
- 解释弱引用 key 的设计意图与内存泄漏的确切成因
- 正确使用 remove 与清理机制
- 处理线程池下的传递失效问题

## 功能需求

1. **结构与原理（ThreadLocalNotes.md）**
   - Thread→ThreadLocalMap→Entry（弱引用 key+强引用 value）的结构图解（自绘）
   - get/set 流程源码级走读：hash 定位（0x61c88647 魔数与黄金分割——均匀分布）、线性探测、脏 entry 的探测清理
2. **泄漏机制实验（ThreadLocalLeakLab.java）**
   - 复现：线程池 + 大 value + 不 remove → heap snapshot 观察 entry 存活（复用 05-06 三拍法）
   - key 被回收后的 stale entry（get 返回 null 但 value 仍在）的间接验证
   - 修复：try/finally remove → 重复实验增长归零
3. **传递失效实验（InheritFailLab.java）**
   - InheritableThreadLocal 在"子线程创建时拷贝"的语义验证
   - 线程池复用线程导致 Inheritable 失效的复现（只拷贝一次）
   - TransmittableThreadLocal（TTL）的解决思路概念说明（包装任务）
4. **最佳实践**
   - 与 09-12 的 RequestContext 模式衔接（应用 vs 原理的分工声明）；static final 声明习惯

## 输入

- 线程池（复用 09-07）与压力脚本

## 输出

- 原理笔记、泄漏实验证据

## 约束

1. 结构图必须自绘（禁直接复制网图）——画的过程就是理解过程
2. 泄漏实验用 heap snapshot 证据（禁止只凭感觉）
3. 与 09-12 的分工声明：那边管"怎么用"，本任务管"为什么"

## 性能要求

- 修复后重复操作 50 次堆增长 <1MB（稳定）

## 异常情况

- set(null) 与 remove 的行为差异辨析
- hash 冲突的线性探测行为观察（构造冲突 key）
- InheritableThreadLocal 在子线程修改不同步回父线程的现象记录

## 验收标准

1. 结构图自绘准确（含弱引用标注）
2. 泄漏复现-修复闭环（snapshot 证据）
3. 传递失效实验通过
4. 清理机制（探测清理/remove）解释正确
5. 与 09-12 的分工声明清晰

## 测试要求

1. 三拍法快照对比
2. 传递失效用例
3. 魔数分布验证（冲突率观察）

## 交付要求

1. `ThreadLocalNotes.md`（含图）、`ThreadLocalLeakLab.java`、`InheritFailLab.java`
2. 附编译运行命令
3. 证据存档

## 提示

- 内存泄漏的真相一句话："key 是弱引用会被 GC，value 是强引用被线程攥着"——线程不死，value 不走
- 为什么 key 设计成弱引用："让 ThreadLocal 对象本身可以被回收，剩下的问题靠探测清理+手动 remove 兜底"——设计是权衡不是完美
- remove 是唯一彻底的解法：把它写进你的 try/finally 肌肉记忆——线程池场景没有例外
- InheritableThreadLocal 的坑："继承只发生在创建时"——线程池的线程是老员工，不认你的新便签
