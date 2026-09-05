# Service Worker

## 难度: ★★★★☆ | 预计时间: 4-6小时

## 背景

Service Worker 是"可编程的代理服务器"：拦截页面全部网络请求（fetch 事件）、独立生命周期、离线可用的基石。它把缓存策略从"声明式头"升级为"代码级决策"——PWA 的心脏。

## 目标
完成本任务后，你将能够：
- 注册 SW 并管理其生命周期（install/activate/update）
- 实现 fetch 拦截的三种缓存策略（cache-first/network-first/stale-while-revalidate）
- 实现离线可用与版本更新流程
- 调试 SW（Application 面板/update on reload）

## 功能需求
1. **生命周期管理（sw-registration.ts）**
   - 注册/等待/激活/接管（clients.claim）；更新检测与"新版本可用"提示（skipWaiting 的权衡记录）
   - 版本化缓存命名与旧缓存清理（activate 阶段）
2. **缓存策略路由（sw-strategies.ts）**
   - 按请求类型路由：静态资源→cache-first（版本内）、API GET→stale-while-revalidate、API 写→直通网络
   - 三策略实现 + 失败兜底（离线 fallback 页面）
3. **离线与更新实验（sw-lab.md）**
   - 离线（DevTools offline）访问全站：可用的页面与资源的清单验证
   - 版本更新：改 SW 文件→更新提示→刷新生效的全流程（update on reload 调试模式记录）
4. **观察与调试**
   - Application 面板：SW 状态/缓存内容/离线模拟；sw 的 console 隔离
5. **策略选型笔记（sw-strategy-notes.md）**
   - 三策略的适用资源矩阵；SW 的坑（作用域/HTTPS/首次不拦截）汇总

## 输入
- 菜谱站（h2/https 环境，复用 06-09）
- 缓存 API

## 输出
- SW 实现、离线演示、更新流程

## 约束
1. 缓存版本化（策略变更必换缓存名——旧缓存清理证据）
2. skipWaiting 的权衡显式决策（用户可能在用半旧资源）
3. SW 必须优雅降级（不支持环境的功能开关）

## 性能要求
- 二次访问静态资源全部 cache-first（Network 证据）；API SWR 下弱网可用

## 异常情况
- SW 更新不生效的经典坑（字节级比对/24h 强制更新）记录
- 缓存污染（旧 API 响应）的策略失误案例
- 双击刷新/隐私模式的 SW 行为差异

## 验收标准
1. 生命周期全流程可观察（安装/激活/更新）
2. 三策略按路由正确生效（证据）
3. 离线全站可用（清单验证）
4. 版本更新全流程演示
5. 选型笔记与坑清单完整

## 测试要求
1. 离线清单验证
2. 更新流程时序
3. 三策略路由验证

## 交付要求
1. sw.js + 注册代码 + 策略模块
2. `sw-lab.md`、`sw-strategy-notes.md`
3. 离线/更新证据

## 提示
- SW 的本质是"装在浏览器里的反向代理"：每个请求先过你的 fetch 事件——缓存策略从配置变成了代码
- 三策略一句话：cache-first 快但可能旧（静态资源+hash 名完美搭配）、network-first 新但慢（API 数据）、SWR 两者兼得（先旧后新）
- SW 更新的"24 小时字节比对"是调试噩梦：Application 面板的 Update on reload 是解药
- 首次注册不拦截当前页（要等激活）：这是 SW 的"慢热"——clients.claim 与刷新的语义要理解
