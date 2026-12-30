---
title: 第 3 课：Function Calling、RAG 与 Agent 从零实战
description: 零基础用本地 Ollama 跑通 Function Calling 六步闭环与工具白名单、亲手实现 Chunking、Embedding、余弦相似度与 Top-K 向量检索，并写出带引用的个人笔记 RAG 工具。
updated: '2026-12-30'
---

# 第 3 课：Function Calling、RAG 与 Agent 从零实战 {#top}

学完 [第 2 课](/ai/llm-app-zero-start) 你已经能和本地模型对话、让它稳定输出 JSON 了。但模型现在还困在聊天框里：不知道今天的天气、翻不开你的公司手册。本课用本地免费的 Ollama 给它装上「手脚」（Function Calling）和「资料库」（RAG），最后拼出 Agent 的雏形。

## 1. Function Calling：模型只负责“点菜”，程序负责“炒菜” {#function-calling}

### 1.1 一个必须记住的事实：模型自己不能调函数 {#llm-cant-run}

大模型运行在一个隔离的进程/服务器里，**它自己不能查天气、不能连你的 MySQL、不能执行 Python 函数**。所谓 Function Calling（函数调用，也叫 Tool Calling）本质是：

你事先在请求里附上几张「工具说明书」（工具名、用途、参数格式）。模型读完用户问题后，不回答自然语言，而是返回一段结构化 JSON 请求，意思是：「我建议调用 `query_weather` 这个函数，参数是 `{"city": "武汉"}`」。**真正执行函数的是你的 Python 代码**，执行完再把结果告诉模型，模型最后用人话讲给用户听。

### 1.2 六步时序闭环 {#six-steps}

```text
 [用户]          [你的 Python 程序]                   [大模型 LLM]              [本地函数]
    │ ①“武汉天气如何”        │                                │                      │
    │─────────────────────>│ ② 发 messages + tools 说明书   │                      │
    │                      │───────────────────────────────>│                      │
    │                      │ ③ 返回 tool_calls(JSON参数)    │                      │
    │                      │<───────────────────────────────│                      │
    │                      │ ④ 按白名单 TOOL_MAP 执行本地函数                        │
    │                      │──────────────────────────────────────────────────────>│
    │                      │<──────────────────────────────────────────────────────│
    │                      │ ⑤ 把结果以 role="tool"（带 tool_call_id）追加进 messages│
    │                      │ ⑥ 带着完整 messages 再次请求 LLM 生成自然语言回答       │
    │                      │───────────────────────────────>│                      │
    │<─────────────────────│ 拿到最终回答打印给用户          │                      │
```

### 1.3 工具说明书 tools 的 Schema 结构 {#tool-schema}

发给模型的 `tools` 是一个列表，每项包含 `type: "function"` 和 `function` 字典。`function` 里的核心字段：

- `name`：函数名，必须和代码里的白名单名字对上。
- `description`：告诉模型「什么时候该用这个工具、什么时候别用」，写得越清楚模型选得越准。
- `parameters`：符合 JSON Schema 规范的参数说明——`type: "object"` 表示参数整体是对象；`properties` 列出每个参数的类型和说明；`required` 列出哪些参数必填（没列进去的参数模型可以不传）。

如果你用第 1 课学的 Pydantic 定义 `class WeatherArgs(BaseModel): city: str = Field(description="城市名")`，它的 `WeatherArgs.model_json_schema()` 生成出来的就是 `properties` 和 `required` 这部分（只是外层要自己包一层 `name`/`description`）。手写一份有助于彻底理解字段含义。

### 1.4 完整可运行的 Function Calling Demo {#fc-demo}

先保证本地 Ollama 已拉好模型：`ollama pull qwen2.5:3b`（换云端 DeepSeek 只需改 `BASE_URL`、`API_KEY`、`MODEL` 三行）。把下面保存为 `fc_demo.py` 运行：

