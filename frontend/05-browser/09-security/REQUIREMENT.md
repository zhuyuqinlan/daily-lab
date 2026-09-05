# 安全

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

浏览器侧的三大威胁：XSS（脚本注入）、CSRF（伪造请求）、点击劫持。防御都是"本地学习"：在自己的页面注入演示 XSS 原理、实现防御（转义/CSP/HttpOnly/SameSite），不针对任何真实站点。

## 目标
完成本任务后，你将能够：
- 复现并解释 XSS 三类形态（存储/反射/DOM 型）
- 实现 XSS 防御（转义/CSP/DOMPurify 思想）
- 解释 CSRF 机制与防御（SameSite/Token）
- 建立前端安全检查清单

## 功能需求
1. **XSS 本地实验（labs/xss-lab.html，仅本地）**
   - 存储型模拟：localStorage 存"评论"含 <script>/<img onerror>，渲染时注入执行（自伤演示）
   - 防御对比：textContent 渲染 / 转义函数 / DOMPurify 白名单清洗（CDN 引入，记录依赖）
   - CSP meta 标签：inline script 被拦截的证据（console 报错）
2. **CSRF 原理与防御（本地模拟）**
   - 两页面模拟：恶意页自动提交表单到"目标页"接口；防御：SameSite cookie 语义说明 + CSRF token 校验（本地模拟）
3. **点击劫持（clickjacking）**
   - iframe 套透明层的演示；X-Frame-Options/frame-ancestors 防御说明
4. **其他防线速览（security-checklist.md）**
   - postMessage 的 origin 校验、依赖完整性（SRI）、open 重定向、第三方脚本风险
5. **检查清单**
   - 前端安全 10 条自查（输入渲染/依赖/存储敏感数据/CSP…）

## 输入
- 自建演示页面与模拟后端页
- 本地服务器

## 输出
- 实验页面组、防御实现、清单

## 约束
1. 全部攻击演示仅限本地自建页面（学习用途声明）
2. 转义函数自实现并与 DOMPurify 对照（差异记录）
3. CSP 报错证据留存（console 拦截截图）

## 性能要求
- 转义函数 ≤0.1ms/条；DOMPurify 清洗 100 条 ≤50ms

## 异常情况
- CSP 部署的"误伤自己"（合法 inline 被拦）调参记录
- DOMPurify 与自写转义对 SVG/属性的处理差异
- localStorage 存 token 的 XSS 风险讨论（与 HttpOnly cookie 对比）

## 验收标准
1. XSS 三形态复现+三种防御对比证据齐全
2. CSP 拦截证据与调参记录
3. CSRF 模拟与防御实验完成
4. 点击劫持演示与防御说明
5. 检查清单 10 条可执行

## 测试要求
1. 注入执行证据（对比防御后失效）
2. CSP 拦截截图
3. CSRF token 校验流程

## 交付要求
1. labs/ 安全实验页组
2. `security-checklist.md`
3. 防御实现代码

## 提示
- XSS 的唯一根源："把不可信数据当代码执行"——textContent 是默认答案，innerHTML 是例外并需清洗
- CSP 是纵深防御的最后一道墙：就算注入成功，inline 脚本被拦也白搭——但它需要调参耐心
- CSRF 的本质是"浏览器自动带凭证"：SameSite=Lax 已挡掉大半，Token 补齐剩余
- 学习姿势：在自己页面注入自己——本地靶场理解原理，生产上只做防御
