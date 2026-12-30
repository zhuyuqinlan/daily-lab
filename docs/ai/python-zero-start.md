---
title: 第 1 课：Python 零基础速成与开发环境
description: 面向零编程基础读者的 Python 入门课：环境安装、uv 虚拟环境、核心语法、函数与异常、JSON/CSV 读写、Pydantic 校验与 asyncio 并发，全程本地可运行。
updated: '2026-12-30'
---

# 第 1 课：Python 零基础速成与开发环境 {#top}

本课不需要任何编程经验，也不需要大模型 API Key。我们会先搭好环境，再用「学生、商品、城市」这些生活化例子过一遍 AI 开发最常用的 Python 知识。
**阅读约定**：代码块里 `#` 后面是注释，运行时会忽略；`# 预期输出:` 标记的是下面那行代码真正运行后打印到终端的结果（用来核对用，不用手敲）。

## 1. Python 在 AI 里干什么？ {#why-python}

大模型只是一个「读文字、写文字的大脑」：它自己不能查数据库、不能读你电脑里的 Excel、不能查天气。Python 就是它的「手和脚」：负责收发大模型请求、解析返回的 JSON、清洗文档资料、替大模型执行真实工具。掌握本课这不到一成的 Python 核心语法，就足够做 AI 应用了。

## 2. 安装 Python、VS Code 与 uv 虚拟环境 {#setup}

### 2.1 安装 Python（Windows 最关键的勾选） {#install-python}

