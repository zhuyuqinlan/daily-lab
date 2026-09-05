# Cookie

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Cookie 是 HTTP 无状态的记忆补丁：服务器下发、浏览器自动携带。属性（Domain/Path/Expires/Secure/HttpOnly/SameSite）决定了它的作用域与安全性。它是 Session 机制（06 任务）的载体。

## 目标
完成本任务后，你将能够：
- 设置与读取 Cookie（服务端 Set-Cookie 与客户端 document.cookie）
- 熟练使用六个 Cookie 属性并验证行为
- 理解 Cookie 的自动携带与作用域规则
- 分析 Cookie 的安全属性组合

## 功能需求
1. **Set-Cookie 实验（server.js /api/cookie）**
   - 基础下发与回读（请求头 Cookie 自动携带验证）
   - 属性逐个验证：Expires/Max-Age 过期、Domain 子域作用域、Path 前缀匹配、Secure（http 下的拒收）、HttpOnly（JS 读不到）、SameSite（Lax/Strict/None 的跨站行为）
2. **document.cookie 实验**
   - 客户端写/读/删（过期法）与封装（get/set/del 工具函数）
   - HttpOnly 的"看不见"验证（Network 有、JS 无）
3. **作用域与携带规则（cookie-lab.md）**
   - 子域共享实验（localhost 变体或说明）；路径实验（不同 path 的可见性）
   - SameSite 三值在"跨站请求"场景的行为矩阵（本地两端口模拟跨站）
4. **安全讨论**
   - Cookie vs localStorage 存 token 的对比表（XSS/CSRF 维度）——结论记录

## 输入
- 本地服务（02~04 基础）
- 双端口模拟跨站（localhost:3000 vs 127.0.0.1:4000）

## 输出
- Cookie 接口组、实验记录

## 约束
1. 每个属性验证一次"生效"与"不生效"（正反例）
2. 封装函数带 encodeURIComponent（中文/特殊字符）
3. SameSite=None 必须配合 Secure（协议要求记录）

## 性能要求
- 无特殊性能要求

## 异常情况
- 中文 Cookie 值的编码问题
- localhost 与 127.0.0.1 被视为不同站（SameSite 实验）的行为
- Expires 与 Max-Age 并存时的优先级

## 验收标准
1. 六属性正反例验证齐全
2. HttpOnly 的 JS 不可见验证
3. SameSite 行为矩阵完成
4. Cookie 封装工具可用
5. 存储对比结论合理

## 测试要求
1. 属性验证记录（Set-Cookie 头 + 行为）
2. 跨站矩阵截图
3. 封装函数测试

## 交付要求
1. server.js cookie 接口 + 封装 js
2. `cookie-lab.md`
3. 对比结论

## 提示
- Cookie 的本质："服务器说'记住这个'，浏览器每次都带回来"——自动携带既是便利也是 CSRF 的根源
- HttpOnly 是 XSS 的缓冲垫：JS 偷不走——敏感凭证首选
- SameSite=Lax 是现代浏览器默认：多数 CSRF 场景已被它挡住——但别依赖默认，显式声明
- 中文进 Cookie 必须编码：encodeURIComponent 是保险丝
