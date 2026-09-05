# 全局状态

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

全局状态的内核是"组件树外的存储+订阅机制"：无论 Pinia/Redux/Zustand，本质都是"store（状态容器）+ 读取 + 修改 API + 通知"。本任务手写一个迷你全局 store，理解四库的共同内核。

## 目标
完成本任务后，你将能够：
- 手写迷你全局 store（发布订阅+响应式集成）
- 理解四框架状态库的内核同构
- 实现全局状态的两类 API（读取/修改）
- 掌握"派生状态"在全局 store 的处理

## 功能需求
1. **迷你 store（labs/mini-store.ts）**
   - Vue 版：reactive+provide 注入；React 版：useSyncExternalStore 订阅——两版同内核（状态+get/set+subscribe）
   - 单元测试（复用 08-09）
2. **内核同构分析（store-kernel.md）**
   - 四库对照：Pinia（响应式 store 对象）/Redux（单源+dispatch action）/Zustand（hook 工厂）——内核（容器/读写/通知）的同构表
3. **派生状态处理**
   - 全局 store 的派生（过滤后列表）：store 内 computed/getter vs 组件内 computed 的取舍
4. **接入菜谱站**
   - 收藏/主题迁入迷你 store：跨组件零传递验证

## 输入
- 01/02 的状态清单

## 输出
- 迷你 store 双版、同构分析、接入

## 约束
1. 迷你 store 单测覆盖（读写/订阅/注销）
2. 双框架实现内核一致（代码对照说明）
3. useSyncExternalStore 的快照稳定性（getSnapshot 引用问题实验）

## 性能要求
- 订阅更新仅通知相关组件（渲染计数证据）

## 异常情况
- useSyncExternalStore 的 getSnapshot 返回新对象导致的无限循环复现
- 订阅泄漏（未取消）的检测
- 派生状态放 store 的过度耦合案例

## 验收标准
1. 迷你 store 双版功能+测试全绿
2. 四库内核同构表准确
3. 派生状态取舍有结论
4. 菜谱站接入零传递
5. 渲染隔离验证通过

## 测试要求
1. store 单测
2. 快照稳定性实验
3. 渲染计数对照

## 交付要求
1. mini-store 双版代码
2. `store-kernel.md`
3. 接入 diff

## 提示
- 手写迷你 store 是"四库祛魅"的捷径：剥掉 API 外衣，内核都是"一个容器+读/写/订阅"三件套
- React 接外部 store 的正门是 useSyncExternalStore：它解决"快照一致性"——getSnapshot 返回新引用会造成无限重渲，这个坑踩过才算懂
- 派生状态的两难：放 store（复用但耦合）vs 放组件（解耦但重复）——默认组件内，确有多处共享再上移
- 订阅必须退订：store 的 subscribe 返回 unsubscribe——这是所有观察者模式的铁律
