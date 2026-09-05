# HTTP 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

HTTP 是前端的日常语言：请求-响应、无状态、明文报文。本任务用本地服务器 + curl + DevTools Network 建立对 HTTP 报文的第一手体感——"看得见字节"才算入门。

## 目标
完成本任务后，你将能够：
- 说出 HTTP 请求-响应模型与无状态含义
- 用 curl 与 DevTools Network 观察真实报文
- 区分 HTTP 方法语义与幂等性
- 本地搭建静态/接口服务

## 功能需求
1. **本地服务（server.js Node http 或 python http.server）**
   - 静态文件服务 + 两个接口：/api/recipes（GET JSON）、/api/echo（POST 回显请求体与头）
2. **curl 报文实验（http-lab.md）**
   - curl -v 全报文观察：请求行/头/体与响应三部分；-X/-d/-H/-i 的使用
   - 各方法各发一次（GET/POST/PUT/DELETE/OPTIONS）记录响应差异
3. **DevTools Network 实验**
   - 菜谱站加载全过程的 Network 记录：各列（状态/类型/大小/时间）解读
   - Preserve log 与 Disable cache 的作用演示
4. **幂等性讨论**
   - 五方法的幂等/安全属性表；重试场景的方法选择结论

## 输入
- 菜谱站静态资源
- Node 18 或 Python3

## 输出
- 本地服务、实验记录

## 约束
1. 全部观察基于真实报文（curl -v 输出与 Network 截图）
2. 接口返回规范 JSON（Content-Type 正确）
3. 实验记录三段式（操作/输出/结论）

## 性能要求
- 静态服务本地响应 ≤10ms

## 异常情况
- 端口占用的排查（复用 19-06 思想）
- 跨源请求的 CORS 报错初见（本任务记录现象，07 任务详解）
- curl 中文编码问题

## 验收标准
1. 本地服务可用且接口规范
2. 五方法报文观察记录完整
3. Network 面板各列解读准确
4. 幂等性表格与重试结论合理
5. 实验记录可复现

## 测试要求
1. curl 全报文粘贴
2. Network 截图
3. 幂等性表

## 交付要求
1. server.js + 启动说明
2. `http-lab.md`
3. 证据存档

## 提示
- curl -v 是 HTTP 的显微镜：请求行、头、体三段结构与空行分隔，看一次胜读十遍
- 无状态是 HTTP 的"金鱼记忆"：服务器不记得你——Cookie/Session/Token 都是在为它补记忆
- 幂等性决定重试策略：GET/PUT/DELETE 放心重试，POST 三思——这是分布式系统的第一课
- Network 面板是前端的 HTTP 教科书：每一次页面加载都是几十个请求的现场教学
