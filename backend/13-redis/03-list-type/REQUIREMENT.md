# List 类型

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Redis List 是双端链表+压缩列表（quicklist）实现的双端队列：LPUSH/RPOP 做栈、LPUSH/RPOP 做队列、BRPOP 做阻塞消费。消息队列雏形、最新动态、任务分发都由它实现。

本任务用 List 实现任务队列与最新动态流，理解其阻塞语义与内存编码。

## 目标

完成本任务后，你将能够：
- 熟练使用 List 双端命令与阻塞变体
- 实现简单消息队列（含确认重试思路）
- 实现最新动态流（LTRIM 定长裁剪）
- 理解 quicklist 编码与 LINSERT 的性能边界

## 功能需求

1. **命令实验（list-lab.md）**
   - LPUSH/RPUSH/LPOP/RPOP/LRANGE/LLEN/LTRIM/LINSERT/LINDEX 全演示
   - TYPE/OBJECT ENCODING 观察元素个数变化时 ziplist→quicklist 的编码行为说明
2. **任务队列（TaskQueue.java）**
   - 生产者 LPUSH task:queue；消费者 BRPOP 阻塞消费（多消费者竞争验证）
   - 处理失败入备份队列（LPUSH task:failed），提供重试命令
3. **最新动态流（ActivityFeed.java）**
   - LPUSH feed:{userId} + LTRIM 0 99 只留最新 100 条
   - 分页读取 LRANGE 与"新消息插入导致页错位"现象记录
4. **安全队列模式**
   - BRPOPLPUSH（或 BLMOVE）的"处理中队列"模式实验：消费即转存，处理完删除

## 输入

- 任务消息 JSON 字符串；动态内容文本
- 消费者线程数可配置

## 输出

- 命令实验记录；队列压测统计（生产/消费速率、失败数）；动态流分页输出

## 约束

1. Redis 7 + Java 8 + Jedis/Lettuce
2. BRPOP 超时设置合理（如 5s），消费者要处理 null
3. 动态流每用户限 100 条，超出必须裁剪

## 性能要求

- 10 生产者 × 1 万消息 + 10 消费者：全部消费完 <30 秒，零丢失

## 异常情况

- 消费者处理中崩溃：用"处理中队列"模式证明消息不丢
- LINSERT 在长列表中间插入的性能说明（O(N)），实验验证 10 万元素下的耗时

## 验收标准

1. 命令实验全覆盖且语义记录正确
2. 多消费者不重复消费（每条消息恰被一个消费者取得）
3. 失败消息进入备份队列并可重试
4. 定长动态流正确裁剪，分页错位现象有记录
5. 压测零丢失；编译运行无错误

## 测试要求

1. 空队列阻塞消费与超时返回
2. LTRIM 边界（0 99、超出长度）
3. 消费者中途 kill 后消息去向（安全队列模式验证）

## 交付要求

1. `TaskQueue.java`、`ActivityFeed.java`
2. `list-lab.md`
3. 压测数据与结论

## 提示

- 阻塞命令在 Jedis 里要独占连接，注意池配置
- "先进处理中、处理完再删"把 at-least-once 语义显式化
- LTRIM+LPUSH 组合是定长流的标配，两条命令可用管道合并
- List 适合"两端操作"，中间插入删除是它的弱项（对比 Sorted Set 的评分定位）
