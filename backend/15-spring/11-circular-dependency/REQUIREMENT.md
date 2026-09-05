# 循环依赖与三级缓存

## 难度: ★★★★☆ | 预计时间: 3-4小时

## 背景

"Spring 如何解决循环依赖/为什么需要三级缓存而不是二级"是 Spring 面试的标志性考题。15-02 已复现循环依赖现象，本任务深入机制：三个缓存 Map 的流转、代理对象与三级缓存的时序关系、以及哪些循环依赖无解。

## 目标

完成本任务后，你将能够：
- 画出三级缓存（singletonObjects/earlySingletonObjects/singletonFactories）的完整流转
- 解释为什么需要第三级工厂（与 AOP 代理生成时机的权衡）
- 判定各类循环依赖的可解性（setter 可解/构造器无解/原型无解）
- 用实验观察三级缓存的命中过程

## 功能需求

1. **三级缓存机制（CircularNotes.md）**
   - 三个 Map 的职责与流转图解（自绘）：A 创建中→工厂入三级→注入 B→B 触发 A 早期引用→getEarlyBeanReference（必要时生成代理）→入二级→B 完成→A 完成入一级
   - getEarlyBeanReference 与 SmartInstantiationAwareBeanPostProcessor 的角色（复用 15-03 的 BeanPostProcessor）
2. **为什么三级不二级（why-three-levels.md）**
   - 无 AOP 时二级足够的论证；有 AOP 时"提前生成代理 vs 按需工厂"的设计权衡（代理应在初始化后生成——提前生成的代价）
   - Spring 源码注释的引用与解读（allowRawInjectionDespiteWrapping 的语义）
3. **实验观察（CircularLab.java）**
   - A↔B setter 循环：日志观察创建顺序与三级缓存命中（自定义输出或调试断点）
   - AOP 场景：验证 B 拿到的早期引用是代理（instanceof/类名打印）
   - 构造器循环与原型循环的无解复现（复用 15-02 现象，此处机制解释）
4. **Spring Boot 2.6+ 默认禁止**
   - spring.main.allow-circular-references=false 的行为与重构建议（复用 15-02）

## 输入

- Spring Framework 6 环境（复用 15 阶段工程）
- A/B/C 三 Bean 循环用例

## 输出

- 机制图解、实验证据、权衡文档

## 约束

1. 三个缓存 Map 的流转图必须自绘
2. "为什么三级不二级"必须引用源码注释或官方文档依据
3. 实验区分"现象级"（15-02 已做）与"机制级"（本任务）——不重复

## 性能要求

- 无特殊性能要求

## 异常情况

- allowRawInjectionDespiteWrapping=true 时"注入原始对象而非代理"的隐患实验
- @Async 导致的循环依赖特殊报错（与 AOP 代理时序相关）案例
- 源码调试时的断点位置建议（getSingleton/doCreateBean）

## 验收标准

1. 三级流转图自绘准确（含代理时序）
2. "为什么三级"论证有源码/文档依据
3. 三类可解性判定实验齐全
4. Boot 2.6+ 默认行为说明正确
5. 与 15-02 的分工声明清晰

## 测试要求

1. 缓存流转日志记录
2. 代理早期引用验证
3. 无解场景复现记录

## 交付要求

1. `CircularNotes.md`、`why-three-levels.md`、`CircularLab.java`
2. 附运行与调试说明
3. 证据存档

## 提示

- 三级缓存的口诀："一级放成品、二级放半成品、三级放生产半成品的工厂"——工厂让"是否提前生成代理"延迟到真正被需要时
- 为什么需要三级的答案核心："代理对象本该在初始化后才生成，循环依赖逼它提前——工厂模式让这个'提前'只在需要时发生"
- 判定口诀：setter 可解、构造器无解、原型无解、@Lazy 可绕——背后机制分别是"早期引用可行/不可行"
- Spring Boot 2.6 默认禁止循环依赖是官方态度转变："能启动不代表该这么设计"——重构依赖关系才是正解