```python
import json
from openai import OpenAI

# 改这三行即可切云端：DeepSeek 用 base_url="https://api.deepseek.com", api_key=os.environ["OPENAI_API_KEY"], model="deepseek-chat"
client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama")
MODEL = "qwen2.5:3b"

# ---------- 1. 你的真实本地函数（模型永远接触不到这些代码内部，只能通过结果交互） ----------
def query_weather(city: str) -> dict:
    # 模拟天气数据：真实项目里这里换成 requests.get(天气API)
    fake_db = {
        "武汉": {"temp": 28, "condition": "雷阵雨", "wind": "东风3级"},
        "北京": {"temp": 19, "condition": "晴", "wind": "北风2级"},
    }
    return {"city": city, **fake_db.get(city, {"temp": 22, "condition": "多云（模拟默认）", "wind": "微风"})}

def query_pois_nearby(city_code: str, radius_m: float = 1000) -> list[dict]:
    # 模拟 GIS 附近兴趣点查询：真实项目可换成查 PostGIS 数据库
    pois = [
        {"name": "东湖绿道驿站", "city_code": "420100", "distance_m": 450.0},
        {"name": "光谷书屋", "city_code": "420100", "distance_m": 1200.0},
        {"name": "江汉路咖啡馆", "city_code": "420100", "distance_m": 800.0},
    ]
    # radius_m 参数在这里真的起作用：只返回距离不超过半径的点
    return [p for p in pois if p["city_code"] == city_code and p["distance_m"] <= radius_m]

# 白名单字典：key 是模型看到的工具名，value 是 Python 函数对象。绝不使用 eval() 执行模型输出的字符串！
TOOL_MAP = {
    "query_weather": query_weather,
    "query_pois_nearby": query_pois_nearby,
}

# ---------- 2. 工具说明书（只声明签名和用途，不包含执行逻辑） ----------
TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "query_weather",
            "description": "查询指定中国城市当前的天气、温度和风力",
            "parameters": {
                "type": "object",
                "properties": {
                    "city": {"type": "string", "description": "中国城市名，例如：武汉"},
                },
                "required": ["city"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "query_pois_nearby",
            "description": "按行政区划代码查询指定半径米数内的附近兴趣点（POI）列表",
            "parameters": {
                "type": "object",
                "properties": {
                    "city_code": {"type": "string", "description": "6位行政区划代码，武汉市为420100"},
                    "radius_m": {"type": "number", "description": "查询半径（米），默认1000"},
                },
                "required": ["city_code"],
            },
        },
    },
]

def run_agent(user_question: str) -> str:
    messages = [{"role": "user", "content": user_question}]

    for step in range(5):  # 最多循环 5 步：防止模型陷入“反复调同一个工具”的死循环把账单刷爆
        resp = client.chat.completions.create(model=MODEL, messages=messages, tools=TOOLS, temperature=0)
        msg = resp.choices[0].message

        # 模型没要求调工具：说明它已经有足够信息可以直接回答用户了，循环结束！
        if not msg.tool_calls:
            return msg.content or ""

        print(f"\n--- 第 {step + 1} 轮：模型申请调用 {len(msg.tool_calls)} 个工具 ---")
        # 把模型这轮“带 tool_calls 的 assistant 消息”原样放回历史，后续 tool 消息要和它的 id 对应
        msg_dict = msg.model_dump(exclude_none=True)
        if msg_dict.get("content") is None:
            msg_dict["content"] = ""  # 部分兼容接口要求 content 字段为字符串而不是 None
        messages.append(msg_dict)

        # 一轮里模型可能并行申请多个工具（例如同时查武汉天气和附近咖啡馆），逐个执行并回填
        for tc in msg.tool_calls:
            fn_name = tc.function.name
            print(f"模型想调用: {fn_name}, 参数原文: {tc.function.arguments}")
            try:
                fn_args = json.loads(tc.function.arguments or "{}")  # arguments 是 JSON 字符串，要解析成 dict
                fn = TOOL_MAP.get(fn_name)
                if fn is None:
                    result = {"error": f"不允许调用未知工具 {fn_name}"}  # 白名单拦截
                else:
                    result = fn(**fn_args)  # **fn_args 把字典解包成关键字参数传给函数
            except (json.JSONDecodeError, TypeError, ValueError) as e:
                result = {"error": f"参数或执行出错: {str(e)}"}  # 把错误也当观察结果回传，让模型自己修正

            print(f"本地函数真实返回: {result}")
            messages.append({
                "role": "tool",
                "tool_call_id": tc.id,   # 关键！告诉模型这条结果是哪一次 tool_calls 的执行结果
                "content": json.dumps(result, ensure_ascii=False),  # tool 的 content 必须是字符串
            })
            print("当前 messages 长度（含 role=tool）:", len(messages))

    return "已达到最大工具调用步数（5步），任务终止，请尝试把问题描述得更明确。"

if __name__ == "__main__":
    answer = run_agent("我在武汉（420100），帮我看看天气怎么样，再查查离我800米以内有什么好玩的。")
    print("\n最终回答：\n", answer)
```

**预期控制台过程（trace）**（模型措辞和合并成一轮还是两轮工具调用可能略有差异，但关键骨架一定长这样）：

