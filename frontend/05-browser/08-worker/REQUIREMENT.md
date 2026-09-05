# Web Worker

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

主线程单线程，重计算会冻结 UI。Web Worker 提供真正的后台线程：postMessage 通信、无 DOM 访问、独立脚本。本任务把菜谱站的"重活"搬进 Worker。

## 目标
完成本任务后，你将能够：
- 创建与管理 Dedicated Worker（脚本/模块型）
- 设计消息协议与错误传递
- 用 Transferable/Structured Clone 优化数据传递
- 判断"什么该进 Worker"与降级策略

## 功能需求
1. **Worker 基础（labs/worker-lab.html）**
   - 质数计算任务：主线程版（UI 冻结复现）vs Worker 版（流畅）对比——Performance 证据
   - 消息协议：{type, taskId, payload}；主线程 Promise 包装（taskId 配对）
2. **数据传递**
   - 结构化克隆的成本（1 万条菜谱对象传递耗时）；ArrayBuffer Transferable 的零拷贝对比
   - 函数不能直接传（序列化限制）的记录
3. **错误与生命周期**
   - Worker 内异常的 onerror 传递；terminate 的使用场景；模块型 Worker（importScripts vs type:module）
4. **实战：菜谱营养分析**
   - 千份菜谱营养统计搬进 Worker：进度上报（progress 消息）、结果回传渲染
5. **判断框架（worker-notes.md）**
   - "进 Worker 三问"：计算 >50ms？无需 DOM？数据可序列化？——决策表

## 输入
- 菜谱数据（可扩充至万条）

## 输出
- Worker 实现、对比证据、决策表

## 约束
1. 消息协议带 taskId 配对（复用 04-04 思想）；错误必须回传主线程呈现
2. 主线程版本作为对照保留（数据要可复现）
3. Worker 文件同源（部署说明记录）

## 性能要求
- Worker 版任务期间主线程帧率正常（面板证据）；1 万条传递 ≤100ms（Transferable）

## 异常情况
- Worker 内 fetch 的可用性（现代浏览器支持）与限制记录
- 消息丢失的防御（taskId 超时）
- SharedArrayBuffer 的安全限制（COOP/COEP）说明

## 验收标准
1. 冻结复现 vs Worker 流畅的对照证据
2. 协议配对与错误传递健壮
3. Transferable 收益数据完整
4. 营养分析实战落地（进度可见）
5. 决策表可执行

## 测试要求
1. 主线程/Worker 帧率对比
2. 克隆 vs Transfer 耗时
3. 错误传递验证

## 交付要求
1. `labs/worker-lab.html` + worker 脚本 + 实战接入
2. `worker-notes.md`
3. Performance 证据

## 提示
- Worker 的判断口诀："算得久、碰不到 DOM、数据搬得动"——三问全 yes 就搬进去
- postMessage 是结构化克隆不是引用传递：大数据走 Transferable（ArrayBuffer）零拷贝
- Worker 没有 DOM/window：这不是限制是设计——纯计算纯净地跑，UI 死活与它无关
- taskId 配对让异步 Worker 调用"Promise 化"：和 MCP 的消息配对是同一个思想
