# 类加载

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

Java 的"一次编写到处运行"建立在类加载机制上：字节码在运行期被加载、链接、初始化。双亲委派模型保证核心类安全，自定义 ClassLoader 是热部署、加密、模块隔离、SPI 的基础。反射任务铺垫了"运行期看类"，本任务深入"运行期造类"。

本任务观察加载全流程并手写自定义 ClassLoader。

## 目标

完成本任务后，你将能够：
- 说出加载、验证、准备、解析、初始化五阶段的职责
- 解释双亲委派模型及其打破场景（SPI、热部署）
- 用 -verbose:class 观察真实加载顺序
- 手写自定义 ClassLoader 从加密文件加载类

## 功能需求

1. **加载顺序观察（ClassLoadingObservation.java）**
   - 用 -verbose:class 运行含父类、静态字段、静态块、实例块的类，记录初始化顺序
   - 验证类初始化触发时机：new、访问静态字段（非 final）、反射、main 所在类；验证不触发的场景（数组定义、访问 static final 常量）
2. **自定义 ClassLoader（EncryptedClassLoader.java）**
   - 约定：class 文件字节先按简单异或密钥加密存盘
   - 重写 findClass：读文件→解密→defineClass
   - 加载后反射调用其 sayHello 方法验证
3. **双亲委派实验（ParentDelegationDemo.java）**
   - 同一自定义类被两个不同 ClassLoader 实例加载，验证 instanceof 为 false 且类对象不同
   - 用 getParent() 打印委派链

## 输入

- 加密 class 文件：由工具方法将编译产物加密输出
- 类名与方法名约定在程序常量中

## 输出

- 初始化顺序记录、委派链打印
- 自定义加载器加载成功并调用方法的输出

## 约束

1. 使用 Java 8 或更高版本；不使用 URLClassLoader 直接绕过（必须自己实现 findClass）
2. 加密算法用异或即可，重点是加载流程而非加密强度
3. 实验输出粘贴 -verbose:class 的关键行

## 性能要求

- 无特殊性能要求，重点在于理解机制

## 异常情况

- class 文件不存在或密钥错误导致 ClassFormatError，捕获并给出可读提示
- findClass 找不到类时抛 ClassNotFoundException（遵循约定）

## 验收标准

1. 五阶段职责描述正确（写入笔记）
2. 六个触发/不触发场景实验证据齐全
3. 加密类加载成功且方法调用正确
4. 双亲委派与"类加载器身份"实验结论正确
5. 编译运行无错误

## 测试要求

1. 加载 tampered（篡改字节）文件的行为
2. loadClass 二次加载走缓存（defineClass 不重复执行）
3. 静态块的执行次数与类初始化一一对应

## 交付要求

1. `ClassLoadingObservation.java`、`EncryptedClassLoader.java`、`ParentDelegationDemo.java`
2. 附编译、加密、运行命令
3. 笔记含五阶段说明与 -verbose:class 记录

## 提示

- 初始化顺序：父静态→子静态→父实例块/字段→父构造→子实例块/字段→子构造
- findClass 只负责"找到字节码"，委派逻辑在 loadClass 默认实现里
- 类的唯一性 = ClassLoader 身份 + 全限定名
- static final String 编译期常量在准备阶段入常量池，不触发初始化