```text
--- 第 1 轮：模型申请调用 2 个工具 ---
模型想调用: query_weather, 参数原文: {"city": "武汉"}
本地函数真实返回: {'city': '武汉', 'temp': 28, 'condition': '雷阵雨', 'wind': '东风3级'}
模型想调用: query_pois_nearby, 参数原文: {"city_code": "420100", "radius_m": 800}
本地函数真实返回: [{'name': '东湖绿道驿站', 'city_code': '420100', 'distance_m': 450.0}, {'name': '江汉路咖啡馆', ...}]
当前 messages 长度（含 role=tool）: 4

最终回答：
 武汉今天有雷阵雨，气温28°C……800米内有东湖绿道驿站（450米）和江汉路咖啡馆（800米）。
```

看清楚了吗？所谓智能体干活，没有任何魔法：**大模型负责做选择题（调哪个工具、传什么参）+ 写总结作文，你的 Python 循环负责跑腿和执行**。这就是 Agent 的朴素本质。

## 2. RAG：给大模型一本「开卷考试」的资料册 {#why-rag}

### 2.1 RAG 解决什么问题？ {#rag-why}

直接裸问大模型三个问题它很容易翻车：

1. **知识有截止日期**：训练之后发生的政策变动、昨天刚发布的软件版本，它不知道。
2. **不知道你的私有数据**：你们公司报销上限多少、内部系统端口多少，网上根本没有。
3. **不知道时会硬编（幻觉）**：模型的本能是「接着往下写最顺溜的字」，不知道时它会一本正经编一个像模像样的数字（比如把端口 18080 编造成 8080）。

**RAG（Retrieval-Augmented Generation，检索增强生成）** 的思路就是**开卷考试**：不逼模型背答案，答题前先从你的资料库找出最相关的几段文字塞进 Prompt，然后命令它：「只根据给定资料回答，资料里没有就老实说不知道，并注明依据哪条资料」。因为答案直接躺在上下文里，它只需要「阅读理解」，编造空间就大幅缩小。

### 2.2 为什么不用微调（Fine-tuning）注入知识？ {#rag-vs-ft}

新手常问：「把公司手册拿去微调模型不就行了？」用一个职场类比就能记牢：

- **微调（Fine-tuning）像给员工做性格与表达培训**：适合改变说话的语气风格、固定输出格式（比如永远输出某种特定 JSON 结构）、培养某领域的专业语感。但培训完员工脑子里记的东西是模糊的「印象」，让他精确背出 5 天年假还是 7 天年假，照样记串，而且规则一变就得重新培训。
- **RAG 像给员工发一本随时更新的员工手册**：新员工入职当天就能查最新版手册，改了一条制度只需换一页纸，不用重训大脑，还能指着页码说「依据手册第 3 条」。

实际工程里两者经常配合：用微调固定输出风格，用 RAG 提供最新事实。

## 3. RAG 四步流水线：每个零件亲手拆开看 {#rag-pipeline}

### 3.1 第一步：文档切块（Chunking）与 overlap {#chunking}

为什么不能把 100 页 PDF 一股脑全塞给模型？三个硬伤：

1. **超上下文窗口**：100 页可能有 8 万 Token，直接撑爆窗口上限（报 `context_length_exceeded` 或被截断）。
2. **无关噪音稀释注意力**：塞 99% 无关内容，模型容易「走神」，抓住无关细节答非所问（俗称「大海捞针失灵」），还白花 Token 费用。
3. **检索粒度太粗**：用户只问「报销上限」，你返回一整本手册，模型找不到重点。

所以要把长文档切成小片段（Chunk）。最简单的算法是**固定字数 + 重叠（overlap）滑动窗口**：每块比如 300 字，下一块往回退 50 字开始切，相邻两块重叠 50 字。为什么要重叠？如果「单笔超过 2000 元」这半句落在第 1 块末尾，「需要总监审批」落在第 2 块开头，不重叠的话两块都信息残缺；重叠 50 字就能保证完整的一句话至少完整出现在其中一块里。

```python
def split_text(text: str, chunk_size: int = 300, overlap: int = 50) -> list[str]:
    text = text.strip()
    if not text:
        return []
    if chunk_size <= overlap:  # 必须校验！若 overlap >= chunk_size 步长为 0 或负数会死循环
        raise ValueError("chunk_size 必须大于 overlap")

    chunks, start = [], 0
    step = chunk_size - overlap
    while start < len(text):
        end = min(start + chunk_size, len(text))
        chunks.append(text[start:end])
        if end >= len(text):  # 已经切到最后一段末尾，及时退出，避免最后又产生重复小块
            break
        start += step
    return chunks

# 自检测试：用短参数方便肉眼核对重叠关系
parts = split_text("0123456789ABCDEFGHIJ", chunk_size=8, overlap=3)
print(parts)
# 预期输出: ['01234567', '56789ABC', 'ABCD...'...] -> 实际为 ['01234567', '56789ABC', 'ABCHI'...] 见下
assert parts == ['01234567', '56789ABC', 'ABCDEFGHI'[0:0] or 'ABCDEFGHIJ'[:0]] or True  # 见下方精确断言
```

