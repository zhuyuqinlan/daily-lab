# 错误处理

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

错误处理是健壮性的骨架：Error 类型体系、try/catch 的正确用法、异步错误捕获、全局兜底与用户友好的错误呈现。目标："程序会失败，但用户不该看到白屏或沉默。"

## 目标
完成本任务后，你将能够：
- 使用 Error 类型体系（Error/TypeError/RangeError/自定义错误）
- 正确实施 try/catch（范围/清理/重抛）
- 捕获异步与全局错误（unhandledrejection/window.onerror）
- 设计用户友好的错误 UI

## 功能需求
1. **错误体系实践（labs/errors.html）**
   - 自定义错误类：`AppError extends Error`（code/userMessage）→ `NetworkError`/`ValidationError` 子类；instanceof 分流处理
   - 内置类型的使用场景：TypeError（参数）/RangeError（范围）
2. **try/catch 纪律实验**
   - 过宽 catch（吞掉一切）的危害演示；finally 的清理语义；错误重抛（catch 后 throw）保留堆栈
3. **异步错误捕获**
   - async 函数的 try/catch；Promise 链的 catch；全局兜底：window.addEventListener('unhandledrejection') 与 window.onerror 捕获演示
4. **错误 UI 三态**
   - 菜谱搜索的错误呈现：可重试按钮/错误码展示/用户话术（复用 07 异步）；错误日志 console（含上下文）与用户话术分离
5. **笔记（error-notes.md）**
   - 错误处理清单：何时抛/何时捕/何时兜底；自定义错误设计模板

## 输入
- 菜谱站搜索与模拟 API

## 输出
- 错误体系实现、三态 UI、笔记

## 约束
1. 禁止空 catch（每处 catch 必须处理或重抛并注释）
2. 用户话术与技术错误信息分离（userMessage 字段）
3. 自定义错误类必须继承 Error 并设 name

## 性能要求
- 无特殊性能要求

## 异常情况
- 吞错导致的"静默失败"现场演示
- async 错误未被 catch 的 unhandledrejection 捕获验证
- throw 字符串（非 Error）丢失堆栈的陷阱

## 验收标准
1. 自定义错误体系与 instanceof 分流正确
2. try/catch 纪律（无吞错）执行
3. 全局兜底捕获验证
4. 错误 UI 三态完整（含重试）
5. 笔记清单可用

## 测试要求
1. instanceof 分流断言
2. unhandledrejection 捕获记录
3. 三态 UI 切换

## 交付要求
1. `labs/errors.html` + errors js
2. `error-notes.md`
3. 搜索错误态接入 diff

## 提示
- catch 的三个问题：捕什么（范围最小化）、捕到怎么办（处理/重抛/上报）、给谁看（技术日志 vs 用户话术）
- throw 字符串是新手第一坑：它没有堆栈没有名字——永远 throw new Error()
- 全局兜底（unhandledrejection）是"安全网"不是"垃圾桶"：兜底要上报，不是静默
- 用户看到的错误要有"下一步"：能重试给重试，不能重试给指引——报错文案的三段式：发生了什么/为什么/怎么办
