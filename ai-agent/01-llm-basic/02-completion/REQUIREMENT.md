# 补全接口

## 难度: ★☆☆☆☆ | 预计时间: 1-2小时

## 背景

LLM 的原始形态是"文本进文本出"的补全：给定前缀，续写后文。对话接口是它的封装，但理解裸补全（及其 legacy 形态）能帮你看清 temperature/stop/max_tokens 等采样参数的原始语义。

## 目标

完成本任务后，你将能够：
- 区分 completion 与 chat 两种接口的报文差异
- 掌握 temperature/top_p/max_tokens/stop 四个采样参数
- 实验参数对输出确定性的影响
- 封装带参数的补全方法

## 功能需求

1. **补全方法扩展（llm_client.py，复用 01 的类）**
   - `complete(prompt, temperature=1.0, max_tokens=256, stop=None) -> str`
   - 兼容处理：优先使用 chat 接口模拟补全（拼 user 消息），同时实现裸 `/v1/completions` 调用与 Mock 支持（写明两种路径）
2. **采样参数实验（sampling-lab.md）**
   - 固定提示词（如"写一句关于春天的诗"），temperature 取 0/0.5/1.5 各跑 5 次，统计输出多样性
   - stop 序列实验：`stop=["\n"]` 只取一行的行为
   - max_tokens 截断与 finish_reason（length/stop）的关系记录
3. **确定性对比**
   - temperature=0 时多次调用输出一致性（真实 API 记录是否严格一致，Mock 恒一致）

## 输入

- 固定提示词集 3 条（代码中定义）
- 参数矩阵：temperature ∈ {0, 0.5, 1.5}，stop ∈ {None, ["。"]}

## 输出

- sampling-lab.md：参数矩阵 × 输出结果的表格与观察结论
- 方法返回结构化结果（文本 + finish_reason + token 用量）

## 约束

1. Python 3.10+，复用 01 的配置与客户端
2. 每组实验注明使用的模型与调用次数
3. 真实 API 实验可选（成本控制），Mock 必测

## 性能要求

- 无特殊性能要求，重点在于参数语义理解

## 异常情况

- max_tokens 过小导致 finish_reason=length 的处理与说明
- stop 序列返回空文本的边界（提示词恰以 stop 结尾）

## 验收标准

1. 方法支持全部四个参数且签名稳定
2. 实验表格数据真实完整
3. finish_reason 三种值（stop/length/其他）语义解读正确
4. temperature 与多样性关系的结论有数据支撑
5. 测试覆盖参数传递与解析

## 测试要求

1. 参数透传验证（Mock 端回显请求参数）
2. stop 截断正确性
3. 返回结构（文本/finish_reason/usage）完整性

## 交付要求

1. 更新 `llm_client.py` 与 `mock_server.py`
2. `sampling-lab.md`
3. `test_completion.py`

## 提示

- temperature=0 也未必严格确定（服务端负载均衡/浮点因素），实验如实记录
- stop 序列本身不会包含在返回文本中——用实验验证这一行为
- max_tokens 是"生成长度上限"，不是"总 token 数"
- chat 模拟补全时 system 的缺席会让"续写"语义打折扣，实验对比一下
