# API 配置

## 难度: ★☆☆☆☆ | 预计时间: 1-2小时

## 背景

一切 Agent 开发始于调用 LLM API。业界已收敛到 OpenAI 兼容接口：同一套 chat/completions 报文可以打到不同厂商或本地模型。本任务搭建可复用的调用基座：配置管理、客户端封装、真实调用验证——后续所有任务都复用它。

## 目标

完成本任务后，你将能够：
- 用环境变量管理 API 密钥与地址，不硬编码任何敏感信息
- 封装一个最小可复用的 LLMClient 类
- 用真实或本地 Mock 服务验证调用链路
- 编写可重放的请求测试

## 功能需求

1. **配置模块（config.py）**
   - 从环境变量读取：`OPENAI_API_KEY`、`OPENAI_BASE_URL`、`LLM_MODEL`（默认模型名）
   - 校验必填项缺失时的清晰报错（含设置指引）
   - `.env.example` 模板与 `python-dotenv` 加载（写明不入库 .env）
2. **客户端封装（llm_client.py）**
   - `LLMClient(base_url, api_key, model)`；方法 `complete(prompt: str) -> str`
   - 底层用 `openai` SDK 或 `httpx` 直连（二选一并写明理由）
   - 请求超时（默认 30s）与失败时的可读异常
3. **Mock 服务（mock_server.py）**
   - 本地 OpenAI 兼容 stub：`POST /v1/chat/completions` 返回固定文本（http.server 或 FastAPI 实现）
   - 用于无 API Key 时的全链路测试
4. **验证脚本（verify.py）**
   - 分别对 Mock 与真实 API 各调用一次，打印模型返回与耗时

## 输入

- 环境变量；verify.py 的提示词参数（默认 "用一句话介绍你自己"）

## 输出

- verify 打印：模型名、返回文本、耗时 ms
- 测试输出：Mock 模式全部通过

## 约束

1. Python 3.10+；依赖版本固定（requirements.txt）
2. 禁止在代码与日志中出现明文 key（日志脱敏处理）
3. 真实调用可选（无 key 时跳过并提示），Mock 必测

## 性能要求

- 单次 Mock 调用延迟 <50ms

## 异常情况

- 缺失环境变量：报错信息包含变量名与设置方法
- 网络不通/超时：抛自定义 `LLMConnectionError` 并保留原始异常链
- Mock 未启动时 verify 的明确提示

## 验收标准

1. 配置校验与脱敏逻辑生效
2. LLMClient 对 Mock 与真实 API（可选）均调用成功
3. .env.example 完整且 .gitignore 覆盖 .env
4. 测试（pytest）覆盖配置校验与 Mock 调用
5. requirements.txt 可一键安装

## 测试要求

1. 缺失 key/base_url 的三种报错路径
2. Mock 返回解析正确性（choices[0].message.content）
3. 超时参数生效（Mock 端 sleep 验证）

## 交付要求

1. `config.py`、`llm_client.py`、`mock_server.py`、`verify.py`
2. `requirements.txt`、`.env.example`、`.gitignore`
3. `test_llm_client.py` 与 README（启动与验证步骤）

## 提示

- OpenAI 兼容接口的三要素：base_url、api_key、model——全走环境变量最稳
- 先把 Mock 打通再做真实调用，联调顺序从可控到不可控
- 用 httpx 直连一次能帮你彻底看懂报文结构，再换 SDK 也不迟
- 日志脱敏是安全基线：key 只显示前 4 位
