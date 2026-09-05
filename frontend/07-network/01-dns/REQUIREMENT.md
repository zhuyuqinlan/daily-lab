# DNS

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

DNS 把域名译成 IP，是网络请求的第一跳。前端视角：DNS 解析耗时影响 TTFB、dns-prefetch 可提前、解析失败是"打不开"的常见根因。

## 目标
完成本任务后，你将能够：
- 用 dig/nslookup 观察解析链路与记录类型
- 用 DevTools 分析 DNS 耗时
- 应用 dns-prefetch/preconnect 优化
- 排查 DNS 相关故障

## 功能需求
1. **解析实验（network-lab.md）**
   - dig 全记录：A/AAAA/CNAME/MX/TXT 各一；+trace 的根→TLD→权威链路
   - TTL 观察（两次查询对比缓存命中）
2. **耗时分析**
   - DevTools Network Timing 的 DNS 段（首次访问 vs 二次）；Resource Timing API 的 domainLookupStart/End 读取
3. **优化实验**
   - dns-prefetch 与 preconnect 对第三方域名的效果（多域名页面 Network 对比）
   - hosts 劫持实验（本地域名指向自建服务——污染与调试的正反两用）
4. **故障排查演练**
   - 场景：解析失败/解析到错误 IP/缓存陈旧——模拟与排查链（复用 19-06 四步法）

## 输入
- 真实域名（dig 实验）+ 本地 hosts 实验
- 多域名测试页

## 输出
- 实验、优化页、排查记录

## 约束
1. dig 输出原文粘贴并逐段解读
2. DNS 耗时数据以 Resource Timing 为准（不止看截图）
3. hosts 实验后必须还原（备份记录）

## 性能要求
- preconnect 生效证据（DNS 段提前/缩短）

## 异常情况
- DNS 缓存层级（浏览器/系统/运营商）的排查记录
- hosts 修改后浏览器仍用旧 IP（缓存刷新）的坑
- CNAME 链过长的耗时影响

## 验收标准
1. 五种记录类型解析记录齐全
2. DNS 耗时数据（首次/缓存）完整
3. preconnect 优化有前后对比
4. 三个故障场景排查闭环
5. hosts 还原确认

## 测试要求
1. dig 记录粘贴
2. Timing 对比截图
3. hosts 备份与还原

## 交付要求
1. `network-lab.md`
2. 优化页 diff
3. 排查演练记录

## 提示
- DNS 是"第一个等待"：用户感觉的"网站慢"很多是 DNS 慢——Resource Timing 的 domainLookup 段会说实话
- dns-prefetch/preconnect 的区别：预告解析 vs 全套握手——关键第三方域用后者
- TTL 是缓存的"保鲜期"：故障切换改 DNS 后要等 TTL 过期——排查"怎么还不生效"先看 TTL
- hosts 是最古老的调试开关：白名单调试与恶意劫持共用同一机制——用完记得还原
