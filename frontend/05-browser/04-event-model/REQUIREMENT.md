# 事件模型

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

事件是页面的神经：捕获→目标→冒泡的三阶段传播、事件对象、默认行为与传播控制。本任务吃透事件流模型（08-dom 的事件处理在此深入模型本身）。

## 目标
完成本任务后，你将能够：
- 用代码验证事件三阶段（捕获/目标/冒泡）
- 正确使用 stopPropagation/preventDefault 并区分语义
- 理解事件对象的常用字段（target/currentTarget/delegated）
- 设计事件驱动的组件交互

## 功能需求
1. **三阶段验证（labs/event-flow.html）**
   - 三层嵌套元素：capture 监听与冒泡监听的触发顺序实验（addEventListener 第三参）
   - stopPropagation 与 stopImmediatePropagation 的差异验证
2. **preventDefault 语义**
   - 表单提交/a 链接/拖放的默认行为阻止实验；"阻止默认≠阻止传播"的辨析演示
3. **target vs currentTarget**
   - 冒泡中两者差异（点击子元素时）的记录——为 08-05 委托铺垫
4. **自定义事件（CustomEvent）**
   - 菜谱收藏状态变化广播：detail 携带数据、多组件监听同一事件——解耦实践
5. **综合：键盘与组合事件**
   - 搜索框 Enter 触发/Esc 清空（keydown 与 input 的配合）

## 输入
- 菜谱站

## 输出
- 实验页面、自定义事件接入、记录

## 约束
1. 事件监听必须考虑清理（removeEventListener 对应，页面卸载场景说明）
2. preventDefault 的使用注释"阻止了什么默认行为"
3. 自定义事件带类型化 detail（JSDoc）

## 性能要求
- 无特殊性能要求

## 异常情况
- 忘记 preventDefault 导致表单刷新页面的经典事故复现
- stopPropagation 阻断第三方监听的副作用讨论
- 重复绑定导致的双触发（闭包注册两次）

## 验收标准
1. 三阶段顺序实验证据齐全
2. 两个 stop 语义区分清晰
3. preventDefault 场景与注释规范
4. 自定义事件解耦实践落地
5. 键盘组合交互可用

## 测试要求
1. 触发顺序 console 记录
2. stop 语义对照
3. 双触发 bug 复现与修复

## 交付要求
1. `labs/event-flow.html` + 收藏事件接入
2. 事件实验记录
3. 解耦设计说明

## 提示
- 事件流的记忆图：window→…→目标（捕获下潜）→…→window（冒泡上浮）——默认监听在冒泡阶段
- stopPropagation 是"不告诉别人"，preventDefault 是"别做默认的事"——两者独立，常被混为一谈
- target 是"被点的那个人"，currentTarget 是"正在处理的那个人"——委托机制的基石
- 自定义事件是零依赖的组件解耦：收藏状态变化广播出去，谁关心谁订阅
