# 索引

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

索引决定"查得快但可能漏"还是"查得准但慢"。本任务对比暴力索引（Flat）、IVF（倒排文件）、HNSW（分层小世界图）三类索引的原理与参数，用同一数据集量化召回-速度-内存三角。

## 目标

完成本任务后，你将能够：
- 说清 Flat/IVF/HNSW 的结构与工作原理
- 用 FAISS 实验三类索引的参数扫描
- 权衡召回率/延迟/内存/构建时间四指标
- 理解 Chroma 内置 HNSW 的参数暴露

## 功能需求
1. **索引实现（indexes.py，基于 FAISS）**
   - IndexFlatIP（精确基线）、IndexIVFFlat（nlist/nprobe）、IndexHNSWFlat（M/efConstruction/efSearch）
   - 统一包装：build/add/search + 统计（耗时/内存）
2. **参数扫描（index-sweep.py）**
   - 数据：10 万向量（Mock 聚类结构）；真值用 Flat 生成
   - IVF：nlist（√N 附近 4 档）× nprobe（1/4/16/64）网格
   - HNSW：M（8/16/32）× efSearch（16/64/256）网格
   - 输出：召回率@10 / P50 延迟 / 内存 / 构建时间四维表格
3. **原理笔记（indexing-notes.md）**
   - 三索引的图解（文字+自绘示意）：IVF 的"先选桶再桶内精确"、HNSW 的"上高速公路下匝道"
   - 删除的支持差异（Flat 可删、IVF/HNSW 删除的坑）
4. **Chroma 内置索引观察**
   - collection 元数据中的 hnsw 配置；小规模验证其行为与 FAISS HNSW 的一致性趋势

## 输入
- 10 万 Mock 向量（含 100 查询标注近邻——用 Flat 生成真值）

## 输出
- 索引包装与扫描脚本、四维数据表、原理笔记

## 约束
1. Python 3.10+，faiss-cpu 固定版本
2. 召回率统一口径：Recall@10 对比 Flat 真值
3. 每格实验固定查询集与随机种子

## 性能要求
- 10 万×1536 构建各索引在实验预算内（记录实际时间）
- HNSW efSearch=64 时 P50 ≤5ms

## 异常情况
- IVF 未训练（nlist > N）的报错处理
- HNSW 参数过大导致构建超时的降级
- 内存统计口径（RSS vs faiss 报告）的说明

## 验收标准
1. 三索引全部构建并可查询
2. 两个网格扫描的四维表格完整
3. 各索引"参数-效果"结论清晰（如 nprobe↑ 召回↑ 延迟↑）
4. 原理笔记图解准确
5. 删除支持差异记录

## 测试要求
1. 召回率计算对拍（小样手算）
2. IVF 训练边界
3. 统计口径一致性

## 交付要求
1. `indexes.py`、`index-sweep.py`
2. `indexing-notes.md` + 结果表格
3. `test_indexes.py`

## 提示
- 记住三角：召回、延迟、内存——没有全能冠军，只有场景匹配
- IVF 的 nprobe 是"查几个桶"：1 个桶最快但召回惨，全桶=退化为精确
- HNSW 的 efSearch 是运行时旋钮（不用重建），M 是构建时决定——调优先动 efSearch
- 删除支持是选型暗坑：图索引删除复杂，很多场景"定期重建"更省心
