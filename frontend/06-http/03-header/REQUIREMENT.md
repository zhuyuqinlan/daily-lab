# 头部字段

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

HTTP 头是元数据协议：通用头/请求头/响应头/实体头各司其职。高频头（Content-Type/Cache-Control/CORS 系/UA/Authorization）决定了缓存、跨域、认证、协商的全部行为。

## 目标
完成本任务后，你将能够：
- 按类别梳理常用头字段与作用
- 实验验证关键头的行为（缓存头留 08 任务、CORS 留 07）
- 正确设置认证头与自定义头
- 建立"头部速查"笔记

## 功能需求
1. **头部分类笔记（headers.md）**
   - 四类头各列高频字段：作用/示例/常见坑（≥20 个字段）
2. **认证头实验**
   - /api/protected 接口：无 Authorization 401、Bearer 正确 200、错误 token 403——curl 全流程
   - Authorization: Basic 的编码构成（base64）与风险说明
3. **自定义头实践**
   - X-Request-Id 贯穿（客户端生成→服务端回显→日志关联）；自定义头与 CORS 的关联预告（simple header 概念）
4. **Server 端响应头**
   - 服务端设置 X-Powered-By 的信息泄漏讨论、Server 头的处理建议
5. **DevTools 头视图实验**
   - Request Headers/Response Headers 分区解读；"Provisional headers"的含义说明

## 输入
- 02 的服务

## 输出
- 认证接口、头部笔记

## 约束
1. 笔记中的每个字段都经实验验证（至少 curl 一次）
2. 认证失败语义正确（401 未认证 vs 403 无权限）
3. 自定义头加 X- 前缀的历史说明（现行规范已放开的注记）

## 性能要求
- 无特殊性能要求

## 异常情况
- Bearer 多个空格/大小写的容错行为
- 401 与 403 的语义混淆纠正实验
- Provisional headers 的误读解释

## 验收标准
1. 头部分类笔记 ≥20 字段且经实验
2. 认证三态（401/200/403）行为正确
3. X-Request-Id 全链路关联演示
4. 信息泄漏头的处理建议合理
5. DevTools 头视图解读完整

## 测试要求
1. 认证三态 curl 记录
2. X-Request-Id 贯通日志
3. 头字段验证清单

## 交付要求
1. server.js（protected 接口）
2. `headers.md`
3. 实验证据

## 提示
- 头是 HTTP 的"控制平面"：体是数据，头决定数据怎么被处理——缓存/跨域/认证全在头里
- 401 是"没带票"、403 是"票不够"：认证与授权的语义分界必须清楚
- X-Request-Id 是排障的生命线：客户端生成、服务端回显、日志关联——一次贯通终身受益
- Provisional headers 不是 bug：是请求还在排队或被拦截时的"预告片"
