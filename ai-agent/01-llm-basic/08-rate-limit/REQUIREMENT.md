# 速率限制

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

API 平台按 TPM/RPM（每分钟 token/请求数）限流，客户端还会自设并发上限。客户端限速器让程序"主动慢下来"而非被动吃 429：令牌桶、并发信号量、配额感知三件套是标准解法。

## 目标

完成本任务后，你将能够：
- 实现线程安全的令牌桶限速器
- 用信号量控制并发请求数
- 实现按 token 数的预算型限速（TPM 模拟）
- 验证限速器在高并发下的正确性

## 功能需求

1. **令牌桶（RateLimiter.py）**
   - `acquire(tokens=1)`：不足则阻塞等待到可满足；支持 `rate`（每秒令牌）与 `burst`（桶容量）
   - 线程安全（Lock/Condition）；`try_acquire(timeout)` 非阻塞变体
2. **并发控制（ConcurrencyLimiter.py）**
   - 基于 `threading.BoundedSemaphore` 的 `with` 用法封装，限制同时在途请求数
3. **TokenBudget（token_budget.py）**
   - 预算型：每分钟 TPM 预算，请求前按预估 token 扣减（不足则等待），响应后按实际 usage 校正
4. **集成与压测（ratelimit-lab.md）**
   - LLMClient 可选接入三限速器；Mock 端统计实际 RPS
   - 实验：50 线程压 10 RPS 限速 → 实测 RPS≈10 的曲线
   - TPM 实验：每请求 100 token 预算、TPM=600 → 实测分钟吞吐 ≈6 请求
5. **429 协同**
   - 限速器与 07 的重试协同：仍收到 429 时自适应降速（简单 AIMD：成功+10% 上限，429 减半）

## 输入

- 压测参数：线程数、目标 RPS、TPM 预算
- Mock 请求计数端点（`/stats`）

## 输出

- 三个限速组件实现；ratelimit-lab.md 数据（RPS 曲线/429 次数）

## 约束

1. Python 3.10+；限速器零依赖（标准库实现）
2. acquire 的等待可被外部事件中断（优雅关闭）
3. 统计口径：Mock 端每秒计数窗口

## 性能要求

- 限速器自身开销 <0.1ms/次
- 目标 RPS 偏差 ≤±10%（稳态窗口）

## 异常情况

- 非法参数（rate≤0、tokens<0）抛 ValueError
- try_acquire 超时返回 False 而非阻塞
- TPM 预算单请求超过整桶时抛错（不可能满足的请求提前拒绝）

## 验收标准

1. 令牌桶速率控制达标（曲线数据）
2. 并发上限精确（在途数监控）
3. TPM 预算行为符合预期
4. AIMD 自适应在注入 429 后降速生效
5. 全部组件单测通过

## 测试要求

1. 令牌恢复速率验证（burst 用尽后按 rate 恢复）
2. 多线程 acquire 无竞态（总获取数守恒）
3. TPM 校正逻辑（预估 vs 实际 usage）

## 交付要求

1. `RateLimiter.py`、`ConcurrencyLimiter.py`、`token_budget.py`
2. `ratelimit-lab.md`、Mock /stats 端点
3. `test_ratelimit.py` 与压测脚本

## 提示

- 令牌桶两参数：稳态速率（长期平均）与突发容量（瞬时容忍），生产默认 burst=rate×2
- TPM 比 RPM 更贴近计费现实：大 prompt 会瞬间吃光预算
- AIMD（加性增/乘性减）是 TCP 拥塞控制同款思想，简单且自稳
- 限速器放在"发送前"而不是"收到 429 后"，主动限速永远优于被动重试
