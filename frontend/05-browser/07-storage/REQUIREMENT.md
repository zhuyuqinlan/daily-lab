# 存储

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

浏览器给网页五种"记性"：localStorage（持久键值）、sessionStorage（会话键值）、IndexedDB（结构化数据库）、Cookie（随请求携带）、内存变量。选对存储=一半的正确性。

## 目标
完成本任务后，你将能够：
- 对比五种存储的容量/生命周期/同步性/作用域
- 正确使用 localStorage（序列化/容量/异常）
- 入门 IndexedDB（Promise 包装的键值用法）
- 制定菜谱站的存储策略

## 功能需求
1. **五存储对比实验（labs/storage-lab.html）**
   - 同一数据写入五种存储：生命周期（重启/关标签）、容量上限探测、同步/异步、跨标签共享——对照表
   - localStorage 容量上限实测（写满报错的 QuotaExceededError）
2. **localStorage 规范使用**
   - `safeStorage` 封装：JSON 序列化/版本号/try-catch（隐私模式 QuotaExceeded）/过期字段——复用 03-10 的封装并强化
   - 存储事件（storage event）跨标签同步一例（双标签开菜谱站看同步）
3. **IndexedDB 入门**
   - Promise 包装的迷你封装（idb 风格手写简化版）：open/put/get/getAll——菜谱收藏迁移到 IDB 的方案设计（仅设计与小样）
4. **Cookie 速览**
   - document.cookie 的原始操作体验（解析之苦）→ Set-Cookie 属性（HttpOnly/Secure/SameSite）在 Network 面板的观察
5. **存储策略文档（storage-strategy.md）**
   - 菜谱站各数据（收藏/筛选状态/主题/草稿）的存储选型表

## 输入
- 菜谱站数据

## 输出
- 实验页面、safeStorage 封装、策略文档

## 约束
1. localStorage 一律经 safeStorage（禁裸 localStorage.setItem 散落）
2. 容量实测必须真实触发异常（try/catch 记录）
3. IndexedDB 封装手写（理解事务模型），不直接用 idb 库

## 性能要求
- safeStorage 读写 ≤1ms；千条 IDB 读取 ≤100ms

## 异常情况
- 隐私模式下 localStorage 写入异常的降级
- JSON.parse 损坏数据的兜底（版本号+默认值）
- 存储事件不触发同标签的语义记录

## 验收标准
1. 五存储对照表完整（实测数据）
2. safeStorage 封装健壮（异常全处理）
3. 跨标签同步可演示
4. IDB 封装与迁移方案完成
5. 选型策略文档可执行

## 测试要求
1. 容量实测记录
2. 隐私模式降级验证
3. 跨标签同步演示

## 交付要求
1. `labs/storage-lab.html` + safeStorage.js
2. `storage-strategy.md`
3. 对照表与证据

## 提示
- 存储选型的三问：活多久（会话/持久）、多大（KB 级用 localStorage，MB 级用 IDB）、要不要随请求发（要就 Cookie）
- localStorage 的三大暗礁：只能存字符串（JSON 化）、隐私模式会炸（try/catch）、跨标签不同步写（storage event 只通知别人）
- IndexedDB 是"被低估的原生数据库"：事务+索引+大容量——用 Promise 包装后体验也不差
- 数据版本号在存储层同样适用：schema 演进时旧数据的兼容策略要在第一天就设计
