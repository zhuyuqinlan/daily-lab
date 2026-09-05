# BOM

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

BOM（浏览器对象模型）是 JS 与浏览器交互的桥：location/history/navigator/screen/timer。它没有统一标准却无处不在——URL 操作、导航管理、环境探测、定时调度都靠它。

## 目标
完成本任务后，你将能够：
- 熟练操作 location（解析/跳转/参数处理）
- 使用 history 与导航状态管理（配合 08-history 的衔接）
- 掌握定时器（setTimeout/setInterval 的语义与陷阱）
- 进行环境探测（navigator/screen）并理解其边界

## 功能需求
1. **location 实践（labs/bom-lab.html）**
   - URL 全解析（协议/路径/查询/哈希）；URLSearchParams 的规范参数处理（复用 08-history 衔接）
   - 三种跳转的差异：location.href/assign/replace（后退行为差异实验）
2. **定时器陷阱实验**
   - setInterval 的"堆积"问题（任务耗时>间隔时）复现与自校正方案（递归 setTimeout）
   - setTimeout 的最小延迟与节流（后台标签页）记录
3. **navigator 探测**
   - UA 的不可靠性（伪造实验）→ 特性检测的正确姿势（'serviceWorker' in navigator）
   - 在线/离线事件（navigator.onLine）一例
4. **综合：菜谱站应用**
   - 分享按钮（clipboard API 定位说明 + location 复制）、"返回列表"用 history.back 的状态保持验证

## 输入
- 菜谱站

## 输出
- 实验页面、应用接入、笔记

## 约束
1. URL 参数处理一律 URLSearchParams（禁手写 split）
2. 定时器使用递归 setTimeout 模式（除非明确接受堆积语义）
3. 环境判断一律特性检测（UA 仅作统计参考并注释）

## 性能要求
- 无特殊性能要求

## 异常情况
- setInterval 堆积导致的"越跑越多"复现
- history.back 在直接打开详情页时无处可退的兜底
- location.hash 与 history.pushState 的混用冲突记录

## 验收标准
1. location 三种跳转差异验证
2. 定时器堆积复现与自校正实现
3. 特性检测姿势正确（UA 伪造实验证明）
4. 菜谱站三处 BOM 应用落地
5. URL 参数处理规范化

## 测试要求
1. 跳转后退行为记录
2. 堆积复现数据
3. 特性检测 vs UA 对照

## 交付要求
1. `labs/bom-lab.html` + 应用接入
2. `bom-notes.md`
3. 实验证据

## 提示
- location.replace 的"抹掉历史"特性：登录跳转用它，后退就不会回到登录页
- setInterval 的堆积是隐形炸弹：任务 1.5 秒、间隔 1 秒，队列越排越长——递归 setTimeout 是正统解
- UA 嗅探是上个时代的遗产：浏览器随便伪造——'xx' in navigator 的特性检测永远更可靠
- BOM 没有标准但有习惯：URL 用 URLSearchParams、环境用特性检测、定时用递归模式
