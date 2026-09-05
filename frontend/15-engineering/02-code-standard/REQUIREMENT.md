# 代码规范

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

代码规范=一致性基础设施：命名/注释/组件写法/提交信息都有约定。规范的落地靠"工具链自动化"（lint/format/hook）而非"人肉 review"——能自动的绝不靠自觉。

## 目标
完成本任务后，你将能够：
- 制定前端代码规范文档（分级：强制/建议/参考）
- 用工具链自动化规范（eslint/stylelint/prettier/husky）
- 规范提交信息（conventional commits）
- 处理存量代码的规范收敛（基线策略）

## 功能需求
1. **规范文档（CODE_STANDARD.md）**
   - 分级：强制（工具拦截）/建议（review 提醒）/参考——命名（组件/变量/CSS 类）/注释（何时写）/组件书写顺序
2. **工具链（复用 13-08 扩展）**
   - eslint+stylelint+prettier 全家桶；husky+lint-staged（提交前只查改动文件）；commitlint（提交信息校验）
3. **提交规范**
   - conventional commits：feat/fix/chore 的使用练习（10 条历史提交改写）——与 changelog 生成的联动说明
4. **存量收敛策略（legacy-strategy.md）**
   - 全量 format 一次（独立提交）+ lint 基线（存量错误豁免清单——只增不减策略）
5. **实验：规范的自动化验证**
   - 故意违规提交（未过 hook）的拦截演示

## 输入
- 菜谱站工程

## 输出
- 规范文档、工具链、提交规范

## 约束
1. 文档分级明确（强制项必须工具化）
2. lint-staged 只查增量（全量检查的时间成本对比）
3. commitlint 规则与 conventional 一致（负例拦截演示）

## 性能要求
- pre-commit 钩子 ≤10 秒（增量检查证据）

## 异常情况
- lint-staged 与格式化工具的配合（staged 文件回写）
- 存量豁免基线的"只增不减"维护
- conventional commits 中文/英文的选择与一致性

## 验收标准
1. 规范文档三级分明且工具化对应
2. 工具链全链（commit 拦截演示）
3. 提交规范负例拦截生效
4. 存量收敛策略执行（基线文件）
5. 文档与工具配置一致

## 测试要求
1. 拦截演示记录
2. hook 耗时数据
3. 豁免清单核对

## 交付要求
1. CODE_STANDARD.md + 配置文件
2. `legacy-strategy.md`
3. 演示记录

## 提示
- 规范的三级分类是落地关键："强制的交给机器、建议的交给 review、参考的写在文档"——全靠自觉的规范等于没有规范
- lint-staged 的哲学："只体检改动的地方"——pre-commit 十秒内完成，规范才不招人烦
- conventional commits 的红利在下游：自动 changelog、版本号决策（semantic-release 思想）、提交历史可读——格式即基础设施
- 存量代码的收敛靠"基线冻结"：存量错误登记在案、只许减少不许新增——比一次性大重构现实得多
