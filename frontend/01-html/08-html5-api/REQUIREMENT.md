# HTML5 API

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

HTML5 不只是新标签，更是一批浏览器能力 API：地理定位、拖放、历史管理、存储、Canvas。本任务用零框架 JS（允许，因主题即 API）为菜谱站添加"原生能力"——理解浏览器能免费给什么。

## 目标
完成本任务后，你将能够：
- 使用 Geolocation/Drag and Drop/History/Canvas/Web Storage 五类 API
- 处理权限、降级与错误（API 被拒/不支持时）
- 理解这些 API 的安全约束（HTTPS 要求/用户手势）
- 建立渐进增强意识（API 不可用页面仍可用）

## 功能需求
1. **附近菜市场（Geolocation）**
   - geolocation.html：按钮触发定位→显示经纬度→（无地图 API 条件下）展示到"预设市场坐标"的距离计算（Haversine 公式纯 JS）
   - 权限拒绝/不支持/超时三分支 UI
2. **拖放排序菜谱（Drag and Drop）**
   - dnd.html：今日菜谱清单可拖拽排序（dragstart/dragover/drop 全事件链），顺序持久化到 localStorage
   - 触屏不可用的降级说明（上下移动按钮兜底）
3. **浏览历史（History API）**
   - history.html：筛选菜谱（分类/难度）时 pushState 更新 URL 查询参数，前进后退可用，刷新后状态还原（从 URL 读初始状态）
4. **Canvas 装饰（canvas.html）**
   - 简单手绘板（Canvas 2D：画线/清空/笔色），导出 PNG 下载
5. **实验（html5api-lab.md）**
   - 各 API 的权限/降级/安全约束记录（file:// 与 http:// 行为差异等）
   - localStorage 容量与序列化陷阱（存对象须 JSON）

## 输入
- 菜谱数据（复用 content-seed）
- 模拟市场坐标常量

## 输出
- 五个功能页面、实验记录

## 约束
1. 原生 JS 允许（本任务主题即 API），但零框架；渐进增强：JS 失效时核心内容仍可读
2. Geolocation 必须用户点击触发（不自动请求）
3. 全部 API 调用有 try/feature-detect 保护

## 性能要求
- 无特殊性能要求

## 异常情况
- 定位在 http:// 非 localhost 下的不可用记录（安全上下文）
- 拖放在移动端的失效与按钮兜底
- history.pushState 在 file:// 下的限制记录

## 验收标准
1. 五个功能全部可演示（含降级分支）
2. 权限拒绝路径 UI 友好
3. 拖拽排序持久化生效（刷新后保持）
4. 前进/后退/刷新状态还原正确
5. 实验记录含安全约束总结

## 测试要求
1. 每功能的三分支（成功/拒绝/不支持）
2. 持久化与状态还原
3. file:// 与 http:// 差异记录

## 交付要求
1. recipes/ 五个 API 页面
2. `html5api-lab.md`
3. JS 文件（内联或独立均可，注明选择）

## 提示
- 浏览器原生 API 是"免费的超级能力"：定位/拖放/存储不用任何库——先知道有，再谈用什么框架封装
- 权限类 API（定位）的三分支 UI 是基本功：拒绝不是错误，是用户的选择
- History API 让筛选"可分享可回退"：URL 就是状态——SPA 路由的全部思想从这里开始
- Canvas 的坐标系与像素思维是 WebGL（18 阶段）的地基，现在打牢
