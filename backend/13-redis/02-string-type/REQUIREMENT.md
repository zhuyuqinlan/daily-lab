# String 类型

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

String 是 Redis 万能底座：缓存 JSON、计数器、分布式锁、位图都由它承载。SETNX/INCR 原子性使其成为最简并发工具；SDS 动态字符串的二进制安全与长度缓存是设计亮点。

本任务实现四个 String 的经典应用：缓存、计数器、分布式锁与位图统计。

## 目标

完成本任务后，你将能够：
- 熟练使用 SET 的全部关键选项（NX/XX/EX/KEEPTTL）
- 用 INCR 实现并发安全计数与限流
- 实现带过期与续期的分布式锁雏形
- 用 BITFIELD/BITCOUNT 做签到统计

## 功能需求

1. **缓存读写（StringCache.java + lab.md）**
   - SET key value EX 60 + GET；缓存空值防穿透的占位符方案
   - 大 value（512MB 上限概念）风险说明与拆分策略笔记
2. **计数器（Counter.java）**
   - INCR/INCRBY 原子计数；1 分钟滑动窗口限流（INCR+EXPIRE 组合及其竞态缺陷分析）
3. **分布式锁雏形（SimpleLock.java）**
   - SET lock:xxx token NX EX 10 获取；释放用 Lua 保证"判断 token+删除"原子
   - 续期问题与看门狗思路说明（不做完整实现）
4. **位图签到（SignBitMap.java + lab.md）**
   - SETBIT/GETBIT/BITCOUNT 记录 30 天签到；月度连续签到天数计算（BITPOS）

## 输入

- redis-cli 命令脚本与 Java 客户端（Jedis）程序
- 模拟并发：多线程调用计数与锁接口

## 输出

- 各实验命令输出与 Java 程序运行结果
- 竞态缺陷与 Lua 原子性的对比证据

## 约束

1. Redis 7 + Java 8 + Jedis（或 Lettuce，写明）
2. 锁的 value 必须是唯一 token（UUID），防止误删他人锁
3. 位图只演示 31 天内的签到（offset 约定）

## 性能要求

- 1000 并发 INCR 总耗时 <1 秒且结果精确等于调用次数

## 异常情况

- 锁过期后另一客户端获得的场景复现（sleep 模拟），记录问题与缓解思路
- SETBIT offset 越界的自动扩容与内存预分配风险说明

## 验收标准

1. 缓存读写与空值防穿透实验正确
2. 并发计数精确（1000 线程 × 100 次结果一致）
3. 释放锁的 Lua 脚本原子性验证（错误 token 拒绝删除）
4. 签到统计三功能（打卡/查询/连续天数）正确
5. 编译运行无错误

## 测试要求

1. SET 覆盖 vs NX 失败返回值差异
2. INCR 非数字值的报错路径
3. 位图跨月边界（offset 复用）的约定验证

## 交付要求

1. `StringCache.java`、`Counter.java`、`SimpleLock.java`、`SignBitMap.java`
2. `string-lab.md`（命令实验+输出）
3. Lua 脚本文件与调用说明

## 提示

- "判断+删除"两步在并发下会删掉别人的锁，Lua 里判定 token 再 DEL
- 滑动窗口用固定窗口+EXPIRE 有"窗口边界双倍流量"缺陷，笔记画图说明
- SETBIT 的 offset 是 bit 位，30 天用 30 个 bit 即可
- GETRANGE/BITCOUNT 组合可优化连续签到计算
