# 向量数据库基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

向量数据库 = 向量索引 + 元数据存储 + CRUD + 查询 API 的产品化封装。本任务以 Chroma（本地持久化）为主线完成核心操作闭环：建库、插入、相似查询、删除、持久化重启，并理解其集合/ID/元数据模型。

## 目标

完成本任务后，你将能够：
- 部署并操作 Chroma 本地持久化实例
- 完成向量数据的完整 CRUD 闭环
- 理解 collection/metadata/id 的数据模型
- 验证持久化与重启恢复

## 功能需求
1. **连接与建模（vdb_basic.py）**
   - PersistentClient 初始化；collection 创建（距离度量 cosine/l2/ip 对比说明）
   - 数据模型实验：id 语义（唯一键）、documents/embeddings/metadatas 三列的对应关系
2. **CRUD 闭环（crud_demo.py）**
   - add/upsert 语义对比（同 id 行为）、get（按 id/where）、query（含 n_results 边界）、delete（按 id/where）
   - 每个 API 的返回结构解读
3. **持久化验证（persist-lab.md）**
   - 插入→进程退出→重启→数据完整（数量与查询结果一致）
   - 距离度量对比实验：同一数据三种度量下的排序差异（归一化前）
4. **容量初探**
   - 1 万条插入耗时与目录大小记录；7.5 万条的可行性预估

## 输入
- 1 万条 Mock 文本与向量（1536 维）
- Chroma 0.5+

## 输出
- 基础操作模块、实验报告

## 约束
1. Python 3.10+，chromadb 固定版本
2. upsert 与 add 的差异必须实验验证（不是背文档）
3. 全部操作可脚本重放（demo 脚本分步）

## 性能要求
- 1 万条插入 ≤2 分钟；单查询 ≤50ms

## 异常情况
- 重复 id 插入的行为记录（add 报错 or 静默，按版本确认）
- 查询 n_results > 库内数量的行为
- collection 重名创建的处理（get_or_create 语义）

## 验收标准
1. CRUD 全 API 正确使用且返回解读准确
2. 持久化重启验证通过
3. 三种度量的排序差异实验完成并有结论
4. upsert/add/get/delete 边界行为记录完整
5. 容量数据真实记录

## 测试要求
1. upsert 幂等性
2. 重启恢复断言
3. 度量排序差异的最小复现

## 交付要求
1. `vdb_basic.py`、`crud_demo.py`
2. `persist-lab.md`
3. `test_vdb_basic.py`

## 提示
- id 是你在向量库里的一切：后续更新/删除/关联全靠它——设计 id 方案先于建库
- 距离度量的选择与"向量是否归一化"强相关：归一化后三者一致性更好
- upsert 是增量同步的好朋友：天然幂等，配合确定性 id 使用
- Chroma 的 where 过滤语法值得早学：它是元数据过滤（下一任务）的基础
