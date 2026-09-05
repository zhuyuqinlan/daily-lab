# 请求响应

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

请求与响应各有三段：行/头/体。本任务深入构造与解析：报文格式规范、请求体的多种形态（表单/JSON/multipart）、响应体的类型与编码。

## 目标
完成本任务后，你将能够：
- 手写规范的请求与响应报文
- 处理四种请求体格式（urlencoded/JSON/multipart/raw）
- 理解 Content-Type 与内容协商（Accept）
- 解析响应体的类型判断与编码

## 功能需求
1. **回显接口增强（server.js /api/echo）**
   - 按请求 Content-Type 正确解析四种请求体并回显解析结果——四种客户端发送方式实验（curl 表单/JSON/multipart/文本）
2. **内容协商实验**
   - /api/recipes 支持 Accept: application/json vs text/html 返回不同格式（conneg 实现）
   - Accept-Language 的协商一例（中文/英文问候）
3. **报文构造练习**
   - 用 telnet/nc 手写完整 HTTP 请求（GET 与 POST 各一）观察原始响应
4. **实验记录（request-response-lab.md）**
   - 四种请求体的报文特征对比（边界/编码/头差异）
   - 常见错误：忘 Content-Type 导致的解析失败复现

## 输入
- 01 的服务基础

## 输出
- 增强服务、实验记录

## 约束
1. 服务端解析失败返回 415/400（语义正确）
2. 手写报文实验必须用 nc/telnet（原始字节体验）
3. 每种请求体至少一次"忘带头"的失败复现

## 性能要求
- 无特殊性能要求

## 异常情况
- multipart 边界解析的常见错误记录
- charset 缺失导致的中文乱码复现
- Content-Length 与实际体长不一致的连接行为

## 验收标准
1. 四种请求体解析正确（回显验证）
2. 内容协商两维生效
3. 手写报文实验成功
4. 失败复现与修复记录齐全
5. 状态码语义使用正确

## 测试要求
1. 四体格式回显记录
2. 协商结果对照
3. 手写报文粘贴

## 交付要求
1. server.js 增强版
2. `request-response-lab.md`
3. 实验证据

## 提示
- Content-Type 是报文的"说明书"：不发它，服务器只能猜——猜错就是 400 或乱码
- 表单默认 urlencoded、传文件必须 multipart、API 用 JSON：三种体的形态差异要在 Network 里亲眼看
- 内容协商（Accept 系头）是 HTTP 的优雅设计：同一个 URL，客户端要什么给什么
- 手写报文（nc）让你彻底脱敏：HTTP 没有魔法，就是文本协议加空行
