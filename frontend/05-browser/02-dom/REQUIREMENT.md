# DOM

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

DOM 是 HTML 的内存对象模型：浏览器解析 HTML 生成树，JS 通过 DOM API 读写它。本任务深入 DOM 的树结构、节点类型、常见 API 与性能特性（复用 08-dom 的深入任务在此只做基础）。

## 目标
完成本任务后，你将能够：
- 解释 DOM 树与节点类型（Element/Text/Attribute）
- 熟练使用查询与遍历 API
- 掌握增删改的批量优化（fragment）
- 区分 HTML 属性与 DOM 属性（attribute vs property）

## 功能需求
1. **树结构实验（labs/dom-lab.html）**
   - childNodes 的"文本节点陷阱"（空白换行也是节点）vs children；nodeType 常量表验证
2. **查询 API 对比**
   - getElementById/querySelector/querySelectorAll（静态 NodeList）vs getElementsByClassName（动态 HTMLCollection）——动态性差异实验（查询后新增元素，旧集合是否包含）
3. **增删改实践**
   - 动态渲染菜谱列表：innerHTML vs createElement+fragment 的对比（安全转义/性能）
   - insertAdjacentHTML 的便利与风险
4. **attribute vs property 实验**
   - input 的 value：getAttribute vs .property 的差异（用户输入后）——经典差异复现
5. **笔记（dom-notes.md）**
   - API 选择决策表；XSS 警告（innerHTML 与用户数据）

## 输入
- 菜谱数据

## 输出
- 实验页面、笔记

## 约束
1. 动态渲染用户数据必须转义（textContent 或转义函数）
2. 查询 API 选择有理由（性能/动态性/可读性）
3. 全部实验结论有 console 证据

## 性能要求
- fragment vs 逐个 append 的耗时对比（千条数据）

## 异常情况
- 静态 vs 动态集合的差异引发的"漏元素"bug 复现
- innerHTML 的 XSS 注入演示（本地受控）
- 空白文本节点对 firstChild 的干扰

## 验收标准
1. 节点类型陷阱实验清晰
2. 查询 API 动态性差异验证
3. fragment 性能对比数据完整
4. attribute/property 差异复现
5. XSS 警告与转义实践落地

## 测试要求
1. 动态集合实验记录
2. 性能对比数据
3. 转义函数测试

## 交付要求
1. `labs/dom-lab.html` + js
2. `dom-notes.md`
3. 对比数据

## 提示
- childNodes 会"数上空格"：换行缩进都是文本节点——操作元素用 children 才干净
- querySelectorAll 返回静态快照、getElementsBy* 返回活集合：一个不会变、一个跟着 DOM 变——混用必踩坑
- 拼用户数据进 innerHTML 就是开 XSS 之门：textContent 是默认答案
- attribute 是 HTML 标签上的"字面值"，property 是内存对象里的"当前值"——input.value 输入后两者分道扬镳