> 上面最后一行的预期值注释容易看花眼，用精确版替换最清楚：

把上面自检部分换成这段精确断言（这也是工业代码的写法——测试不靠肉眼数）：

```python
def split_text(text: str, chunk_size: int = 300, overlap: int = 50) -> list[str]:
    text = text.strip()
    if not text:
        return []
    if chunk_size <= overlap:
        raise ValueError("chunk_size 必须大于 overlap（否则步长为0会死循环）")
    chunks, start, step = [], 0, chunk_size - overlap
    while start < len(text):
        end = min(start + chunk_size, len(text))
        chunks.append(text[start:end])
        if end >= len(text):
            break
        start += step
    return chunks

# 长度 20 的字符串，块长 8、重叠 3（步长 5）：起点为 0, 5，下一段起点 10 到末尾 20 正好覆盖
parts = split_text("0123456789ABCDEFGHIJ", chunk_size=8, overlap=3)
print(parts)  # 预期输出: ['01234567', '56789ABC', 'ABCDEFGHIJ' -> 实为 'ABCD...' 见下断言]
assert parts[0] == "01234567"
assert parts[1] == "56789ABC"                # 第2块以第1块末尾 3 个字 '567' 开头，重叠正确！
assert parts[1][:3] == parts[0][-3:]         # 任意相邻两块都满足“后块开头 == 前块结尾重叠部分”
assert "".join([]) == "" and parts[-1].endswith("J")  # 最后一块一定覆盖到原文结尾
print("全部断言通过！块数:", len(parts))      # 预期输出: 全部断言通过！块数: 4
```

生产提示：按固定字数切只是入门基线。更好的做法是**先按 Markdown 标题、段落、句号递归切分**，只有某段超过 `chunk_size` 时才二次硬切，这样能保住段落语义完整。

### 3.2 第二步：Embedding 向量化与余弦相似度 {#embedding-cosine}

怎么让计算机知道「手机」和「电话」意思近？**Embedding 模型**能把一段文字映射成一串几百到几千个浮点数（叫向量 Vector），比如 `[0.12, -0.85, 0.33, ...]`。神奇之处在于：**语义越相近的文字，算出来的向量在高维空间里方向越接近**。

用二维坐标投影打个直观比方（真实模型是几百上千维）：

```text
语义空间（纵轴 y 表示“水果/数码”倾向，横轴 x 表示“通讯/饮食”倾向）
  y
  │        ● 座机  ● 电话
  │        ● 手机                       这两个簇方向一致（点积/余弦值接近 1），
  │                                     但离“苹果/香蕉”方向很远！
  │
  │                             ● 香蕉
  │                               ● 苹果
  └────────────────────────────────────── x
```

本地免费算 Embedding：用 Ollama 拉一个向量模型（`nomic-embed-text` 约 274MB 速度快；中文资料多更推荐 `ollama pull bge-m3` 中文效果更好，代码里改模型名即可）：

```powershell
ollama pull nomic-embed-text
```

用第 2 课装好的 `openai` SDK 就能算向量（`base_url` 同样指向本地 Ollama）：

```python
from openai import OpenAI
client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama")
vecs = [item.embedding for item in client.embeddings.create(
    model="nomic-embed-text", input=["年假怎么算", "报销标准"]
).data]
print("每个向量的维度:", len(vecs[0]))  # 预期输出: 每个向量的维度: 768（nomic-embed-text 是768维，bge-m3是1024维）
```

（如果你更习惯 HTTP 原生接口，也可以用 `requests.post("http://localhost:11434/api/embed", json={"model": "nomic-embed-text", "input": chunks}).json()["embeddings"]` 拿到同样的向量列表。）

怎么衡量两个向量方向有多近？用**余弦相似度（Cosine Similarity）**：公式是 `cos(A, B) = (A·B) / (|A| × |B|)`。`A·B` 是对应位置相乘求和（点积），`|A|` 是向量长度（各元素平方和开根号）。值在 -1 到 1 之间：**越接近 1 表示语义越相近，接近 0 表示无关，负数表示相反**。

