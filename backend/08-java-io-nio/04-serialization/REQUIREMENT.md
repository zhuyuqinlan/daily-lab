# 序列化

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

序列化把对象变成可传输/可存储的字节序列。Java 原生序列化（Serializable）虽在现代系统中多被 JSON/Protobuf 取代，但其 serialVersionUID、transient、安全风险等概念是理解一切序列化框架的基石。

本任务实操原生序列化的完整行为与陷阱，并对比 JSON 序列化。

## 目标

完成本任务后，你将能够：
- 解释 serialVersionUID 的作用与不兼容变更的后果
- 正确使用 transient 排除敏感/派生字段
- 说明 Java 反序列化的安全风险与防护思路
- 对比原生序列化与 JSON 序列化的差异

## 功能需求

1. **基础序列化（SerializationDemo.java）**
   - User 对象（name、age、password、createTime）写入文件并读回
   - password 标记 transient，验证读回为 null，并解释替代方案
2. **版本演化实验（VersionEvolution.java）**
   - v1 类序列化保存后，v2 类增加字段并显式 serialVersionUID 再反序列化，验证兼容
   - 演示未固定 serialVersionUID 时修改类导致的 InvalidClassException
3. **深层对象图（NestedSerialization.java）**
   - 序列化含集合与嵌套对象的对象图（如 Order 含 List<Item>）
   - 验证同一对象被引用两次时只序列化一次（引用共享）
4. **JSON 对比实验**
   - 同一对象用原生序列化与 JSON（可用纯手工拼接或引入 fastjson/jackson，二选一并写明）对比字节数与可读性

## 输入

- 程序内构造的对象图
- 序列化输出文件路径

## 输出

- 反序列化后的对象状态打印
- 版本演化实验的成功/异常结果

## 约束

1. 使用 Java 8 或更高版本
2. 所有可序列化类必须显式声明 serialVersionUID
3. 敏感字段演示后须在笔记中写明生产环境禁止原生序列化传输敏感数据

## 性能要求

- 无特殊性能要求，重点在于行为与语义

## 异常情况

- 读入非序列化数据（如文本文件）抛 StreamCorruptedException，捕获并提示
- 类未实现 Serializable 的字段序列化时抛 NotSerializableException，演示
- serialVersionUID 不匹配抛 InvalidClassException，作为实验预期结果

## 验收标准

1. transient 字段行为与解释正确
2. 版本演化两个方向（兼容与不兼容）均有实验证据
3. 对象图引用共享行为验证（两次引用读回是同一实例）
4. JSON 对比表（字节数、可读性、跨语言）完整
5. 编译运行无错误

## 测试要求

1. 空对象、null 字段、空集合的序列化往返
2. 循环引用（A 引用 B、B 引用 A）的行为观察与说明
3. 文件损坏（截断字节）时的异常路径

## 交付要求

1. `SerializationDemo.java`、`VersionEvolution.java`、`NestedSerialization.java`
2. 附编译运行命令
3. 对比实验记录与安全笔记

## 提示

- serialVersionUID 是类的"版本指纹"，不写则 JVM 按类结构自动生成
- transient + writeObject/readObject 自定义是加密敏感字段的正规姿势
- 引用共享由 handle 机制实现，writeUnshared/reset 可改变行为
- 思考：为什么反序列化不可信数据等于远程代码执行风险
