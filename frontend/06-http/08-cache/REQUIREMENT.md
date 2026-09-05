# 缓存

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

HTTP 缓存是"最快的性能优化"：强缓存（Expires/Cache-Control）直接用本地副本，协商缓存（ETag/Last-Modified）问一句"变了吗"。理解缓存策略让资源"该快则快、该新则新"。

## 目标
完成本任务后，你将能够：
- 实现强缓存与协商缓存的服务端配置
- 对比 Cache-Control 各指令的行为
- 设计静态资源的缓存策略（hash 文件名 + 长缓存）
- 用 Network 面板验证全部缓存行为

## 功能需求
1. **强缓存实验（server.js 缓存路由）**
   - Cache-Control: max-age 下二次请求的 disk cache/memory cache（Network Size 列变化）
   - no-cache vs no-store vs private/public 的行为矩阵
2. **协商缓存实验**
   - ETag：If-None-Match 命中 304（体为空）；Last-Modified/If-Modified-Since 对照；两套机制并存时优先级
   - ETag 内容变化后 200 新体的验证
3. **策略设计（cache-strategy.md）**
   - 静态资源带 hash 文件名 + max-age=31536000 immutable；index.html 不缓存（no-cache）——组合的原因论证
   - API 响应的缓存决策表（可缓存性分级）
4. **前端视角实验**
   - DevTools Disable cache 开关的作用范围（仅 DevTools 打开时）；硬刷新 vs 软刷新的差异记录
5. **验证矩阵（cache-lab.md）**
   - 8 种头组合 × 行为的全记录（200 from cache/304/200 full）

## 输入
- 静态资源与接口（01~07 服务）

## 输出
- 缓存配置、策略文档、验证矩阵

## 约束
1. 每种行为都有 Network Size 列证据（from cache/304 可见）
2. ETag 计算用内容 hash（服务端自实现）
3. 策略文档给出"每种资源该配什么"的决策表

## 性能要求
- 静态资源二次加载 0 网络传输（强缓存生效）

## 异常情况
- max-age 与 Expires 并存的优先级
- ETag 在多实例部署的不一致问题讨论
- 不带 hash 的资源配长缓存的更新事故讨论

## 验收标准
1. 强缓存/协商缓存行为验证齐全（8 矩阵）
2. 304 流程（If-None-Match/304）证据完整
3. 策略文档论证充分
4. DevTools 各开关行为记录
5. 指令矩阵结论正确

## 测试要求
1. Network Size 列截图组
2. 304 报文记录
3. 策略决策表

## 交付要求
1. server.js 缓存路由
2. `cache-strategy.md`、`cache-lab.md`
3. 证据存档

## 提示
- 缓存两阶段的比喻：强缓存是"根本不问"（max-age 内直接用），协商缓存是"问一句变没变"（304 省体不省请求）
- immutable 是长缓存的定心丸：告诉浏览器"这一年别来问了"——前提是文件名带 hash
- 304 的省钱逻辑：头对头协商，体不传输——大文件收益巨大
- 看懂 Network 的 Size 列就懂了缓存："(disk cache)"是强缓存、"304"是协商、数字是全量
