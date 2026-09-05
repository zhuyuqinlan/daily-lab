# 负载均衡

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

拿到实例列表后，调用方要决定"这次打给谁"。负载均衡分客户端（Ribbon/LoadBalancer）与服务端（Nginx/LVS）两派；算法从轮询到加权、一致性哈希各有适用；健康探测决定坏节点是否被路由。

本任务实现四种客户端负载均衡算法并压测对比，接入 Spring Cloud LoadBalancer 验证工程实现。

## 目标

完成本任务后，你将能够：
- 实现轮询/加权轮询/随机/一致性哈希四种算法
- 对比各算法在均匀性、会话保持、动态扩缩下的表现
- 理解主动/被动健康检查与重试策略
- 配置 Spring Cloud LoadBalancer 的自定义策略

## 功能需求

1. **算法实现（LoadBalancer.java 及子类）**
   - RoundRobin：原子计数轮询
   - WeightedRoundRobin：平滑加权轮询（Nginx 同款算法）
   - Random：权重随机
   - ConsistentHash：虚拟节点（每节点 150 个）一致性哈希，`select(String key)`
2. **均匀性压测（BalancerBenchmark.java）**
   - 5 实例（含权重 5:1:1:1:1）× 10 万次选择：输出各算法的请求分布表
   - 一致性哈希在节点增减时的"迁移比例"实验（理论上限 1/N+1/N 验证）
3. **会话保持验证**
   - ConsistentHash 下同一 key 恒定命中同一实例（1000 key 迁移前后命中率对比）
4. **健康检查实验**
   - 主动探测：定时 ping 实例 /health，失败 N 次摘除，恢复 M 次加回
   - 被动熔断：连续错误计数临时摘除（简单实现）
5. **Spring Cloud 接入（sc-loadbalancer-lab.md）**
   - LoadBalancerClient + 自定义 ReactorServiceInstanceLoadBalancer 策略接入验证

## 输入

- 实例列表与权重配置；哈希 key 分布（随机/倾斜两种）

## 输出

- 各算法分布统计表；迁移比例数据；健康检查实验记录

## 约束

1. Java 8+；四种算法独立类，统一接口 `Instance select(...)`
2. 虚拟节点数与哈希函数写明（MurmurHash 或 MD5 截断）
3. 压测三次取平均

## 性能要求

- 单线程 10 万次选择 <100ms（算法开销可忽略）

## 异常情况

- 全部实例不健康时 select 返回 null 并抛业务异常的约定
- 权重为 0 或负数的参数校验

## 验收标准

1. 四种算法实现正确（分布表与理论一致）
2. 一致性哈希迁移比例接近理论值
3. 会话保持命中率实验数据完整
4. 健康检查摘除/恢复路径验证成功
5. Spring Cloud 接入生效（打印策略命中日志）

## 测试要求

1. 单实例/两实例的退化场景
2. 哈希 key 倾斜分布下一致性哈希的均匀性
3. 探测线程与选择线程的并发安全（实例列表原子更新）

## 交付要求

1. 四算法代码 + `BalancerBenchmark.java`
2. 压测数据表与结论
3. `sc-loadbalancer-lab.md`

## 提示

- 平滑加权轮询：current_weight += weight 每轮，选最大者后 current -= total
- 一致性哈希迁移只影响"新增节点前后相邻区间"，画环图理解
- 健康检查间隔与摘除阈值是可用性/误判率的权衡
- 客户端负载均衡少了 LB 中转一跳，延迟更低但客户端逻辑更重
