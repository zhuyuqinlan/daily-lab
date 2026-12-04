# 原子类

## 学习目标
- 解释 CAS 的硬件语义（cmpxchg）与 Java 层封装（Unsafe/VarHandle）
- 复现 ABA 问题并用版本号解决
- 对比 AtomicLong 与 LongAdder 在高竞争下的吞吐
- 手写基于 CAS 的自旋锁
