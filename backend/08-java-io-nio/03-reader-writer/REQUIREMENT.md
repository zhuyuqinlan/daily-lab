# Reader/Writer

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

字节流面向二进制，字符流面向文本。Reader/Writer 在字节流之上叠加字符集解码/编码，理解"文本=字节+字符集"这一层，才能根治中文乱码问题。InputStreamReader 是两者的桥梁。

本任务通过编码对照实验与文本处理程序，彻底掌握字符流与字符集。

## 目标

完成本任务后，你将能够：
- 解释字节流与字符流的分工及转换桥梁
- 说明字符集（UTF-8/GBK/UTF-16）对同一文本的字节差异
- 熟练使用 BufferedReader/PrintWriter 处理文本行
- 排查并修复典型乱码问题

## 功能需求

1. **编码对照实验（EncodingCompare.java）**
   - 将含中文/emoji/特殊符号的字符串分别按 UTF-8、GBK、UTF-16LE 编码，打印各字节序列长度与内容
   - 用错误字符集解码（UTF-8 字节按 GBK 读）复现乱码，再修复
2. **文本处理程序（TextProcessor.java）**
   - 逐行读取 UTF-8 文本文件，统计行数/字符数（按字符而非字节）/词频 Top10，输出到结果文件
   - 必须使用 BufferedReader.readLine 与 PrintWriter
3. **桥梁实验（BridgeDemo.java）**
   - 用 InputStreamReader 显式指定字符集读同一文件，分别以正确与错误字符集读取，对比输出

## 输入

- 测试文本文件（≥1 万行，含中英文混排与空行）
- 字符集名称参数

## 输出

- 各编码的字节序列（hex）与长度
- 词频统计结果文件（UTF-8 输出）

## 约束

1. 使用 Java 8 或更高版本，仅用 java.io/java.nio.charset
2. 逐行处理，禁止一次读入全部内容
3. 输出文件必须显式 UTF-8

## 性能要求

- 1 万行文本处理 ≤1 秒

## 异常情况

- 不支持的字符集抛 UnsupportedCharsetException，捕获并提示
- 非法字节序列（截断的多字节字符）用 CodingErrorAction.REPLACE 演示替换符行为

## 验收标准

1. 三种编码长度与 hex 序列正确（可用 xxd 对照）
2. 乱码复现与修复过程记录完整
3. 词频统计结果正确（与手工抽验一致）
4. 结果文件以 UTF-8 打开无乱码
5. 编译运行无错误

## 测试要求

1. 空文件、全空行、单行长文本
2. 含 BOM 的 UTF-8 文件读取行为观察
3. emoji（四字节字符）的 char 计数与码点计数差异

## 交付要求

1. `EncodingCompare.java`、`TextProcessor.java`、`BridgeDemo.java`
2. 附编译运行命令
3. 输出与乱码分析记录

## 提示

- "乱码"= 编码与解码字符集不一致，修复方向永远是统一字符集
- 一个 emoji 占两个 char，length() 与 codePointCount() 会给出不同答案
- InputStreamReader 若不指定字符集将使用平台默认值——这是乱码的最大来源
- 词频统计可先用 HashMap 计数再排序输出
