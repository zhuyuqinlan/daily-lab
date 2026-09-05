# Zustand

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Zustand 是"极简 React 状态库"：一个 create 函数、hook 直接用、无 Provider 无样板。它证明状态管理的核心可以极小——订阅机制 + 选择器粒度更新。本任务对比 RTK 感受"极简派"的设计取舍。

## 目标
完成本任务后，你将能够：
- 用 create 建 store（状态+动作一体）
- 用选择器控制订阅粒度（shallow 比较）
- 实现持久化与切片模式
- 对比 RTK 的取舍并形成选型结论

## 功能需求
1. **Store 实现（stores/）**
   - recipes/favorites 两个 store：状态+action 同文件；set 的不可变更新（函数式 set）
   - 切片模式（slice pattern）：大 store 按域拆分组合
2. **选择器粒度（zustand-lab.md）**
   - 默认严格相等：selector 返回新数组的过度渲染复现→shallow 比较修复（useShallow）
   - 与 RTK 的 selector 策略对照（缓存位置不同）
3. **持久化中间件**
   - persist 中间件（storage/版本/部分字段）——复用 04/05 的持久化对照
4. **对比与选型（rtk-vs-zustand.md）**
   - 样板量/心智/中间件生态/devtools/学习曲线五维对比；选型结论（按团队与规模）

## 输入
- 菜谱站 React 版与 RTK 成果

## 输出
- Zustand store、对比文档

## 约束
1. 状态更新函数式 set（不可变纪律同 RTK）
2. 订阅粒度实验正反例齐全（新数组陷阱）
3. 持久化版本字段处理 schema 迁移

## 性能要求
- shallow 修复后无关重渲染归零（计数证据）

## 异常情况
- selector 新数组导致的每渲染重跑复现
- get() 与 set() 在异步 action 的时序（过时快照问题）
- persist 的跨版本字段迁移

## 验收标准
1. 双 store+切片模式完成
2. 粒度实验正反例数据齐全
3. 持久化含版本迁移
4. 五维对比结论可执行
5. 与 RTK 的内核对照清晰

## 测试要求
1. 渲染计数对照
2. persist 迁移验证
3. 异步 action 时序实验

## 交付要求
1. stores/ Zustand 版
2. `zustand-lab.md`、`rtk-vs-zustand.md`
3. 证据存档

## 提示
- Zustand 的哲学："store 就是一个 hook"——没有 Provider 包裹、没有 action 仪式、选择器即订阅
- 新数组选择器是所有"选择器型状态库"的共同坑：默认严格相等下 filter 返回新引用=每次重渲——useShallow 是开关
- Zustand 与 RTK 的内核差异：订阅粒度（选择器即时比较）vs 派生缓存（memoized selector）——殊途同归的渲染优化
- 选型的心法："小团队要快选 Zustand，大团队要追溯选 RTK"——样板代码是成本也是审计线索