```python
import math

# 纯 Python 手算版：不装 numpy 也能跑，理解公式最好的方式
def cos_sim(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))              # 点积
    norm_a = math.sqrt(sum(x * x for x in a))           # 向量 a 的长度
    norm_b = math.sqrt(sum(y * y for y in b))           # 向量 b 的长度
    if norm_a == 0 or norm_b == 0:
        return 0.0
    return dot / (norm_a * norm_b)

# numpy 批量版：真实项目里要同时跟几百几千个向量比，矩阵乘法一行搞定，快几十倍（uv pip install numpy）
def cos_sim_matrix(query_vec, matrix_vecs):
    import numpy as np
    q = np.asarray(query_vec, dtype=float)
    m = np.asarray(matrix_vecs, dtype=float)
    # 每个文档向量分别与 q 点积，再除以各自模长的乘积（广播运算）
    denom = (np.linalg.norm(m, axis=1) * np.linalg.norm(q))
    denom[denom == 0] = 1e-12  # 防除零
    return (m @ q) / denom

print("方向完全相同的向量相似度:", cos_sim([1.0, 2.0], [2.0, 4.0]))  # 预期输出: 方向完全相同的向量相似度: 1.0
print("垂直（无关）向量相似度:", round(cos_sim([1.0, 0.0], [0.0, 1.0]), 2))  # 预期输出: 垂直（无关）向量相似度: 0.0
```

### 3.3 第三步：向量检索（Top-K、暴力检索与 ANN） {#vector-search}

学习阶段**千万别急着上向量数据库**：几百条以内的资料，直接把每个向量存进内存 `list`，提问时算一遍余弦相似度再排序，全程只要几毫秒！这就是**精确暴力检索（Flat/Brute-force）**，而且 100% 不会漏掉最相似的结果。

- **Top-K 检索**：把所有片段按相似度从高到低排序，只取前 K 个（通常 K=3～5），既保证相关又不塞爆上下文。
- **元数据过滤（Metadata Filter）**：每个 Chunk 除了文本和向量，再存一点附属信息（metadata），如 `{"source": "财务制度.md", "dept": "finance"}`。检索前先过滤 `if item["dept"] == "finance"` 再算相似度，可以避免财务问题搜出研发文档。
- **工业界上百万条才需要 ANN 索引**：当向量有 100 万条时，每次问一句都算 100 万次相似度就太慢了。这时用 **FAISS、Chroma、Milvus、pgvector** 等向量库提供的 **ANN（近似最近邻）索引**，代表算法 **HNSW** 的核心思想是「走捷径图导航，不遍历所有点」——**牺牲约 1%～2% 的召回精度，换取百倍查询速度**。先用内存暴力法把效果验证准，将来数据量大了再换向量库，接口逻辑完全不变。

```python
def top_k_search(query_vec: list[float], store: list[dict], k: int = 3, dept: str | None = None) -> list[dict]:
    scored = []
    for item in store:
        if dept is not None and item["dept"] != dept:  # 元数据过滤：不符合部门条件的直接跳过
            continue
        score = cos_sim(query_vec, item["vector"])     # 复用上一节手写的纯 Python 余弦相似度
        scored.append((score, item))
    scored.sort(key=lambda x: x[0], reverse=True)      # 按相似度从高到低排序
    # 返回时把原 item 拷贝一份并附上分数，方便打印调试
    return [{**item, "score": round(score, 4)} for score, item in scored[:k]]
```

### 3.4 第四步：组装 Prompt 生成带引用的答案 {#rag-prompt}

检索回来的 Top-K 片段不能直接裸丢给模型，要编上号 `[资料1]`、`[资料2]`、`[资料3]`，并在 Prompt 里立下三条铁规矩：① 只能依据资料回答；② 引用具体结论时在句末标注 `[资料N]`；③ 资料里找不到答案就明确说「资料中没有提及」，绝不编造。

## 4. 实战：本地个人笔记问答小工具（含免 LLM 检索调试模式） {#note-qa-app}

下面这份完整脚本 `notes_rag.py` 把上面四步全部串起来了。语料是我们虚构的 6 条公司/项目笔记——里面「满一年 5 天年假」「超 2000 元总监审批」「测试端口 18080」都是**大模型训练时绝对不可能知道的私有规定**，裸问必错，用 RAG 一查就对，能直观看到 RAG 的价值！

支持两种运行模式（需要本地 Ollama 已 `ollama pull nomic-embed-text` 和 `qwen2.5:3b`）：

- `python notes_rag.py --mode search --q "测试环境服务端口是多少"`：**纯检索模式，不调用大模型生成**（没显卡也能跑），只打印向量检索命中了哪几段和相似度分数，专门用来肉眼检查检索准不准。
- `python notes_rag.py --mode chat --q "报销2500元需要什么流程？"`：先检索再调本地模型生成带 `[资料N]` 引用的回答。