1. 到 [python.org/downloads](https://www.python.org/downloads/) 下载 **Python 3.11～3.13** 的 64 位安装包（3.12 兼容性很稳）。
2. 双击安装，**第一屏最底部务必勾选 `Add python.exe to PATH`**，再点 `Install Now`。漏勾的话终端会提示「不是内部或外部命令」。

装完按 `Win + R` 输入 `powershell` 回车，执行 `python --version`，应打印 `Python 3.12.10`（末位小版本号不同正常）。若弹出微软商店或找不到命令：重新运行安装包选 `Modify` 勾选 PATH，或卸载重装确认勾选。macOS 用 `python3 --version` 检查，后文的 `python` 换成 `python3`。

### 2.2 安装 VS Code {#install-vscode}

从 [code.visualstudio.com](https://code.visualstudio.com/) 下载免费的 Visual Studio Code。打开后按 `Ctrl+Shift+X` 搜索安装微软官方 **Python** 扩展（会附带 Pylance 智能提示）。新建一个文件夹 `ai-study`，在 VS Code 里「文件 → 打开文件夹」选中它，按 `` Ctrl+` ``（数字 1 左边的键）打开内置终端。

### 2.3 为什么必须用虚拟环境？uv 推荐工作流 {#uv-venv}

项目 A 要 `pydantic` 2.5 版、项目 B 要 2.10 版，全装进系统 Python 就会像几个装修队共用一个工具箱、螺丝刀互相打架。**虚拟环境（`.venv` 文件夹）就是给每个项目发一个独立工具箱**。

推荐用 **uv**（极速 Python 包管理器，替代传统 pip + venv）。在 PowerShell 任选一种安装（装完关闭重开终端生效）：

```powershell
# 方式一：官方一键脚本（推荐）
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
# 方式二（二选一即可）：winget 或已装好的 pip
winget install astral-sh.uv
# python -m pip install uv
```

执行 `uv --version` 有版本号后，在 `ai-study` 目录里创建并激活虚拟环境：

```powershell
uv venv                            # 在当前目录创建 .venv
.venv\Scripts\Activate.ps1         # Windows PowerShell 激活
# macOS / Linux 终端改用：source .venv/bin/activate（目录是 bin 不是 Scripts，斜杠用正斜杠）
```

激活成功后命令行最左边会出现 `(.venv)`。若 PowerShell 红字报错「禁止运行此脚本」，执行一次 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` 输入 `Y` 确认，再重新激活即可。

日常装包、导出依赖、免激活运行脚本：

```powershell
uv pip install pydantic            # 往当前虚拟环境装包（后面第 8 节要用）
uv pip freeze > requirements.txt   # 导出依赖版本清单；换电脑用 uv pip install -r requirements.txt 还原
uv pip install openai              # 免激活：不执行 Activate.ps1 也能装进当前目录 .venv
uv run python hello.py             # 免激活直接运行脚本，自动使用 .venv 里的解释器
```

### 2.4 环境自检脚本：治 90% 的「装了包却报 ModuleNotFoundError」 {#self-check}

把下面保存为 `check_env.py`，用 `python check_env.py` 运行：

```python
import sys
print("Python 版本:", sys.version.split()[0])   # 预期输出: Python 版本: 3.12.10
print("解释器路径:", sys.executable)              # 预期输出: 解释器路径: D:\study\ai-study\.venv\Scripts\python.exe
```

**重点看路径里有没有 `.venv`**：如果打印的是 `C:\Python312\python.exe`（全局 Python），而你的包安装在 `.venv` 里，运行必报 `ModuleNotFoundError`。这说明 VS Code 选错了解释器——按 `Ctrl+Shift+P` 输入 `Python: Select Interpreter`，选带 `('.venv')` 的那一项。

## 3. 变量、数字与字符串 {#variables-strings}

### 3.1 print、f-string 与动态类型 {#print-type}

```python
name = "小林"            # str 字符串（文字要加引号）
score = 87.456           # float 小数
age = 19                 # int 整数
is_pass = True           # bool 布尔值，只有 True 和 False（首字母大写）
nickname = None          # NoneType 空值，表示「暂时没有」

# f-string：字符串前加 f，用 {} 嵌入变量；{score:.1f} 表示保留 1 位小数
print(f"姓名: {name}, 分数: {score:.1f}")  # 预期输出: 姓名: 小林, 分数: 87.5
print(type(age), type(nickname))           # 预期输出: <class 'int'> <class 'NoneType'>
age = "十九"                               # 动态类型：变量可以重新指向另一种类型（不建议乱改）
print(age, type(age))                      # 预期输出: 十九 <class 'str'>
```

### 3.2 类型转换的坑：input 读进来永远是 str {#type-convert}

```python
print(float("12.5") + 1)        # 预期输出: 13.5（字符串转小数）
print(int("18") + 1)            # 预期输出: 19（字符串转整数）
# int("3.5") 会直接报 ValueError！字符串带小数点必须先转 float 再转 int 截断
print(int(float("3.5")))        # 预期输出: 3
raw = input("请输入年龄：")      # 假设你在终端敲了 20，raw 的值仍是字符串 "20"，不是数字！
print("明年", int(raw) + 1)      # 预期输出: 明年 21
```

### 3.3 字符串常用方法：清洗大模型文本必备 {#string-methods}

```python
text = "  Python,AI,RAG  "
# strip 去两端空白；repr 让首尾空格显形
print(repr(text.strip()))               # 预期输出: 'Python,AI,RAG'
# lower() 则转全小写
print(text.strip().upper())             # 预期输出: PYTHON,AI,RAG
print("我爱Java".replace("Java", "Python"))  # 预期输出: 我爱Python
tags = text.strip().split(",")          # split 按分隔符切成列表
print(tags, len(tags))                  # 预期输出: ['Python', 'AI', 'RAG'] 3
# join 用 "-" 把列表拼回字符串
print("-".join(tags))                   # 预期输出: Python-AI-RAG
s = "abcdefghij"
# 切片含头不含尾；[::-1] 步长 -1 即反转
print(s[:3], s[-3:], s[::-1])           # 预期输出: abc hij jihgfedcba
print("RAG" in text)                    # 预期输出: True
```

## 4. 四大容器：list、tuple、set、dict {#containers}

### 4.1 list 列表与「引用坑」 {#list-basics}

列表就是有序、能增删改的排排格子，下标从 `0` 开始，负数 `-1` 表示倒数第 1 个。

```python
cities = ["北京", "上海", "广州"]
cities.append("深圳")                    # 末尾追加 1 个
cities.extend(["杭州", "成都"])          # 一次追加多个
cities.insert(1, "武汉")                 # 在下标 1 处插入（武汉插到上海前面）
cities.pop()                             # 弹出并删除末尾元素（删掉成都）
cities.remove("上海")                    # 删除第一个值为“上海”的元素
print(cities)        # 预期输出: ['北京', '武汉', '广州', '深圳', '杭州']
print(cities[0], cities[-1], cities[:3])  # 预期输出: 北京 杭州 ['北京', '武汉', '广州']

# 引用坑：b = a 只是给同一个列表起外号，改 b 会连 a 一起改！
a = [1, 2, 3]
b = a
b.append(99)
print("b = a:", a)        # 预期输出: b = a: [1, 2, 3, 99]
c = [1, 2, 3]
d = c.copy()              # 想真正复制一份，用 copy()（或 c[:]）
d.append(99)
print("copy 后:", c, d)   # 预期输出: copy 后: [1, 2, 3] [1, 2, 3, 99]
```

### 4.2 tuple 解包与 set 集合实战 {#tuple-set}

```python
point = (120.6, 30.2)       # tuple 元组：用小括号，创建后不可改
lon, lat = point            # 解包：按位置依次赋值给多个变量
a, b = 10, 20
a, b = b, a                 # 原理：先算出右边的新元组 (20, 10)，再拆开赋给 a 和 b，无需临时变量
print(lon, lat, a, b)       # 预期输出: 120.6 30.2 20 10

# set 集合自动去重，& 交集、| 并集、- 差集（判断标签重叠极常用）
tags_a = {"RAG", "Python", "RAG"}
tags_b = {"Python", "Agent"}
tags_a.add("向量库")
# sorted 排序避免集合打印顺序随机
print("交集:", sorted(tags_a & tags_b))   # 预期输出: 交集: ['Python']
print("差集:", sorted(tags_a - tags_b))   # 预期输出: 差集: ['RAG', '向量库']
# 差集是“只在 a 有、不在 b 的”；并集 | 是合并去重
print("并集个数:", len(tags_a | tags_b))  # 预期输出: 并集个数: 4
```

### 4.3 dict 字典与嵌套 JSON 读取 {#dict-basics}

`dict` 就是 Python 版的 JSON 对象：`键: 值` 成对存放。AI 开发里 80% 的数据搬运都是在 dict、list 和 JSON 字符串之间转换。

```python
student = {"name": "小林", "score": 85}
student["age"] = 19          # 键不存在则新增
student["score"] = 90        # 键已存在则修改
student.pop("age")           # 删除并返回该键的值
# get(键, 默认值)：键不存在给兜底值，不抛 KeyError
print(student.get("city", "未知城市"))   # 预期输出: 未知城市
for k, v in student.items():             # .items() 同时拿到键和值
    print(f"{k}={v}")
# 上面两行循环预期输出:
# name=小林
# score=90
# 直接 student["city"] 取不存在的键会抛 KeyError，优先用 .get()

# 嵌套 dict 读接口/JSON 数据：一层层取，每层用 get 给空字典兜底
resp = {"data": {"items": [{"title": "Python 入门", "views": 1024}]}}
title = resp.get("data", {}).get("items", [{}])[0].get("title")
print(title)  # 预期输出: Python 入门
```

## 5. 条件、循环与推导式 {#control-flow}

### 5.1 if/elif/else 与缩进铁律 {#if-else}

Python 不用大括号包代码块，靠**每级 4 个空格的缩进**。同一层语句必须对齐，**严禁 Tab 和空格混用**（VS Code 右下角确认显示 `Spaces: 4`）。

```python
score = 86
if score >= 90:
    grade = "优秀"
elif score >= 60:        # 注意是 elif，不是 Java 的 else if
    grade = "及格"
else:
    grade = "不及格"
print(f"等级：{grade}")  # 预期输出: 等级：及格
```

### 5.2 for / while、range、enumerate 与 zip {#loops}

```python
prices = [19.9, 5.0, 128.0]
# range(start, stop, step) 含头不含尾（stop 本身取不到），生成 0,2,4,6,8
print(list(range(0, 10, 2)))  # 预期输出: [0, 2, 4, 6, 8]
for i, p in enumerate(prices):  # enumerate 同时给下标和值
    print(f"第{i + 1}件:{p}元")
# 循环三行预期输出:
# 第1件:19.9元
# 第2件:5.0元
# 第3件:128.0元
for name, price in zip(["苹果", "香蕉", "橙子"], prices):  # zip 像拉链把两个列表一一配对
    print(f"{name}:{price}")
# zip 三行预期输出:
# 苹果:19.9
# 香蕉:5.0
# 橙子:128.0
count = 2
while count > 0:       # while 只要条件为真就循环，内部必须改变条件否则死循环
    count -= 1         # 等价于 count = count - 1
print("循环结束")       # 预期输出: 循环结束
```

### 5.3 列表与字典推导式（含可读性边界） {#comprehension}

```python
scores = [45, 88, 59, 92, 76]
passed = [s for s in scores if s >= 60]  # 列表推导式：[取值表达式 for x in 列表 if 过滤条件]
print(passed)                              # 预期输出: [88, 92, 76]
name_len = {n: len(n) for n in ["RAG", "Agent"]}  # 字典推导式：{键: 值 for ...}
print(name_len)                            # 预期输出: {'RAG': 3, 'Agent': 5}
# 可读性边界：超过一行、要带 try/except 或多层 if 的逻辑，老老实实写普通 for 循环，别硬塞进一行。
```

## 6. 函数、模块与异常 {#functions}

### 6.1 def、参数与可变默认参数大坑 {#def-basics}

```python
# 注解 list[float] 和 -> float 只是说明书：提示参数是浮点列表、返回浮点数，Python 运行时默认不强制检查！
# str | None 表示「字符串或者 None 都可以」。Pydantic 会在第 8 节替我们做强校验。
def calc_avg(scores: list[float], digits: int = 1) -> float:
    if not scores:
        return 0.0
    return round(sum(scores) / len(scores), digits)

# 位置参数按顺序传
print(calc_avg([80, 90, 70]))                        # 预期输出: 80.0
# 关键字参数写 参数名=值（digits 默认值是1，这里覆盖为2）
print(calc_avg(scores=[80, 90], digits=2))           # 预期输出: 85.0

# 坑：默认参数 def add(x, items=[]) 只在函数定义那一刻创建一次列表，多次调用会共享累积！
def add_bad(x, items=[]):      # items 默认指向同一个列表
    items.append(x)
    return items

def add_good(x, items: list[int] | None = None):  # 正确写法：默认 None，每次进函数新建空列表
    if items is None:
        items = []
    items.append(x)
    return items

print(add_bad(1))               # 预期输出: [1]
print(add_bad(2))               # 预期输出: [1, 2]
# 注：若写在一行 print(add_bad(1), add_bad(2))，Python 会把参数全部求值完再打印，你会看到两个 [1, 2]！
print(add_good(1), add_good(2)) # 预期输出: [1] [2]

# *args 收多余位置参数成 tuple，**kwargs 收多余关键字参数成 dict（AI SDK 转发参数时常见）
def demo_args(first, *args, **kwargs):
    return first, args, kwargs   # return 多个值本质就是返回一个 tuple，可解包
f, rest, opts = demo_args("URL", "chat", "rag", timeout=30)
print(f, rest, opts)  # 预期输出: URL ('chat', 'rag') {'timeout': 30}
```

### 6.2 import、`__name__ == "__main__"` 与异常处理 {#modules-exceptions}

Python 里一个 `.py` 文件就是一个模块，`import math` 或 `from pathlib import Path` 即可引入工具。文件里的 `__name__` 在**直接 `python 文件.py` 运行时**等于 `"__main__"`，在**被别人 `import` 时**等于模块名。把启动代码放进 `if __name__ == "__main__":`，别人 import 你的函数就不会误跑主流程。

```python
def divide(a: float, b: float) -> float:
    if b == 0:
        raise ValueError("除数不能为 0")   # raise 主动抛异常，把不合法输入拦在早期
    return a / b

if __name__ == "__main__":
    for text in ["10", "0", "abc"]:
        try:
            # 只捕获你能处理的具体异常类型，严禁裸写 except: pass（会把所有 bug 悄悄吞掉）
            val = divide(10, float(text))
        except ValueError as e:
            print(f"输入 {text!r} 出错：{e}")
        else:
            # else 块：只有 try 里完全没报错才执行
            print(f"输入 {text!r} 成功：{val}")
        finally:
            # finally 块：不管成不成功都执行（常用来关闭文件或连接）
            print("检查结束")
```

预期输出（每轮循环打印两行，共 6 行）：

```text
输入 '10' 成功：5.0
检查结束
输入 '0' 出错：除数不能为 0
检查结束
输入 'abc' 出错：could not convert string to float: 'abc'
检查结束
```

## 7. 文件读写与 JSON / CSV：AI 数据处理主战场 {#files-json}

### 7.1 pathlib 与 utf-8 编码铁律 {#pathlib-encoding}

不要手写 `"C:\new\test.txt"`（`\n` 会被当成换行符！）。用标准库 `pathlib.Path`，拼路径直接用 `/` 运算符，Windows 和 macOS 都能跑。
Windows 中文系统读 UTF-8 文件常报 `UnicodeDecodeError: 'gbk' codec can't decode byte...`，因为 `open()` 默认用了系统 GBK。**解法永远是显式写 `encoding="utf-8"`**。`with open(...) as f:` 代码块结束会自动关文件，不怕忘。

### 7.2 json 三兄弟与完整统计脚本 {#json-basics}

- `json.loads(s)`：把 **字符串**（s = string）解析成 Python 字典/列表（大模型 API 返回文本就用它）。
- `json.load(f)`：从**文件对象** f 直接读出字典/列表。
- `json.dumps(obj, ensure_ascii=False)`：把字典/列表转成 JSON 字符串；`ensure_ascii=False` 让中文原样保留，不变成 `\u59d3` 这种乱码。

```python
import json
from pathlib import Path

base = Path(__file__).parent                      # __file__ 是当前脚本路径，.parent 取所在目录
in_path = base / "students.json"                  # / 自动拼路径并转成正确的分隔符
out_path = base / "summary.json"

# 先造一份输入数据写进 students.json（实际工作中换成你已有的文件即可）
students = [
    {"name": "小林", "scores": [80, 92, 70]},
    {"name": "小王", "scores": [55, 61, 58]},
    {"name": "小陈", "scores": [95, 98]},
]
in_path.write_text(json.dumps(students, ensure_ascii=False, indent=2), encoding="utf-8")

# 用 with open 读文件：json.load 直接把文件流解析成 list[dict]
with open(in_path, "r", encoding="utf-8") as f:
    rows = json.load(f)

summary = []
for stu in rows:
    avg = sum(stu["scores"]) / len(stu["scores"])
    summary.append({"name": stu["name"], "avg": round(avg, 1), "pass": avg >= 60})

# indent=2 让写出的 JSON 带缩进好看；with open 写文本模式 "w"
with open(out_path, "w", encoding="utf-8") as f:
    f.write(json.dumps(summary, ensure_ascii=False, indent=2))
print("写出成功:", out_path.name, "人数:", len(summary))  # 预期输出: 写出成功: summary.json 人数: 3
print(out_path.read_text(encoding="utf-8")[:45])           # 预期输出: 前 45 个字符预览，能看到 name 和 avg 字段
```

打开同目录下的 `summary.json`，你会看到带缩进的中文 JSON：`小林` 均分 `80.7` 及格，`小王` `58.0` 不及格，`小陈` `96.5` 及格。

### 7.3 csv.DictReader 读表格 {#csv-read}

```python
import csv
from io import StringIO

# 实际读本地文件用：open("data.csv", newline="", encoding="utf-8")，这里用内存字符串演示
csv_text = "name,age,city\n小林,19,武汉\n小王,21,长沙\n"
reader = csv.DictReader(StringIO(csv_text))  # 自动把第一行表头当字典的键
for row in reader:
    print(f"{row['city']}的{row['name']}今年{row['age']}岁")
```

预期输出：

```text
武汉的小林今年19岁
长沙的小王今年21岁
```

## 8. Pydantic 入门：给数据请一个严格门卫 {#pydantic-intro}

大模型返回 JSON 时，可能把分数写成 `"一百"`、漏字段或给出 180 分，原生类型注解在运行时不会拦。Pydantic 能按规则做**运行时强校验**（先确保 `uv pip install pydantic`）：

```python
from pydantic import BaseModel, Field, ValidationError

class Student(BaseModel):
    name: str = Field(min_length=1)          # 字符串长度至少为 1
    score: float = Field(gt=0, le=100)       # gt 大于 0，le 小于等于 100

# model_validate 接收字典校验，连 "88" 也会自动转成 float
s = Student.model_validate({"name": "小林", "score": "88"})
print(s.name, s.score, type(s.score))        # 预期输出: 小林 88.0 <class 'float'>

try:
    Student.model_validate({"name": "", "score": 150})
except ValidationError as e:                 # 校验失败抛 ValidationError，错误信息精确到每个字段
    print("校验失败，共", e.error_count(), "个字段有问题")  # 预期输出: 校验失败，共 2 个字段有问题
    # 把这个 e 转成字符串反馈给大模型，就能让它知道自己错在哪、自动修正（第 2 课会实战）
```

## 9. 类与对象极简版：看懂 SDK 属性链即可 {#class-basics}

`resp.choices[0].message.content` 只是连续取对象属性：`resp` 里有个 `choices` 列表，取第 `0` 个，再取它的 `message`，最后取 `content` 字符串。类就是把属性和方法打包的模板。

```python
from dataclasses import dataclass

class Message:
    def __init__(self, role: str, content: str):  # __init__ 是创建对象时自动执行的构造函数，self 指实例自己
        self.role = role                         # self.role 是实例属性，把传进来的参数存到对象身上
        self.content = content

    def preview(self) -> str:                    # 实例方法第一个参数永远是 self
        return f"[{self.role}] {self.content[:8]}"

@dataclass                                       # 装饰器：只要声明字段类型，自动生成 __init__
class Choice:
    message: Message

resp_choices = [Choice(message=Message("assistant", "你好，我是 AI 助手"))]
print(resp_choices[0].message.content)           # 预期输出: 你好，我是 AI 助手
print(resp_choices[0].message.preview())         # 预期输出: [assistant] 你好，我是 AI
```

## 10. 异步编程 15 分钟入门：3 秒变 1 秒实验 {#asyncio-intro}

大模型回复要等 5～30 秒，99% 时间是在等网络（IO 等待）。同步循环是一个请求等完再发下一个；`asyncio` 是**单线程事件循环**：一个任务挂起等网络时，立刻切去发别的任务，谁先回消息先处理谁。下面代码用 `asyncio.sleep` 模拟网络等待，**不需要任何 API Key**：

```python
import asyncio
import time

def fetch_sync(name: str) -> str:
    time.sleep(1)                 # time.sleep 会把整个线程卡死 1 秒
    return f"{name}完成"

async def fetch_async(name: str) -> str:  # async def 定义协程函数，调用它不会立刻执行，而是返回协程对象
    await asyncio.sleep(1)               # await 表示「挂起等待 1 秒，期间让出控制权给事件循环去跑别的任务」
    return f"{name}完成"

t0 = time.perf_counter()          # perf_counter() 返回高精度当前秒数，前后相减就是耗时
sync_res = [fetch_sync("A"), fetch_sync("B"), fetch_sync("C")]
print("同步耗时:", round(time.perf_counter() - t0, 1), "秒")  # 预期输出: 同步耗时: 3.0 秒

async def main():
    t1 = time.perf_counter()
    # asyncio.gather 同时并发启动多个协程，等全部完成后按原顺序返回结果列表
    res = await asyncio.gather(fetch_async("A"), fetch_async("B"), fetch_async("C"))
    print("并发结果:", res, "耗时:", round(time.perf_counter() - t1, 1), "秒")
    # 预期输出: 并发结果: ['A完成', 'B完成', 'C完成'] 耗时: 1.0 秒

if __name__ == "__main__":
    asyncio.run(main())   # 普通程序的入口用 asyncio.run 启动事件循环（async 函数不能直接当普通函数跑出结果）
```

**何时用 asyncio**：同时调几十个 LLM 请求、批量网络抓取时用 `async def` + `await`（对应 SDK 用 `AsyncOpenAI`）；本地脚本、少量顺序请求用普通同步即可。牢记：在 async 函数里写 `time.sleep()` 会卡死整个事件循环，要写 `await asyncio.sleep()`。

## 11. 常见报错速查表 {#errors-table}

看报错先看**最后一行**的异常类型和说明，再往上找你 `.py` 文件名和行号。

| 报错类型 | 典型原因 | 一句话排查 |
| --- | --- | --- |
| `SyntaxError` | 漏冒号 `:`、引号没闭合、括号少一半 | 检查报错行和它上一行末尾的符号 |
| `IndentationError` | 缩进不是 4 空格倍数，或 Tab/空格混用 | 统一改成 4 个空格缩进 |
| `NameError` | 变量名拼错、还没赋值就用 | 检查拼写和定义顺序 |
| `TypeError` | `"5" + 1` 字符串加整数，或对 None 取下标 | 打印 `type(变量)` 看真实类型再转换 |
| `ValueError` | `int("3.5")`、`int("abc")` 转数字失败 | 检查字符串内容，用 `try/except ValueError` 兜底 |
| `KeyError` | `dict["不存在的键"]` | 改用 `dict.get("键", 默认值)` |
| `IndexError` | 列表 3 个元素却取 `items[3]`（最大下标是 2） | 先 `print(len(items))` 核对边界 |
| `ModuleNotFoundError` | 装了包却提示找不到模块 | 跑第 2.4 节自检脚本，核对解释器是否在 `.venv` |

## 12. 动手练习 5 题 {#exercises}

### 练习 1：清洗混有脏数据的分数 {#ex1}

给定 `raw = ["85", " 92 ", "abc", "60.5", ""]`，过滤掉无法转成数字的项（注意 `int` 不行要用 `float`），得到浮点列表，并打印及格人数和平均分（保留 1 位小数）。

<details>
<summary>查看参考提示</summary>

循环里先 `s = item.strip()`，若 `not s: continue`，再用 `try: nums.append(float(s)) except ValueError: continue`。得到 `[85.0, 92.0, 60.5]`，及格 3 人，平均 `79.2`。

</details>

### 练习 2：标签交并差 {#ex2}

`c1 = {"Python", "AI", "RAG"}`，`c2 = {"Java", "AI", "RAG"}`，`c3 = {"RAG", "Python", "Agent"}`。求三门共同标签，以及「`c1` 有而 `c3` 没有」的标签。

<details>
<summary>查看参考提示</summary>

三门共同用交集 `c1 & c2 & c3`，结果为 `{'RAG'}`。差集 `c1 - c3` 结果为 `{'AI'}`（差集有方向，`c3 - c1` 则是 `{'Agent'}`）。

</details>

### 练习 3：按类别分组 {#ex3}

把 `items = [{"n": "书", "c": "文具"}, {"n": "笔", "c": "文具"}, {"n": "杯", "c": "生活"}]` 转成 `{"文具": ["书", "笔"], "生活": ["杯"]}` 结构。

<details>
<summary>查看参考提示</summary>

遍历 items，写 `groups.setdefault(x["c"], []).append(x["n"])`。`dict.setdefault(键, 默认值)` 在键不存在时先塞入默认值再返回它，省得手写 if。

</details>

### 练习 4：安全折扣计算并写 JSON {#ex4}

写函数 `discount(price: float, rate: float) -> float`，要求 `price >= 0` 且 `0 < rate <= 1`，否则 `raise ValueError("参数不合法")`。主流程从 `input()` 读两个数，合法则把结果（中文键名）写入 `discount.json`，非法则打印提示而不崩溃。

<details>
<summary>查看参考提示</summary>

`float(input())` 和函数调用都放进同一个 `try` 块，统一 `except ValueError as e` 打印 `e`。写文件记得 `json.dumps({"折后价": val}, ensure_ascii=False)` 加 `encoding="utf-8"`。

</details>

### 练习 5：并发模拟 6 个请求 {#ex5}

编号 `1~6` 的模拟请求，偶数耗时 1 秒、奇数耗时 2 秒（用 `asyncio.sleep`），用 `asyncio.gather` 并发执行，验证总耗时约 2 秒而不是累加的 9 秒，且结果顺序与 `1~6` 一致。

<details>
<summary>查看参考提示</summary>

写 `async def worker(n): await asyncio.sleep(1 if n % 2 == 0 else 2); return f"done-{n}"`，然后在 `async def main():` 里 `res = await asyncio.gather(*(worker(i) for i in range(1, 7)))`（`*` 把列表展开为位置参数），外层用 `asyncio.run(main())` 启动。总耗时取决于最慢的任务（2 秒）。

</details>

## 13. 下一步去哪？ {#next-step}

- 想继续看工程向进阶语法与工具调用规范，读 [Python 应用开发基础](/ai/fundamentals#python-basics)。
- 想用本地免费模型（不花一分钱 API 费）真正跑通 AI 对话，进入 [第 2 课：大模型 API 本地跑通与对话程序实战](/ai/llm-app-zero-start)。
