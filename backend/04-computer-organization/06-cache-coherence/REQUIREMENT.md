# 缓存一致性与伪共享

## 学习目标
- 解释缓存行、局部性与缓存命中对性能的数量级影响
- 描述 MESI 四状态与缓存一致性思想
- 复现并修复伪共享（false sharing）
- 把硬件知识关联到 volatile/LongAdder/@Contended 的设计
