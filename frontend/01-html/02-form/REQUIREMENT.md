# 表单

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

表单是用户输入的入口，也是可访问性与前端校验的重灾区。label 关联、输入类型、原生校验、提交语义——每一项都影响可用性。本任务为菜谱站补一个"投稿菜谱"表单。

## 目标
完成本任务后，你将能够：
- 正确构建表单：label 关联/占位与标签的区分/fieldset 分组
- 使用 HTML5 输入类型与原生校验（required/pattern/min/max）
- 理解 form 的提交语义（action/method/name/submit）
- 用 DevTools 观察表单校验行为

## 功能需求
1. **投稿表单页（recipes/submit.html）**
   - 字段：菜名（text, required）、分类（select：四类）、难度（radio 组，fieldset+legend 分组）、耗时分钟（number, min=1 max=600）、食材（textarea）、辣度（range）、邮箱（email, required）、提交时间（datetime-local，只读展示）
   - 全部控件有 label 关联（for/id）；必填项视觉与语义双重标记
2. **原生校验实验（html-lab.md）**
   - 逐字段触发校验失败（空必填/邮箱格式/超范围数字），记录浏览器提示行为
   - pattern 的使用一例（菜名禁用特殊字符）与正则说明
3. **提交行为实验**
   - method GET 与 POST 的 URL/载荷差异（本地 python http.server + DevTools Network 观察）
   - name 缺失的字段不会出现在提交数据中（实验验证）
4. **可访问性检查**
   - 键盘 Tab 顺序走完整个表单；屏幕阅读器语义（label 关联用 DevTools accessibility 面板验证）

## 输入
- 字段需求清单（requirements.md 内置本文件）
- 本地静态服务器（python -m http.server）

## 输出
- submit.html、实验记录

## 约束
1. 纯 HTML 零 JS（校验全部原生）；允许零星内联演示样式但不作为依赖
2. 不使用 table 布局表单
3. 每个 input 必须有 label（显式 for 或包裹式）

## 性能要求
- 无特殊性能要求

## 异常情况
- placeholder 被误当 label 的可访问性问题记录
- radio 组缺少 fieldset/legend 的语义缺失对比
- number 输入中文输入法的行为记录

## 验收标准
1. 全部控件 label 关联（accessibility 面板验证）
2. 三类原生校验全部生效并有记录
3. GET/POST 差异实验数据完整
4. 键盘可完整操作表单
5. W3C 校验通过

## 测试要求
1. 校验触发清单（每字段）
2. 提交载荷观察（Network 面板截图）
3. Tab 顺序记录

## 交付要求
1. recipes/submit.html
2. `html-lab.md`
3. 校验与提交的截图记录

## 提示
- label 是表单可访问性的地基：点击 label 聚焦控件是"关联正确"的快速自检
- placeholder 是提示不是标签：输入后消失的它承担不了 label 的职责
- 原生校验先行：能 required/type="email" 解决的不要幻想 JS——渐进增强从这里开始
- name 属性是提交数据的"键名"：没有 name 的输入等于不存在
