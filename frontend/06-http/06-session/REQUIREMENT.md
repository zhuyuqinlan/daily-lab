# Session

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Session 用"服务端存状态 + Cookie 存钥匙"补全无状态：登录后服务端建 session，客户端只带 session id。本任务实现完整登录会话，并与 JWT 方案（前端常见替代）对比。

## 目标
完成本任务后，你将能够：
- 实现基于 Cookie 的登录会话（内存版）
- 实现 session 生命周期（创建/校验/续期/销毁）
- 对比 Session 与 JWT 的取舍
- 处理登录态的前端体验（登录页/拦截/登出）

## 功能需求
1. **Session 服务端（server.js auth 模块）**
   - POST /api/login（用户名密码校验，内存用户表）→ 生成 session（Map 存储）→ Set-Cookie sid（HttpOnly+SameSite=Lax）
   - 中间件：受保护接口校验 sid → 无效 401；/api/logout 销毁；滑动续期（每次访问续期）
2. **前端登录流（login.html + js）**
   - 登录表单→fetch POST（credentials: same-origin 说明）→成功跳转个人页
   - 受保护数据拉取：401 时的拦截跳登录；登出按钮
3. **生命周期实验（session-lab.md）**
   - Cookie 删除后的 401（钥匙丢了）；续期观察（Expires 变化）；多标签共享会话验证
4. **Session vs JWT 对比（session-vs-jwt.md）**
   - 存储位置/服务端状态/跨域/注销（JWT 撤销难题）/扩展性五维对比表与选型建议

## 输入
- 05 的 Cookie 基础
- 内存用户表（admin/password）

## 输出
- 认证服务、前端登录流、对比文档

## 约束
1. 密码比对演示环境允许明文（生产 BCrypt 的注释声明）
2. sid 随机性足够（crypto.randomUUID）
3. 前端 fetch 同源凭据行为记录（credentials 各值的差异实验）

## 性能要求
- 登录/校验 ≤20ms（内存版）

## 异常情况
- credentials: omit 导致 cookie 不带的经典 401 复现
- 会话固定攻击的防护讨论（登录后换 sid）
- 多实例部署的 session 共享问题（粘性/集中存储讨论）

## 验收标准
1. 登录-访问-登出全流程可演示
2. 生命周期实验（丢失/续期/多标签）齐全
3. 前端 401 拦截体验正确
4. 五维对比表结论合理
5. 凭据发送行为实验记录

## 测试要求
1. 全流程 curl + UI 记录
2. credentials 差异实验
3. 续期观察证据

## 交付要求
1. server.js auth 模块 + login.html
2. `session-vs-jwt.md`
3. 实验证据

## 提示
- Session 的比喻："服务端保管柜 + 客户端寄存牌"——牌丢了东西还在，但取不出；销毁即作废
- fetch 的 credentials 默认是 same-origin（现代浏览器）：跨域调接口忘了带 cookie 的 401 是新手第一坑
- 登录后换 sid（会话固定防护）：一行代码防一类攻击
- JWT vs Session 的选择本质："服务端愿不愿意记住你"——无状态扩展性 vs 可撤销性的权衡
