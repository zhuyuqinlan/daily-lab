# 对话接口

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

chat 接口用"消息列表"（system/user/assistant 多轮）承载对话状态，是所有 Agent 的交互基座。理解消息角色语义、多轮状态维护与历史管理，是从"单次调用"走向"对话应用"的一步。

## 目标

完成本任务后，你将能够：
- 正确构造 system/user/assistant 三角色消息
- 实现多轮对话的状态维护（历史列表管理）
- 封装支持会话历史的 ChatSession 类
- 实现命令行多轮聊天程序

## 功能需求

1. **ChatSession 类（chat_session.py）**
   - `__init__(client, system_prompt=None)`；`send(user_text) -> str`
   - 内部维护 `messages: list[dict]`，user/assistant 交替追加
   - `history()` 返回只读副本；`reset()` 清空；`last_n(n)` 截取
2. **角色语义实验（chat-lab.md）**
   - system 指令（"总是用文言文回答"）对输出的影响：有无 system 对比
   - assistant 角色伪造实验：直接预置 assistant 消息（few-shot 铺垫）的行为
3. **CLI 聊天程序（chat_cli.py）**
   - 循环读输入、打印回复；`/reset` 清空、`/history` 打印历史、`/exit` 退出
   - 多轮上下文验证：第一轮告知"我叫小明"，第三轮询问名字
4. **消息构造校验**
   - 角色枚举校验、空消息拒绝、历史结构合法性检查（user/assistant 交替不强制但记录观察）

## 输入

- CLI 标准输入；测试用例的消息序列

## 输出

- 多轮对话的完整历史与回复打印
- chat-lab.md 实验记录

## 约束

1. Python 3.10+，复用 01/02 的 LLMClient
2. Mock 服务支持多轮（按消息数返回不同固定回复，便于断言）
3. system_prompt 为 None 时不发送 system 消息

## 性能要求

- 无特殊性能要求，重点在于状态管理正确

## 异常情况

- 历史为空时 send 直接发送单条 user 消息（合法）
- 超长历史的处理预告（05-context 任务），本任务先记录现象（token 报错或截断）

## 验收标准

1. 多轮上下文生效（记名字实验通过）
2. system 指令对比实验数据完整
3. CLI 四个命令（默认/send、/reset、/history、/exit）可用
4. messages 结构符合 OpenAI 格式
5. 测试覆盖会话生命周期

## 测试要求

1. 多轮 send 后 history 顺序与内容正确
2. reset 后历史为空且新一轮不受影响
3. 非法角色/空文本的拒绝路径

## 交付要求

1. `chat_session.py`、`chat_cli.py`
2. `chat-lab.md`
3. `test_chat_session.py` 与 Mock 更新

## 提示

- 模型没有记忆：所谓"上下文"就是每次把整个 messages 重发一遍
- system 是最高优先级人设，但也不是绝对（可被强 prompt 干扰——后续安全任务展开）
- assistant 预置消息是 few-shot 的原始形态，比在 user 里举例更有效
- CLI 程序处理 Ctrl+C 优雅退出（KeyboardInterrupt）