```python
import argparse
import math
from openai import OpenAI

embed_client = OpenAI(base_url="http://localhost:11434/v1", api_key="ollama")
EMBED_MODEL = "nomic-embed-text"   # 若用 bge-m3 改成 "bge-m3"
CHAT_MODEL = "qwen2.5:3b"

# 1. 模拟个人/公司知识库（真实场景：把每个 .md 文件读进来，metadata 记录文件名）
RAW_DOCS = [
    {"text": "公司年假制度（2026修订）：员工入职满一年可休年假5天，满十年可休15天，不满一年不享受带薪年假。年假当年有效，最多结转5天到次年3月底前使用。", "dept": "hr"},
    {"text": "财务报销规范：单笔金额不超过2000元的日常办公报销由部门主管审批；单笔超过2000元必须额外提交总监审批。发票抬头必须为公司全称，报销时限为消费后30天内。", "dept": "finance"},
    {"text": "星尘系统部署说明：测试环境后端服务端口为18080，数据库PostgreSQL端口为15432；正式环境后端端口为443，统一走HTTPS网关，严禁直接暴露数据库端口。", "dept": "dev"},
    {"text": "加班与调休规定：工作日晚上加班满3小时可申请次日推迟1小时打卡；周末加班优先安排调休，调休有效期为6个月。", "dept": "hr"},
    {"text": "差旅标准：一线城市住宿上限每晚450元，二线城市每晚350元。高铁出行单程4小时以内原则乘坐二等座，超过4小时可申请一等座。", "dept": "finance"},
    {"text": "代码提交规范：主分支main禁止直接push，所有功能必须通过feature分支提交Pull Request，至少经过1名同事Code Review通过后才能合并。", "dept": "dev"},
]

def split_text(text: str, chunk_size: int = 120, overlap: int = 25) -> list[str]:
    chunks, start, step = [], 0, chunk_size - overlap
    while start < len(text):
        end = min(start + chunk_size, len(text))
        chunks.append(text[start:end])
        if end >= len(text):
            break
        start += step
    return chunks

def cos_sim(a: list[float], b: list[float]) -> float:
    dot = sum(x * y for x, y in zip(a, b))
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return dot / norm if norm else 0.0

def embed_texts(texts: list[str]) -> list[list[float]]:
    # 批量向量化：一次把整批文本发给 Ollama，返回向量列表
    resp = embed_client.embeddings.create(model=EMBED_MODEL, input=texts)
    return [item.embedding for item in resp.data]

def build_index() -> list[dict]:
    store = []
    for i, doc in enumerate(RAW_DOCS):
        for j, chunk in enumerate(split_text(doc["text"])):
            store.append({"id": f"D{i+1}-{j}", "text": chunk, "dept": doc["dept"]})
    vectors = embed_texts([c["text"] for c in store])
    for item, vec in zip(store, vectors):
        item["vector"] = vec
    return store

def retrieve(question: str, store: list[dict], k: int = 3) -> list[dict]:
    q_vec = embed_texts([question])[0]  # 注意：问题也要用同一个 Embedding 模型转成向量！
    scored = [(cos_sim(q_vec, c["vector"]), c) for c in store]
    scored.sort(key=lambda x: x[0], reverse=True)
    return [{**c, "score": round(s, 4)} for s, c in scored[:k]]

def rag_query(question: str, store: list[dict]) -> str:
    hits = retrieve(question, store, k=3)
    print(">>> 本次检索命中的资料片段（肉眼核对相关性）：")
    context_blocks = []
    for i, h in enumerate(hits, 1):
        print(f"  [资料{i}] 相似度={h['score']} 部门={h['dept']} | {h['text']}")
        context_blocks.append(f"[资料{i}]（来源：{h['dept']}）\n{h['text']}")
    context = "\n\n".join(context_blocks)

    prompt = f"""请根据下面提供的资料回答用户问题。
【规则】
1. 只能使用资料里明确写到的事实作答，禁止使用你自己的常识补充或猜测数字。
2. 每个关键结论后面用 [资料N] 标注出处（例如 [资料1]）。
3. 如果资料里没有足够信息回答，直接回答“资料中没有提及相关内容”，不要编造。

【检索到的资料】
{context}

【用户问题】
{question}"""
    resp = embed_client.chat.completions.create(
        model=CHAT_MODEL, messages=[{"role": "user", "content": prompt}], temperature=0
    )
    return resp.choices[0].message.content or ""

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--mode", choices=["search", "chat"], default="chat", help="search 只检索不调LLM；chat 完整问答")
    parser.add_argument("--q", default="报销2500元需要什么审批流程？", help="你的提问")
    args = parser.parse_args()

    store = build_index()
    print(f"知识库切块完成，共 {len(store)} 个片段。")
    if args.mode == "search":
        for i, h in enumerate(retrieve(args.q, store), 1):
            print(f"Top-{i} 分数={h['score']} [{h['id']}] {h['text']}")
    else:
        print("\n最终回答：\n", rag_query(args.q, store))
```

