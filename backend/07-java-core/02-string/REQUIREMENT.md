# String

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

String 是 Java 中使用频率最高也最容易被误解的类型：不可变性、字符串常量池、拼接成本、编码问题都藏在日常代码里。理解 String 的内部实现（char[]/byte[]、hash 缓存）能解释大量性能与正确性问题。

本任务从内存模型与常用 API 两个维度吃透 String，并实现一个简化版字符串类加深理解。

## 目标

完成本任务后，你将能够：
- 解释 String 不可变的设计原因与好处
- 说明字符串常量池与 intern() 的行为
- 对比 String/StringBuilder/StringBuffer 的适用场景
- 掌握常用 API 与编码转换中的坑

## 功能需求

1. **内存行为验证（StringMemoryDemo.java）**
   - 验证字面量与 new String() 的 ==/equals 差异，配合 intern() 观察结果变化
   - 用循环拼接 10 万次 String 与 StringBuilder 对比耗时（System.nanoTime 计时）
   - 验证 String 的 hash 缓存：连续两次 hashCode 与修改反射字段（仅演示，不推荐）的说明性实验可改为注释说明
2. **简化字符串类（MyString.java）**
   - 内部持有 char[]，实现 `length/charAt/substring/concat/equals/hashCode/toString`
   - 实现不可变语义：任何"修改"操作返回新实例
3. **API 陷阱笔记（string-notes.md）**
   - 记录 split 的正则陷阱、replaceAll 与 replace 区别、substring 内存泄漏（JDK6）历史、编码不一致乱码案例

## 输入

- MyString 输入：字符串或 char[]
- 拼接次数：10 万（可配置）

## 输出

- 各实验的计时与比较结果
- MyString 的方法行为与 java.lang.String 一致的验证输出

## 约束

1. 使用 Java 8 或更高版本，MyString 不继承 String（final 类无法继承），实现 CharSequence 接口更佳
2. MyString 内部数组不可暴露引用（防御性拷贝）
3. 计时实验取 3 次平均

## 性能要求

- 10 万次拼接：String 版本耗时应明显（≥10 倍）高于 StringBuilder，实测记录

## 异常情况

- charAt/substring 越界抛 `StringIndexOutOfBoundsException`（或 IndexOutOfBoundsException，写明）
- MyString 构造传 null 抛 `NullPointerException`
- 编码实验中不支持的编码名抛 `UnsupportedEncodingException` 并说明

## 验收标准

1. 常量池实验结论正确且解释清楚
2. 拼接性能对比数据真实记录并分析原因
3. MyString 全部方法行为与 String 对应方法一致（含 equals/hashCode 约定）
4. 笔记每个陷阱有可复现代码
5. 编译运行无错误

## 测试要求

1. MyString：空串、单字符、超长串的各方法往返
2. equals/hashCode 契约：相等对象必须有相同 hash
3. split 对 "a,,b" 与 "a.b|c"（含正则元字符）的行为

## 交付要求

1. `StringMemoryDemo.java`、`MyString.java`
2. `string-notes.md` 陷阱笔记与实验数据
3. 附编译运行命令

## 提示

- 常量池实验建议在方法内用局部变量分别构造，避免 JIT 干扰结论
- MyString.hashCode 可直接采用 String 的多项式散列公式
- substring 在 JDK7u6 后已不再共享原数组，笔记里写清版本演变
- 计时对比时注意 JVM 预热，可用 -Xint 或多次运行取稳定值
