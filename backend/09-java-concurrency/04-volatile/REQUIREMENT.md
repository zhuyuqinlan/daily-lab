# volatile

## 学习目标
- 复现无 volatile 的可见性问题并解释 JIT/缓存的角色
- 证明 volatile 不能保证复合操作原子性
- 解释 volatile 禁止重排对 DCL 单例的必要性
- 说出 happens-before 与 volatile 的关系