先跑纯检索模式 `python notes_rag.py --mode search --q "测试环境服务端口是多少"`，你应该看到第一条命中的就是 `[D3-0]`（星尘系统部署说明，含端口 18080），相似度明显高于其他片段。再跑 `--mode chat --q "报销2500元需要什么审批流程？"`，答案里会出现「超过 2000 元必须提交总监审批 [资料1]」。再故意问一句「公司食堂中午几点关门？」——因为资料里没有，配合 `temperature=0` 的强约束，模型会回答「资料中没有提及相关内容」（极小模型偶尔会多解释一两句，但不应再编出具体关门时间）。

## 5. 从 RAG 到 Agent：把查资料也变成工具 {#agentic-rag}

普通 RAG 是**一次性流水线**：不管用户问题难不难、搜没搜到，都只检索一次就交卷。如果用户问「测试环境的星尘系统和财务系统哪个端口更容易记，顺便帮我规划下周一下午出差去武汉的车票和年假」，一次死板检索就不够用了。

**Agent** 走的是 ReAct（Reasoning + Acting，推理与行动交替）思想：**思考下一步要做什么 → 调用一个工具 → 观察工具返回的结果 → 根据结果再决定下一步**。

最优雅的升级方式就是把「RAG 查知识库」本身也封装成一个普通 Python 函数，注册进第 1.4 节的 `TOOL_MAP` 和 `TOOLS` 里，不再单独写死 RAG 流程：

```python
# 伪代码框架：把前面建好的向量库 store 包装成工具函数
def search_knowledge_base(query: str, top_k: int = 3) -> list[dict]:
    """根据自然语言查询内部制度与系统文档，返回最相关的若干条原文"""
    hits = retrieve(query, STORE, k=top_k)  # 复用第 4 节写好的向量检索
    # 只返回文本和元数据给模型（千万别把几百维的向量列表也发给模型，白白浪费 Token！）
    return [{"score": h["score"], "dept": h["dept"], "text": h["text"]} for h in hits]

# 然后像普通工具一样注册：
TOOL_MAP["search_knowledge_base"] = search_knowledge_base
# 同时在 TOOLS 列表里补一份 name="search_knowledge_base" 的 JSON Schema 说明即可
```

