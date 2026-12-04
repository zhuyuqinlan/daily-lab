# 循环依赖与三级缓存

## 学习目标
- 画出三级缓存（singletonObjects/earlySingletonObjects/singletonFactories）的完整流转
- 解释为什么需要第三级工厂（与 AOP 代理生成时机的权衡）
- 判定各类循环依赖的可解性（setter 可解/构造器无解/原型无解）
- 用实验观察三级缓存的命中过程
