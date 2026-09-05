# React 项目

## 难度: ★★★★☆ | 预计时间: 6-8小时

## 背景

本任务是 React 阶段毕业设计：完成与 Vue 版同规格的"菜谱站 React 完整版"——路由、多 Hook 架构、三态与错误边界、质量门禁，并产出与 Vue 版的全维度对比报告，完成"双框架通"的路线目标。

## 目标
交付"菜谱站 React 完整版"：≥4 视图路由、三态覆盖、错误边界、Hook 架构全落地，双框架对比报告。

## 功能需求
1. **路由（react-router）**
   - 视图：列表/详情/收藏/投稿；URL 驱动筛选（searchParams——复用 Vue 版同构）；守卫等价（loader/组件级判断）
2. **Hook 架构**
   - useRecipes/useFavorites/useTheme/useDebounce 全接入；收藏 reducer+Context（复用 07/08）
3. **交互完整性**
   - 三态+错误边界（ErrorBoundary class 组件——为什么它还是 class 的说明）
   - 性能：列表 memo 化实验（React.memo/useMemo/useCallback 三件套的使用与过度优化警示）
4. **质量**
   - strict/lint（react-hooks 规则）零错误；key/依赖数组/清理纪律审计
5. **对比报告（react-vs-vue-final.md）**
   - 双框架全维度对比：心智模型/响应式机制/复用方式/生态/代码量（同功能）/学习曲线——结论与选型建议

## 输入
- 前序全部 React 成果与 Vue 版对照

## 输出
- react-recipes 完整应用 + 终版对比报告

## 约束
1. 与 Vue 版功能等价（同一功能清单逐项核对）
2. hooks 规则 lint 零违规；依赖数组完整
3. memo/useCallback 仅在测量证明需要处使用（过度优化警示落地）

## 性能要求
- 路由切换无整页刷新；列表交互流畅（大列表虚拟化可选加分）
- memo 化前后重渲染计数对照（有数据）

## 异常情况
- ErrorBoundary 不捕获事件/异步错误的边界记录
- searchParams 与 state 的同步竞态
- useCallback 依赖链的传染问题记录

## 验收标准
1. 四视图+路由完整（与 Vue 版对齐）
2. Hook 架构全部落地（复用设计清晰）
3. 三态+错误边界全覆盖
4. 质量门禁（strict/lint）全过
5. 终版对比报告有数据有结论

## 测试要求
1. 功能清单逐项对照（双框架）
2. lint/审计记录
3. memo 前后重渲染数据

## 交付要求
1. react-recipes/ 完整应用
2. `react-vs-vue-final.md`
3. 走查存档

## 提示
- 毕业设计的最大收获是"双视角"：同一功能在两框架下的实现并排——心智模型差异不再是文档上的话，是你手上的肌肉记忆
- ErrorBoundary 还是 class：React 官方尚无 hooks 版——这是理解"生态惯性"的活案例
- memo 三件套的正确打开方式："先测量再优化"——无数据的 memo 是给代码增加阅读成本的自我安慰
- 终版对比报告别写"哪个更好"：写"什么场景选什么"——框架选型从来是场景题不是信仰题
