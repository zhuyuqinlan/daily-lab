# Spring Security + JWT 认证

> **优先级：P0** | 面试必考，几乎所有 Java 后端项目都需要权限认证

## 学习目标
- 理解认证（Authentication）与授权（Authorization）的区别
- 用 Spring Security 搭建完整的登录认证流程
- 实现 JWT Token 的生成、解析、刷新机制
- 掌握接口级权限控制（基于注解或 URL 拦截）

## 学习内容
- Spring Security 核心组件：SecurityFilterChain、AuthenticationManager、UserDetailsService
- JWT 原理：Header.Payload.Signature 结构、HS256 签名算法
- 登录流程：用户名密码校验 → 生成 JWT → 返回前端
- 请求鉴权：JWT 拦截器解析 Token → 加载用户权限 → 放行或拒绝
- Token 刷新机制：Access Token + Refresh Token 双 Token 方案
- 权限控制：@PreAuthorize / @Secured 注解、基于角色的访问控制
- 常见安全防护：密码加密（BCrypt）、CSRF 防护、CORS 配置

## 可选替代方案
- Sa-Token：国内项目常用，API 更简洁，学习成本更低
- 如果时间紧张，可先用 Sa-Token 完成项目，再补 Spring Security 原理

## 验收标准
- [ ] 搭建完整的 Spring Security + JWT 认证项目，能跑通注册→登录→鉴权全流程
- [ ] 实现 Access Token 过期后用 Refresh Token 换取新 Token
- [ ] 实现接口级权限控制：不同角色访问不同接口，无权限返回 403
- [ ] 密码使用 BCrypt 加密存储，不存明文
- [ ] 能在面试中说清 JWT 的优缺点、Token 存放位置（Cookie vs LocalStorage）的安全考量
- [ ] 能说出 Spring Security 过滤器链的执行流程