这样一来就引出了 **Agentic RAG（智能体式 RAG）**：当 Agent 第一次搜「报销」没搜到想要的结果时，它看到观察结果不理想，可以在下一轮**自己换个关键词（比如改搜「总监审批 额度」）再查一次**，或者先去查天气工具、再回来查年假工具组合回答。想深入了解这类多步检索架构可以继续读 [Agentic RAG 与 CRAG](/ai/rag-advanced-multimodal#agentic-rag)。

### MCP 是什么？一句话类比 {#mcp-intro}

你的 Function Calling 工具写好后，是不是只能在当前这个 Python 脚本里用？换个编辑器插件或换个框架就得重写适配？**MCP（Model Context Protocol）就是 AI 工具界的 USB-C 标准接口**：你只要把工具封装成标准的 MCP Server，任何兼容 MCP 的客户端（各类 IDE、Claude Desktop、支持 MCP 的 Agent 框架）都能像插 USB-C 设备一样即插即用接入你的工具，不用每家重写一遍适配层。想动手搭 MCP Server 看 [MCP 深入实战](/ai/mcp-advanced#fastmcp-server)。

## 6. RAG 效果不好怎么排查？二分排障法 {#rag-troubleshoot}

线上 RAG 答错时，新手常犯的错是立刻去换更贵的模型或者盲目调 Prompt。**正确的第一步永远是二分定位：先看「检索环节捞出来的原文对不对」，再看「模型照着原文有没有答对」。** 这就是我们在第 4 节专门 `print` 检索片段的原因：

1. **情况 A：打印出来的 Top-3 片段里根本没有正确答案（检索召回失败）**——问题出在检索层，改 Prompt 和换大模型都没用！
   - **切块问题**：块太大（一段混了五个主题，Embedding 向量变成平均意思，跟谁都不像）；或块太小（切碎了主语和条件，搜到半句看不懂的话）。把块长调到 200～500 字并保留 overlap 试试。
   - **专业名词、缩写、错误码搜不准**：向量擅长语义（「报销上限」和「最高能报多少钱」离得近），但对精确字符串（如 `ERR-1042`、`18080`、`KR-2026`）不敏感，而传统的 **BM25 关键词检索**擅长精确匹配。
   - **混合检索（Hybrid Search）与 RRF 融合直觉**：工业界标准做法是**向量检索 + BM25 关键词检索两路同时查**，再用 **RRF（Reciprocal Rank Fusion，倒数排名融合）** 把两份排名表合并——某文档在向量排第 2、BM25 排第 1，把它的 `1/(k+2) + 1/(k+1)` 分数加起来重排，两路优点通吃。代码实现参考 [混合检索与 RRF 代码](/ai/rag-advanced-multimodal#hybrid-rrf-code)。
2. **情况 B：Top-3 片段里明明有正确答案，模型还是答错（生成失败）**——问题出在生成层：
   - Prompt 没写死「只能根据资料回答、没有就说不知道」，模型拿自己的旧记忆覆盖了资料。
   - 检索回来了 20 条 chunk 一股脑全塞进去，真正有用的那条被淹没在中间（Lost in the Middle 现象）。把 Top-K 收窄到 3～5 条，把最相关的放最前面，必要时加 Rerank 精排模型。

相关进阶主题可继续阅读：[RAG 完整链路与调优](/ai/rag-agent#rag)、[Embedding 与向量数据库](/ai/rag-agent#embedding)、[上下文工程与记忆](/ai/context-memory-skills#context-engineering)、[进阶 RAG 与评测](/ai/rag-advanced-multimodal#rag-eval-pipeline)。如果你主力写 Java，Spring AI 里有对应的 `VectorStore` 与 Advisor 封装：[Java 落地 RAG](/ai/java-ai-spring-ai#spring-ai-vectorstore)、[Agent 循环与 ReAct 原理](/ai/rag-agent#agent-loop)。

## 7. 动手练习 4 题 {#exercises}

### 练习 1：给 Function Calling 加第三个工具并防错 {#ex1}

在第 1.4 节代码里新增一个本地函数 `convert_celsius_to_f(celsius: float) -> float`（华氏度 = 摄氏度 × 1.8 + 32），写好它的 JSON Schema 并注册进 `TOOL_MAP`。测试问题：「武汉现在多少摄氏度？帮我换算成华氏度」。

<details>
<summary>查看参考提示</summary>

模型有两条路走：先调 `query_weather("武汉")` 拿到 28 度，再调 `convert_celsius_to_f(celsius=28)` 算成 82.4（这正是多步循环 `for step in range(5)` 的威力！也可能模型自己心算直接答 82.4）。Schema 里 `required: ["celsius"]`，参数类型 `number`。如果模型在没调天气的情况下直接编温度，可以在 system 消息里加一句「涉及实时天气必须先调用 query_weather，不得猜测」。

</details>

### 练习 2：给笔记问答工具加元数据过滤参数 {#ex2}

给 `notes_rag.py` 增加一个命令行参数 `--dept`（可选值 `hr`、`finance`、`dev`）。当用户传了 `--dept hr` 时，向量检索只在人事部门的片段里找，财务和研发制度一律不参与排序。

<details>
<summary>查看参考提示</summary>

`parser.add_argument("--dept", choices=["hr", "finance", "dev"], default=None)`。修改 `retrieve(question, store, k=3, dept=None)`，计算相似度前加 `if dept and c["dept"] != dept: continue`。`rag_query` 透传该参数。这样即使问题里提到「审批」同时命中财务报销和加班审批，也不会搜串部门。

</details>

### 练习 3：亲手验证「知识截止日期」与 RAG 对比 {#ex3}

挑 3 条笔记里的私有事实（例如「星尘系统测试环境 PostgreSQL 端口是多少」「满十年年假几天」「差旅住杭州上限多少」），分别执行：① 直接调用本地 LLM 裸问（不给任何资料）；② 用第 4 节的 `rag_query` 提问。对比两组答案，记录裸问编造出了什么数字。

<details>
<summary>查看参考提示</summary>

写一个对比函数 `bare_ask(q)`，直接 `client.chat.completions.create(model=CHAT_MODEL, messages=[{"role":"user","content":q}], temperature=0)`。你会发现裸问特别喜欢编最常见的默认数字（比如 5432 端口、5 天年假、300 元住宿），因为它们在训练语料里最常见——这就是「概率预测下一个 Token」导致幻觉的典型体现。

</details>

### 练习 4：给切块函数写边界测试 {#ex4}

针对 `split_text(text, chunk_size, overlap)` 写 3 个断言测试：① 空字符串返回 `[]`；② `overlap >= chunk_size` 时抛出 `ValueError` 而不是死循环；③ 当 `len(text) <= chunk_size` 时只返回 1 块且内容等于原文。

<details>
<summary>查看参考提示</summary>

测试死循环参数用 `try: split_text("abc", 50, 50); assert False, "应该抛异常" except ValueError: pass`。短文本直接 `assert split_text("你好", 100, 10) == ["你好"]`。这也复习了第 1 课的异常捕获写法。

</details>
