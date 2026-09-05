# Set 类型

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Redis Set 是无序不重复集合，最大价值在集合运算：共同关注（交集）、推荐可能认识（差集）、抽奖去重（SRANDMEMBER）。标签系统、好友关系、UV 统计（配合 HyperLogLog 对比）都依赖它。

本任务用 Set 实现社交关系与抽奖系统，掌握集合运算的应用与成本。

## 目标

完成本任务后，你将能够：
- 熟练使用 Set 增删查与 SCARD/SISMEMBER
- 用交并差实现共同关注/可能认识/共同好友
- 实现去重抽奖与随机奖品发放
- 理解大集合运算的阻塞风险与规避

## 功能需求

1. **命令实验（set-lab.md）**
   - SADD/SREM/SMEMBERS/SISMEMBER/SCARD/SRANDMEMBER/SPOP/SMOVE 全演示
   - OBJECT ENCODING 观察 intset（纯整数小集合）→ hashtable 的编码变化
2. **社交关系（SocialGraph.java）**
   - follow:{userId} 关注集合；共同关注 SINTER、我关注他没关注我（差集）、可能认识（好友的好友差集）
   - 三种关系查询的命令与结果记录
3. **抽奖系统（Lottery.java）**
   - SADD 报名去重；SRANDMEMBER n 不重复中奖；SPOP 即抽即删模式
   - 中奖后二次报名的行为验证
4. **UV 统计对比**
   - Set 精确 UV vs HyperLogLog（PFADD/PFCOUNT）近似 UV：内存与误差实测对比表

## 输入

- 模拟用户关注数据（脚本批量生成，如 1000 用户 × 随机关注 50 人）
- 抽奖参与者名单（含故意重复）

## 输出

- 各查询结果与统计表；UV 对比数据（内存占用用 MEMORY USAGE）

## 约束

1. Redis 7 + Java 8
2. 交集运算禁止在生产口吻使用大集合直算——实验中测量 SINTER 10 万元素 ×2 的耗时并记录风险
3. 随机相关命令注意 SRANDMEMBER 重复参数语义

## 性能要求

- 1000 用户关注关系构建 ≤10 秒

## 异常情况

- SINTERSTORE 目标 key 覆盖风险说明
- SMEMBERS 大集合返回的内存与阻塞风险（用 SSCAN 替代演示）

## 验收标准

1. 编码变化实验（intset→hashtable）证据齐全
2. 三种社交关系查询结果正确（与关系库对拍）
3. 抽奖去重与不重复中奖验证
4. UV 对比表含内存与误差率（HLL 标准差 0.81% 量级验证）
5. 编译运行无错误

## 测试要求

1. 空集合运算（SINTER 空结果、SREM 不存在元素）
2. SSCAN 大集合增量遍历的完整性（不漏不重统计）
3. 关注自己（自环）的数据边界处理

## 交付要求

1. `SocialGraph.java`、`Lottery.java`
2. `set-lab.md`
3. UV 对比数据与结论

## 提示

- intset 编码是纯整数小集合的内存优化，加一个字符串即升级
- 差集 SDIFF 结果与参数顺序有关，A-B ≠ B-A
- 大集合交并差是 O(N)，用 SINTERSTORE 到临时 key + 后台处理规避阻塞
- HLL 用 12KB 换亿级 UV 的 0.81% 误差，是空间换精度的教科书设计
