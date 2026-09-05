# CSP

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

CSP（内容安全策略）是浏览器侧的"白名单防火墙"：声明哪些来源的脚本/样式/资源允许加载执行。它不阻止注入发生，但让注入"无法执行"——XSS 的最后防线。本任务从 Report-Only 起步逐步收紧。

## 目标
完成本任务后，你将需要：
- 设计并部署 CSP（report-only→enforce 渐进）
- 处理 CSP 与现代开发的冲突（内联/框架 HMR）
- 用 report-uri 收集违规并调优
- 建立 CSP 策略文档

## 功能需求
1. **渐进部署（csp-rollout.md）**
   - 阶段 1：Content-Security-Policy-Report-Only + report-uri（本地收集端）——观察两周式报告
   - 阶段 2：按报告调优→enforce；每阶段的违规数据记录
2. **策略设计（csp-policy.md）**
   - 指令清单：default-src/script-src（nonce/hash 讨论）/style-src/img-src/connect-src/frame-ancestors——每条的决策
   - 'unsafe-inline'/'unsafe-eval' 的依赖排查（框架 HMR/devtools 的需求）——dev 与 prod 双策略
3. **nonce/hash 实践**
   - nonce 方案：服务端每次生成+脚本携带——绕过 unsafe-inline 的正规路径实现
   - hash 方案：静态脚本的固定 hash（生成工具）实验
4. **攻击验证**
   - 复用 17-01 的注入载荷：enforce 后全部被拦（console 证据）——CSP 作为最后防线的实证
5. **调优记录（csp-lab.md）**

## 输入
- 17-01 靶场与菜谱站
- 本地收集端点

## 输出
- 双策略配置、nonce/hash 实现、调优记录

## 约束
1. 渐进流程真实执行（report-only 数据→收紧）
2. dev/prod 双策略分离（HMR 与安全的平衡记录）
3. 注入载荷在 enforce 下的拦截证据齐全

## 性能要求
- 无特殊性能要求

## 异常情况
- 框架 dev 模式（HMR/Vite）与 CSP 的冲突处理（dev 放宽/prod 收紧）
- report-uri 的采样噪声（合法但未声明的来源）归因
- nonce 与缓存的冲突（CDN 缓存了带 nonce 的页面）

## 验收标准
1. 渐进部署两阶段执行（报告数据）
2. 策略文档每条指令有决策理由
3. nonce/hash 方案实现并验证
4. 注入拦截证据齐全
5. dev/prod 双策略落地

## 测试要求
1. report-only 报告样例
2. nonce 脚本执行证明
3. 注入拦截截图

## 交付要求
1. CSP 配置（双模式）+ nonce 实现
2. `csp-policy.md`、`csp-rollout.md`、`csp-lab.md`
3. 收集端点代码

## 提示
- CSP 的定位："不阻止投毒，但让毒药失效"——XSS 注入的脚本没有合法来源就跑不起来
- 渐进式部署是 CSP 落地的唯一现实路径：Report-Only 跑两周看报告→逐条放行→enforce——一步到位必然误伤
- nonce 是 unsafe-inline 的正规替代：每响应生成随机 nonce、脚本携带、头声明——缓存与它有仇（nonce 变了）
- dev/prod 双策略是框架现实：HMR 需要 unsafe-eval——开发放宽、生产收紧，但要防"dev 配置泄漏到生产"
