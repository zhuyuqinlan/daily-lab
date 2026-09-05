# Hash 类型

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Hash 是 field-value 映射，天然对应"对象存储"：一个用户一个 Hash，可整存整取也可单字段读写。相比序列化整个 JSON 到 String，Hash 支持字段级原子更新（HINCRBY），购物车、商品库存、用户资料是它的主场。

本任务实现购物车与对象缓存两种 Hash 应用，理解其编码与过期语义。

## 目标

完成本任务后，你将能够：
- 熟练使用 Hash 读写与计数命令
- 实现字段级原子更新的购物车
- 对比 Hash 与 String-JSON 两种对象缓存方案的读写粒度
- 理解 ziplist→hashtable 编码切换与过期只作用于整键

## 功能需求

1. **命令实验（hash-lab.md）**
   - HSET/HGET/HMSET(废弃说明)/HGETALL/HDEL/HEXISTS/HKEYS/HVALS/HINCRBY/HSETNX
   - 编码观察：小 Hash（ziplist/listpack）与大 Hash（hashtable）切换边界（hash-max-listpack-entries）
2. **购物车（ShoppingCart.java）**
   - cart:{userId}：field=商品ID，value=数量；HINCRBY 加减、HDEL 删、HGETALL 结算
   - 并发加购的原子性验证（多线程同商品 HINCRBY 1000 次结果精确）
3. **对象缓存对比（ObjectCacheCompare.java）**
   - 用户资料分别存 String(JSON) 与 Hash：改单个字段的两种实现
   - 读全量、改单字段、改多字段三场景的命令数与耗时对比表
4. **过期语义实验**
   - 对 Hash 内某 field 尝试设置过期（不可能）——验证 EXPIRE 只对整键生效，笔记说明该设计对"字段级 TTL 需求"的替代方案

## 输入

- 用户资料样例数据；购物车操作序列
- 并发参数（线程数 × 次数）

## 输出

- 命令实验记录；购物车结算输出；两种缓存方案对比表

## 约束

1. Redis 7 + Java 8
2. 购物车数量校验（减到 0 删 field 或保留 0，写明约定）
3. JSON 序列化用 Jackson/Gson 任一

## 性能要求

- 1000 并发 × 100 次 HINCRBY 结果精确；总耗时 <2 秒

## 异常情况

- HINCRBY 非数字 field 的报错路径
- 大 Hash（10 万 field）的 HGETALL 阻塞风险与 HSCAN 替代演示

## 验收标准

1. 编码切换边界实验证据齐全
2. 购物车并发加购精确且结算正确
3. 对比表三场景数据完整，结论合理（粒度 vs 复杂度权衡）
4. 过期语义实验与替代方案记录正确
5. 编译运行无错误

## 测试要求

1. HSETNX 与 HSET 的覆盖差异
2. 空购物车（全 field 删除后键是否自动删除）验证
3. 大 Hash HSCAN 的增量遍历完整性

## 交付要求

1. `ShoppingCart.java`、`ObjectCacheCompare.java`
2. `hash-lab.md`
3. 对比数据与结论

## 提示

- Hash 换来"字段级操作"，代价是编码管理与小 Hash 的内存优化依赖 listpack
- 改单字段：String 方案要读-改-写全量（竞态），Hash 一条 HSET 搞定
- 字段级 TTL 需求可用"field 名 + 过期时间戳 + 惰性清理脚本"近似
- HGETALL 对大 Hash 是雷，工程上约定 Hash field 数上限（如 512）
