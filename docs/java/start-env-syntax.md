---
title: 第 1 课：环境搭建与第一个 Java 程序
description: 写给零基础读者的 Java 起步课：认识 JDK/JRE/JVM，在 Windows、macOS、Linux 上安装配置 JDK，手写运行 HelloWorld，系统掌握变量、8 种基本类型、运算符与包机制。
updated: '2026-12-30'
---

# 第 1 课：环境搭建与第一个 Java 程序

你好，欢迎开始 Java 学习！这一课不要求你有任何编程经验。我们会先弄清楚电脑怎样运行 Java 程序，亲手把第一个程序跑起来，然后扎扎实实学会变量、数据类型、运算符和代码组织方式。

本套零基础入门课一共三课，建议按顺序阅读和敲代码：

1. **第 1 课（本文）**：[环境搭建与第一个 Java 程序](/java/start-env-syntax)——搭好环境，认识变量、类型、运算符与包。
2. [第 2 课：流程控制、字符串、数组与方法](/java/start-control-oop)——让程序会做判断、重复劳动、处理文字与批量数据。
3. [第 3 课：面向对象、集合入门与异常](/java/start-class-exception)——学会用类组织代码、使用集合容器，并从容处理错误。

学完三课并完成每课末尾的练习后，你可以继续阅读 [Java 核心：集合、泛型、IO 与反射](/java/core) 和 [JVM 原理与并发编程](/java/jvm-concurrency)。

## 一、认识 JDK、JRE 与 JVM {#jdk-jre-jvm}

### 1.1 什么是 JVM：一次编写，到处运行

用 Python 或 C 写出来的代码，计算机 CPU 并不能直接看懂。Java 的做法很巧妙：我们写好的 `.java` 源文件，先被编译成一种中间格式——**字节码**（保存在 `.class` 文件里），再由一个专门运行字节码的软件来解释或即时编译执行。这个软件就叫 **JVM（Java Virtual Machine，Java 虚拟机）**。

因为 Windows、macOS、Linux 各自都有对应的 JVM，所以同一份 Java 字节码在这三个系统上都能跑，这就是 Java 常说的“一次编写，到处运行”。JVM 还自动帮我们回收不再使用的内存（垃圾回收 GC），省去了手动释放内存的大量麻烦。

### 1.2 JRE 与 JDK：运行者和开发者的工具箱

- **JRE（Java Runtime Environment，Java 运行时环境）**：只用来“运行”别人已经写好的 Java 程序。它包含 JVM 以及 Java 程序运行必备的核心类库（比如字符串处理、集合、网络通信等基础代码）。
- **JDK（Java Development Kit，Java 软件开发工具包）**：用来“开发”Java 程序。它包含 JRE 的全部内容，再加上编译器 `javac`、打包工具 `jar`、文档生成工具 `javadoc` 和一系列诊断排查工具。

它们的关系可以简单记成：**JDK 包含 JRE，JRE 包含 JVM**。

> 补充一个小知识：从 Java 11 开始，Oracle 和 OpenJDK 官方就不再单独提供独立的 JRE 安装包了（需要时可以用 JDK 自带的 `jlink` 工具裁剪出自包含的运行镜像）。但作为学习者，只需要记住：**学开发，装 JDK 就够了**，装好 JDK 自然就能运行 Java 程序。

### 1.3 选哪个版本、哪个发行版

Java 每隔半年发布一个版本，其中每隔几年会有一个 **LTS（长期支持版）**。企业里用得最多的是 JDK 8、11、17、21 和最新的 JDK 25（LTS）。本课程所有代码都推荐在 **JDK 21 或 JDK 25** 下运行，功能现代且长期稳定。

JDK 也有不同的“发行版”（可以理解为同一套源码的不同厂商打包版）：

| 发行版 | 出品方 | 特点与选择建议 |
| --- | --- | --- |
| Eclipse Temurin | Adoptium 开源社区 | 免费开源、无商用授权顾虑、下载方便，新手和团队开发首选 |
| Oracle JDK | Oracle 官方 | 官网下载直接，但商业用途需注意 Oracle 的许可条款（个人学习免费） |
| OpenJDK（系统包管理器版） | 开源社区 / Linux 发行版 | Linux 下用 `apt`、`yum` 或 `brew` 安装最省事 |

下文以安装 **Temurin 21**（或 25）为例，其他 LTS 版本步骤完全一样。

## 二、安装 JDK 并配置环境变量 {#install-jdk}

什么是“环境变量”？你在命令行敲一个命令（比如 `javac`）时，操作系统不知道去哪个文件夹找这个程序，于是它会去环境变量 **Path** 里登记的一串目录中挨个找。另外还有一个专用变量 **JAVA_HOME**，用来告诉其他软件（比如以后学的 Maven、Tomcat、IDEA）“JDK 装在哪里”。

### 2.1 Windows（10 / 11）

1. 打开 Adoptium 官网（`https://adoptium.net/`），选择 Temurin 21（或 25）、Windows、x64，下载 `.msi` 安装包。若选择 Oracle JDK，去 Oracle 官网 Java Downloads 页面下载 Windows x64 Installer 即可。
2. 双击 `.msi` 安装。建议保持默认安装路径，例如 `C:\Program Files\Eclipse Adoptium\jdk-21.0.x-hotspot\`（记下这个路径，下面要用；**注意不同小版本号文件夹名不一样，去你的电脑里看一眼实际名字**）。安装时如果看到“Set JAVA_HOME variable”或“Add to Path”选项，可以勾选上，安装器会自动配好。
3. 如果安装器没有自动配置，手动配置步骤如下：
   - 按 `Win` 键搜索“编辑系统环境变量”，打开后点击右下角“环境变量”按钮。
   - 在“系统变量”区域点“新建”：变量名填 `JAVA_HOME`，变量值填你的 JDK 安装根目录（例如 `C:\Program Files\Eclipse Adoptium\jdk-21.0.5.11-hotspot`，不要写到 `\bin`！）。
   - 在“系统变量”里找到 `Path` 双击编辑，点“新建”，填入 `%JAVA_HOME%\bin`（`%JAVA_HOME%` 会被系统自动替换成上面的路径）。把它上移到列表靠前的位置，避免被旧版本 Java 抢占。
   - 一路点“确定”保存。
4. **关闭所有已打开的命令行窗口**，重新打开一个新的 PowerShell 或命令提示符（cmd），输入验证命令：

```bash
java -version
javac -version
```

如果输出类似下面这样，说明安装成功（具体小版本号不必完全相同）：

```text
openjdk version "21.0.5" 2024-10-15 LTS
OpenJDK Runtime Environment Temurin-21.0.5+11 (build 21.0.5+11-LTS)
OpenJDK 64-Bit Server VM Temurin-21.0.5+11 (build 21.0.5+11-LTS, mixed mode, sharing)
javac 21.0.5
```

> **Windows 常见坑**：
> - **中文输出乱码**：Windows 老版本 cmd 默认编码是 GBK，如果源码是 UTF-8 保存，编译时加 `-encoding UTF-8` 能确保正确读取中文源码；若运行时屏幕输出仍乱码，先执行 `chcp 65001` 把终端切到 UTF-8 再运行 `java HelloWorld`。
> - 只装了 JRE 或误删了 JDK 的 `bin` 路径：`java -version` 可能能用，但 `javac -version` 提示“不是内部或外部命令”。解决：确认 JDK 已安装，且 Path 配的是 JDK 的 `bin`。
> - Oracle 安装包会在 `C:\Program Files (x86)\Common Files\Oracle\Java\javapath` 放一个 `java.exe` 快捷方式，且排在 Path 最前面。如果你后来改装了别的 JDK，命令行却还是旧版本，就是它在作怪——在 Path 里把 `%JAVA_HOME%\bin` 移到它上面，或删掉这个旧目录项。
> - 改完环境变量后，已打开的终端不会自动刷新，必须重开终端甚至重开 VS Code。

### 2.2 macOS

macOS 推荐用官网 `.pkg` 安装包，或者用 Homebrew（苹果电脑上常用的包管理工具）安装：

```bash
# 方式一：用 Homebrew 安装 Temurin 21（没有 Homebrew 就去 brew.sh 看一行安装命令）
brew install --cask temurin@21

# 方式二：安装了官网 .pkg 后，macOS 自带工具能自动找到 JDK 安装路径
/usr/libexec/java_home
```

然后打开终端（Terminal），执行下面的命令把 `JAVA_HOME` 写进配置文件 `~/.zshrc`（新版 macOS 默认用 zsh）：

```bash
# 先确认 java_home 返回的真实路径，通常类似 /Library/Java/JavaVirtualMachines/temurin-21.jdk/Contents/Home
echo 'export JAVA_HOME=$(/usr/libexec/java_home -v 21)' >> ~/.zshrc
echo 'export PATH="$JAVA_HOME/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc

java -version
javac -version
```

### 2.3 Linux（以 Ubuntu / Debian 为例）

最简单的方式是用系统自带的包管理器安装：

```bash
sudo apt update
sudo apt install -y openjdk-21-jdk

java -version
javac -version
```

如果安装的是 tar.gz 解压版 JDK，解压到了 `/opt/jdk-21`，就在 `~/.bashrc`（或 `~/.zshrc`）末尾加上两行并执行 `source ~/.bashrc`：

```bash
export JAVA_HOME=/opt/jdk-21
export PATH=$JAVA_HOME/bin:$PATH
```

## 三、手写第一个 Java 程序 {#hello-world}

刚开始学习，建议先用最朴素的方式（记事本 + 命令行）编译运行一次。这样能亲眼看到源代码变成 `.class` 字节码再被执行的全过程，以后遇到报错心里不慌。

### 3.1 用记事本或 VS Code 写代码

1. 在你的磁盘上建一个专门放代码的文件夹，比如 `D:\code\java-demo`（路径里尽量不要有中文和空格），进入这个文件夹。
2. 在文件夹空白处右键新建一个文本文档，**文件名连同扩展名一起改成 `HelloWorld.java`**。Windows 默认隐藏扩展名的话，先在资源管理器“查看”里勾选“文件扩展名”。不要留下 `HelloWorld.java.txt`，这是新手最常见的失误。
3. 用记事本或 [VS Code](https://code.visualstudio.com/) 打开它，输入下面代码并保存（VS Code 右下角编码保持 `UTF-8`；记事本另存为时编码选 UTF-8）：

```java
public class HelloWorld {
    public static void main(String[] args) {
        System.out.println("你好，世界！");
        System.out.println("我的第一个 Java 程序跑起来了");
    }
}
```

### 3.2 编译与运行

在刚才的文件夹地址栏输入 `cmd` 回车（或在 VS Code 里直接打开集成终端），依次执行两条命令：

```bash
# 1. 编译：调用 javac 编译器，把 .java 翻译成 .class 字节码文件
javac -encoding UTF-8 HelloWorld.java

# 2. 运行：调用 JVM 加载并执行 HelloWorld 这个类
java HelloWorld
```

预期输出：

```text
你好，世界！
我的第一个 Java 程序跑起来了
```

执行完 `javac` 后，你会发现目录里多了一个 `HelloWorld.class` 文件。**`java` 命令后面写的是类名，千万不要加 `.class` 后缀**，也不要再指向 `.java` 文件。

### 3.3 逐行读懂这段代码

- `public class HelloWorld`：声明一个**类**，名字叫 `HelloWorld`。类是 Java 组织代码的基本单位，目前先把它理解成“装代码的容器”。`public` 表示公开访问。
- `{ ... }`：花括号划定类的范围，里面写这个类包含的内容。
- `public static void main(String[] args)`：**main 方法**，它是整个 Java 程序的入口。JVM 启动时会第一个找到并执行它。下面逐词解释：

| 关键词 | 含义 | 为什么必须这样写 |
| --- | --- | --- |
| `public` | 公开的 | JVM 在程序外部调用入口方法，必须有权限访问 |
| `static` | 静态的 | 表示这个方法属于类本身，不需要先 `new` 一个对象就能直接调用（第 3 课细讲） |
| `void` | 无返回值 | main 方法执行完不需要给调用者返回一个结果值 |
| `main` | 方法名 | JVM 约定的固定入口名字，写错成 `Main` 或 `main1` 都启动不了 |
| `String[] args` | 字符串数组参数 | 用来接收命令行启动时传给程序的额外参数，如 `java HelloWorld Tom` |

- `System.out.println(...)`：`System` 是 Java 自带的系统类，`out` 是标准输出流，`println`（print line 的缩写）表示把括号里的内容打印到屏幕并换一行。字符串要用英文双引号 `"` 包起来，语句末尾必须有英文分号 `;`。

> **为什么 public 类名必须和文件名完全一致？**
> Java 语言规范规定：一个 `.java` 文件里最多只能有一个 `public` 顶层类，且这个类的名字必须与文件名（含大小写）完全相同。这样做是为了让编译器和别人阅读代码时，看到类名就能立刻找到文件。一个文件里可以另外写非 `public` 的辅助类，但文件名依然由 `public` 类决定。另外 Java **严格区分大小写**，`helloworld` 和 `HelloWorld` 是两个不同的名字。

## 三.5、安装 IntelliJ IDEA Community 创建项目 {#idea-community}

学会用记事本和 `javac` 命令行跑通程序之后，就可以请出 Java 开发最流行的“重型武器”——**IDE（集成开发环境）**。JetBrains 家的 **IntelliJ IDEA** 是业界标杆，它的 **Community Edition（社区版）完全免费开源**，学习 Java 语言和一般后端开发绰绰有余（Ultimate 旗舰版收费，主要多了企业级 Web 框架和数据库的高级可视化支持，新手暂时不需要买）。

### 安装步骤

1. 打开 JetBrains 官网 IDEA 下载页（`https://www.jetbrains.com/idea/download/`），注意往下找到 **IntelliJ IDEA Community Edition** 区块，点击下载对应系统（Windows `.exe`、macOS `.dmg` 区分 Intel/Apple Silicon、Linux `.tar.gz`）的安装包。
2. Windows 运行安装程序时，建议勾选 **Add "bin" folder to the PATH**（把命令行启动器加入 Path）和 **Create Associations for `.java`**（双击 `.java` 文件能用 IDEA 打开）；macOS 直接把图标拖进 Applications 文件夹。
3. 第一次启动会问是否导入配置，选“不导入/默认”，主题喜欢深色选 Darcula，喜欢浅色选 Light。

### 创建第一个项目并运行

1. 欢迎界面点击 **New Project（新建项目）**。如果 IDEA 提示找不到 JDK（No SDK）：点击右侧 **JDK 下拉框 → Add JDK...**，选中你前面安装好的 JDK 21/25 根目录（Windows 如 `C:\Program Files\Eclipse Adoptium\jdk-21...`）；如果列表里已经有你安装的 JDK 21，直接选中它即可。
2. 项目名填 `my-first-project`，Language 选 Java，Build system 选 **IntelliJ**（新手先不用 Maven/Gradle，最干净），其余默认，点 **Create**。
3. 在左侧项目文件树中右键 `src` 文件夹 → **New → Java Class**，类名输入 `HelloWorld`，回车。
4. IDEA 会自动生成 `public class HelloWorld {}`，在类内部输入 `main` 然后按 `Tab` 键（代码模板快捷键），IDEA 会自动补全 `public static void main(String[] args)`。接着在方法里写 `System.out.println("IDEA 运行成功");`（输入 `sout` 按 Tab 也能快速展开成打印语句）。
5. 点击类名左边行号旁出现的**绿色小三角 ▶**，选 **Run 'HelloWorld.main()'**，底部 Run 窗口就会显示编译和输出结果。

> **为什么装了 IDEA 还要学命令行 `javac`？** IDEA 本质上也是调用你电脑里那个 JDK 的编译器在后台干活，只是在编译报错、类路径配置、多文件关联上替你省心、把错误标红提示。遇到“为什么命令行能跑 IDEA 报错”（比如 IDEA 项目 SDK 选错了 JDK 版本）或反过来时，懂原理的你完全不会慌。

## 四、变量与 8 种基本数据类型 {#variables-types}

### 4.1 变量是什么

写程序就是处理数据。比如我们要算两个学生的平均分，得先把分数存起来。**变量（Variable）就是内存里一块有名字的存储空间**，你可以把它想象成一个贴了标签的盒子：盒子里放什么种类的物品，由“数据类型”规定；贴的标签就是“变量名”。

定义变量的标准写法是：`类型 变量名 = 初始值;`。也可以先声明再赋值。Java 是**强类型静态语言**：盒子装什么类型在写代码时就必须定好，整型盒子不能随便塞进小数（除非显式转换）。

> **局部变量必须先初始化才能用**：定义在方法里的变量（局部变量），如果只写 `int age;` 就去打印 `age`，编译器会直接报错“可能尚未初始化变量 age”。养成声明时顺手赋值的习惯最稳妥。

### 4.2 八种基本数据类型总表

Java 有且只有 **8 种基本数据类型（Primitive Types）**，其余所有类型（比如 `String`、数组、你自己写的类）都是**引用类型**。

| 类型 | 类别 | 占用内存 | 取值范围 | 默认值（仅限成员变量） |
| --- | --- | --- | --- | --- |
| `byte` | 整数 | 1 字节（8 位） | -128 ~ 127 | 0 |
| `short` | 整数 | 2 字节（16 位） | -32,768 ~ 32,767 | 0 |
| `int` | 整数 | 4 字节（32 位） | 约 -21.47 亿 ~ 21.47 亿（±2³¹） | 0 |
| `long` | 整数 | 8 字节（64 位） | 约 ±9.22 × 10¹⁸ | 0L |
| `float` | 浮点数（小数） | 4 字节 | 约 ±3.4 × 10³⁸，精度约 6~7 位有效数字 | 0.0f |
| `double` | 浮点数 | 8 字节 | 范围极大，精度约 15~16 位有效数字 | 0.0d |
| `char` | 字符 | 2 字节（16 位） | 单个 Unicode 字符，如 `'A'`、`'中'`，无符号范围 0~65535 | `\u0000`（空字符） |
| `boolean` | 布尔 | 逻辑值 | 只有 `true` 和 `false` 两个值 | `false` |

日常开发中，整数默认用 `int`（不够大才用 `long`），小数默认用 `double`，布尔判断用 `boolean`。`byte` 和 `short` 主要在处理文件字节流或底层网络协议时用到。

### 4.3 字面量、后缀与转义字符

直接写在代码里的固定值叫**字面量**。写不同基本类型的字面量有几个小规矩：

- **long 后缀 `L`**：整数数字默认是 `int` 类型。如果要写一个超过 `int` 上限的大整数（比如 30 亿 `3000000000`），或者明确要 long 类型，必须在末尾加 `L`（建议用大写 `L`，小写 `l` 长得像数字 `1`）。
- **float 后缀 `F`**：小数字面量默认是 `double` 类型。要赋给 `float`，末尾必须加 `F` 或 `f`，例如 `float pi = 3.14f;`。
- **数字下划线分隔**：`long salary = 10_000_000L;` 和写 `10000000` 完全等价，只是方便人眼数位，编译器会自动忽略下划线。
- **进制前缀**：`0b` 表示二进制（`0b1010` 等于 10），`0x` 表示十六进制（`0xFF` 等于 255）。
- **char 用单引号，String 用双引号**：`'A'` 是字符，占 2 字节且参与数字运算时按 Unicode 编码值算（`'A'` 对应 65）；`"A"` 是字符串。特殊字符需要用反斜杠转义：`'\n'` 换行、`'\t'` 制表符（Tab）、`'\''` 单引号、`'\\'` 反斜杠。

下面是一个完整可运行的示例（文件名 `BasicTypesDemo.java`）：

```java
public class BasicTypesDemo {
    public static void main(String[] args) {
        byte age = 18;
        short year = 2026;
        int population = 140_000_000;
        long distanceLightYear = 9_460_730_472_580_800L; // 超过 int 上限，必须加 L
        float height = 1.75f;   // 不加 f 会把 double 当 float，编译报错
        double price = 199.99;
        char grade = 'A';
        char chineseChar = '中';
        boolean isPassed = true;

        // 查看字符对应的 Unicode 整数值
        System.out.println("grade 的编码值: " + (int) grade);
        System.out.println("chineseChar 的编码值: " + (int) chineseChar);
        System.out.println("年龄: " + age + ", 年份: " + year);
        System.out.println("身高: " + height + "m, 价格: " + price);
        System.out.println("是否通过: " + isPassed);
        System.out.println("光年距离: " + distanceLightYear);
    }
}
```

预期输出：

```text
grade 的编码值: 65
chineseChar 的编码值: 20013
年龄: 18, 年份: 2026
身高: 1.75m, 价格: 199.99
是否通过: true
光年距离: 9460730472580800
```

### 4.4 类型转换与溢出、精度坑

当不同大小的数值类型放在一起运算时，会发生**类型转换**：

1. **自动类型提升（ widening，小 → 大 ）**：范围小的类型可以直接赋给范围大的类型，编译器自动完成，比如 `int a = 10; long b = a;`。注意两点：
   - 只要表达式里出现 `long`、`float`、`double`，其他整数都会被提升后再算。
   - **`byte`、`short`、`char` 只要参与算术运算（包括 `+`），就会先自动提升为 `int` 再计算！** 所以 `byte a = 1; byte b = 2; byte c = a + b;` 会编译报错，必须写成 `byte c = (byte) (a + b);`。不过 `byte c = 1 + 2;` 可以，因为 `1` 和 `2` 是编译期就能确定的常量，且结果在 byte 范围内。
2. **强制类型转换（ narrowing，大 → 小 ）**：需要用小括号写上目标类型，如 `double pi = 3.14159; int i = (int) pi;`。这会直接丢掉小数部分得到 `3`（**不是四舍五入**）。

整数超出范围不会自动报错，而是**静默溢出（回绕）**——像钟表指针转满一圈回到起点一样，变成最小负数。我们用一个可运行程序看看：

```java
public class TypeConvertDemo {
    public static void main(String[] args) {
        int maxInt = Integer.MAX_VALUE; // int 最大值：2147483647
        System.out.println("int 最大值: " + maxInt);
        System.out.println("int 最大值 + 1 的结果: " + (maxInt + 1)); // 溢出变成最小负数！
        System.out.println("int 最大值加 1L（long）: " + (maxInt + 1L)); // 用 long 就不会溢出

        int num = 300;
        byte small = (byte) num; // 300 超出 byte 的 -128~127，截断二进制位
        System.out.println("300 强转为 byte 后变成: " + small);

        double score = 89.99;
        System.out.println("直接强转分数: " + (int) score);
        System.out.println("四舍五入分数: " + Math.round(score));

        // 浮点数经典精度坑：二进制无法精确表示十进制 0.1
        System.out.println("0.1 + 0.2 = " + (0.1 + 0.2));
        System.out.println("0.1 + 0.2 == 0.3 成立吗？" + (0.1 + 0.2 == 0.3));
    }
}
```

预期输出：

```text
int 最大值: 2147483647
int 最大值 + 1 的结果: -2147483648
int 最大值加 1L（long）: 2147483648
300 强转为 byte 后变成: 44
直接强转分数: 89
四舍五入分数: 90
0.1 + 0.2 = 0.30000000000000004
0.1 + 0.2 == 0.3 成立吗？false
```

以后遇到金额计算，**不要用 `float` 或 `double`**，Java 提供了专门的 `java.math.BigDecimal` 类来处理精确小数；超大整数可以用 `BigInteger`。

## 五、final 常量与命名规范 {#final-naming}

### 5.1 用 final 声明常量

有些值在程序里不应该被改动，比如圆周率、一天的小时数、税率上限。在变量前加上 `final` 关键字，就表示**这个变量只能被赋值一次**，之后再给它赋新值会编译报错。

- `final` 修饰**基本类型**变量：变量的值不可修改。
- `final` 修饰**引用类型**变量（比如 String 或数组）：**变量里存的引用地址不可修改**，即不能让这个变量再去指向另一个新对象；但如果对象内部的内容本身允许改（比如修改数组某个元素、调用 StringBuilder 的 append），依然是可以改的。这一点第 3 课讲对象时体会更深。

### 5.2 标识符规则与命名习惯

给类、变量、方法起名字（统称“标识符”）有硬性规则：

- 只能由**英文字母、数字、下划线 `_`、美元符号 `$`** 组成，**不能以数字开头**（`2ndPlace` 非法，`place2` 合法）。
- **不能是 Java 关键字**（如 `public`、`class`、`int`、`if`、`for`、`static`、`new`、`return`、`true`、`false` 等，`true`/`false` 是保留字面量也不能当变量名）。虽然中文也能当变量名，但实际开发中请一律使用英文单词。

行业里通行的命名习惯（写出来别人一看就觉得专业）：

| 命名对象 | 风格 | 正确示例 |
| --- | --- | --- |
| 类名 | 大驼峰（每个单词首字母大写） | `Student`、`OrderService`、`HelloWorld` |
| 变量名、方法名 | 小驼峰（首个单词全小写，后面单词首字母大写） | `userAge`、`totalPrice`、`calculateSum()` |
| 常量（`static final` 修饰） | 全大写，单词间用下划线连接 | `MAX_COUNT`、`PI_VALUE`、`DEFAULT_TIMEOUT` |
| 包名（package） | 全部小写，用点分隔 | `com.example.demo` |

起名字要**见名知意**：写 `int remainingBalance` 比写 `int a` 或 `int money2` 好得多，自己三天后再看也能秒懂。

## 六、运算符与常见计算坑 {#operators}

### 6.1 算术与自增自减运算符

- 加减乘除：`+`、`-`、`*`、`/`。注意**整数除法会直接截掉小数部分**：`5 / 2` 的结果是 `2` 而不是 `2.5`！想得到小数，先把其中一个操作数转成浮点：`(double) 5 / 2`（结果是 `2.5`）。
- 取余（求模）`%`：得到除法剩下的余数。例如 `7 % 3` 是 `1`，`8 % 2` 是 `0`（常用来判断奇偶数）。Java 里取余结果的符号跟随**被除数**，所以 `-7 % 3` 是 `-1`。
- 自增 `++`、自减 `--`：让变量加 1 或减 1。放在变量前面（`++i`）叫前置自增，表示**先加 1，再拿新值去用**；放在后面（`i++`）叫后置自增，表示**先拿原值去用，用完再加 1**。

看一个完整示例（文件名 `OperatorDemo.java`）：

```java
public class OperatorDemo {
    public static void main(String[] args) {
        int a = 10;
        int b = 3;
        System.out.println("a / b = " + (a / b));            // 整数除法截断小数
        System.out.println("(double) a / b = " + ((double) a / b)); // 先转 double 再除
        System.out.println("a % b = " + (a % b));
        System.out.println("-10 % 3 = " + (-10 % 3));        // 符号跟着被除数走

        int i = 5;
        int x = i++; // 先把 i 的旧值 5 赋给 x，然后 i 才变成 6
        System.out.println("i++ 后: x = " + x + ", i = " + i);

        int j = 5;
        int y = ++j; // j 先加 1 变成 6，再把 6 赋给 y
        System.out.println("++j 后: y = " + y + ", j = " + j);

        // 复合赋值运算符 += 自带一次隐藏的强制类型转换
        byte num = 10;
        num += 5; // 等价于 num = (byte) (num + 5)，合法
        System.out.println("num += 5 后: " + num);
    }
}
```

预期输出：

```text
a / b = 3
(double) a / b = 3.3333333333333335
a % b = 1
-10 % 3 = -1
i++ 后: x = 5, i = 6
++j 后: y = 6, j = 6
num += 5 后: 15
```

> 小建议：日常写业务代码时，尽量不要把 `i++` 塞进复杂的表达式里（例如 `arr[i++] = i`），单独写一行 `i++;` 既清晰又不容易出 bug。

### 6.2 比较、逻辑与三元运算符

- **比较运算符**：`==`（等于）、`!=`（不等于）、`>`、`<`、`>=`、`<=`。结果都是 `boolean`（`true` 或 `false`）。
- **逻辑运算符**：`&&`（与，两边都为真才为真）、`||`（或，任一边为真就为真）、`!`（非，取反）。它们有**短路特性**：如果前半部分已经能决定结果，后半部分**根本不会再计算**！
  - `A && B`：只要 `A` 是 `false`，直接得 `false`，`B` 不执行。
  - `A || B`：只要 `A` 是 `true`，直接得 `true`，`B` 不执行。
- **三元运算符（条件运算符）**：`条件 ? 真时取的值 : 假时取的值`，是一行写 if-else 的简写，例如 `int bigger = a > b ? a : b;`。

利用短路特性，我们可以优雅地防止“除以零”崩溃：

```java
public class ShortCircuitDemo {
    public static void main(String[] args) {
        int x = 0;
        // 先判断 x != 0，因为是 false，后面的 10 / x 根本不会执行，不会报除零异常！
        boolean safe = (x != 0 && 10 / x > 1);
        System.out.println("safe = " + safe);

        int score = 85;
        String level = score >= 60 ? "及格" : "不及格";
        System.out.println("成绩等级: " + level);

        boolean adult = true;
        boolean hasTicket = false;
        // !hasTicket 是 true，|| 左边为 true 右边就不算了
        boolean canEnter = adult && (hasTicket || !hasTicket);
        System.out.println("canEnter = " + canEnter);
    }
}
```

预期输出：

```text
safe = false
成绩等级: 及格
canEnter = true
```

如果把条件写反成 `10 / x > 1 && x != 0`，程序运行到 `10 / 0` 时就会立刻抛出 `ArithmeticException: / by zero` 而崩溃。这就是“把最有可能拦截非法值的条件放在 `&&` 最左边”的原因。

### 6.3 初步分清 == 和 equals

这是 Java 新手最容易栽跟头的地方之一，先记住最核心的结论，第 2 课还会结合字符串常量池深入讲解：

- 比较**基本数据类型**（`int`、`double`、`char` 等）时：只能用 `==`，比较的就是数值是否相等。
- 比较**引用类型**（如 `String` 字符串）时：`==` 比较的是**两个变量是不是指向内存里同一个对象（地址是否相同）**；而 `.equals(...)` 方法比较的是**字符串内容是否一样**。

```java
public class EqualsDemo {
    public static void main(String[] args) {
        String s1 = new String("hello"); // 用 new 强制在堆里新建一个独立对象
        String s2 = new String("hello"); // 又新建一个独立对象，地址不同
        String s3 = "hello";             // 直接写双引号字面量，会放进字符串常量池复用
        String s4 = "hello";             // 和 s3 复用常量池里同一个对象

        System.out.println("s1 == s2: " + (s1 == s2));       // false，地址不同
        System.out.println("s1.equals(s2): " + s1.equals(s2)); // true，内容相同
        System.out.println("s3 == s4: " + (s3 == s4));       // true，碰巧是池里同一个对象
        System.out.println("s1 == s3: " + (s1 == s3));       // false，池内外地址不同

        // 更安全的写法：把确定非 null 的字面量放前面，避免 s1 为 null 时报空指针
        System.out.println("字面量在前更安全: " + "hello".equals(s1));
    }
}
```

预期输出：

```text
s1 == s2: false
s1.equals(s2): true
s3 == s4: true
s1 == s3: false
字面量在前更安全: true
```

> **一句话铁律**：比较字符串内容永远用 `equals`，绝不用 `==`！因为 `s3 == s4` 这次返回 `true` 只是常量池的“巧合”，一旦字符串来自用户输入或拼接，结果就会变成 `false`。

## 七、包 package 与导入 import {#package-import}

### 7.1 为什么需要包

当你的项目里写了成千上万个类，别人写的第三方库也有成千上万个类时，难免重名。比如你也写了一个 `Date` 类，Java 官方也有 `Date` 类，怎么办？Java 用**包（package）**给类划分“命名空间”，同时把代码按功能分文件夹管理。

包名约定全部小写，公司或开源项目常用反转域名作为前缀（例如 `com.example`），后面再接模块名，如 `com.example.hello`。

两条关键规则：
1. `package` 语句必须写在 Java 源文件**第一行**（注释除外），格式为 `package 包名;`。
2. **包名必须和磁盘上的目录结构严格对应**。包声明为 `package com.example;` 的类，文件就必须放在 `com/example/` 子目录下。

### 7.2 带包代码的编译与运行

我们在代码目录下手动建出文件夹，比如下面结构（放在新建的 `package-demo` 文件夹里）：

```text
package-demo/
  src/
    com/
      example/
        HelloPackage.java
```

文件 `src/com/example/HelloPackage.java` 内容如下：

```java
package com.example;

import java.time.LocalDate; // 导入 java.time 包下的 LocalDate 类

public class HelloPackage {
    public static void main(String[] args) {
        LocalDate today = LocalDate.now();
        System.out.println("包名是 com.example，今天是 " + today);
    }
}
```

在 `package-demo` 目录下打开终端，执行带包编译和运行命令（注意 `-d out` 会自动在 `out` 目录下按包名生成 `com/example/` 目录并放入 `.class`，省去手动建输出目录的麻烦）：

```bash
# -d out 指定编译产物输出到 out 目录
javac -encoding UTF-8 -d out src/com/example/HelloPackage.java

# -cp out 告诉 JVM 去 out 目录下找类，后面写类的全限定名（包名 + 类名）
java -cp out com.example.HelloPackage
```

预期输出（日期随当天变化）：

```text
包名是 com.example，今天是 2026-12-30
```

### 7.3 import 的用法与默认导入

`import` 写在 `package` 下面、`public class` 上面，作用是把其他包里的类“引入”进来，让你在代码里只写短类名（如 `LocalDate`），而不用每次写一长串 `java.time.LocalDate`。

- `import java.time.LocalDate;`：只导入这一个类（推荐，清晰明确）。
- `import java.util.*;`：星号表示导入 `java.util` 包下的所有类，**但不包括它的子包**（比如不会导入 `java.util.concurrent` 下的类）。
- **`java.lang` 包是自动导入的**：`String`、`System`、`Math`、`Integer`、`Object` 都在 `java.lang` 下，所以不写 `import` 也能直接用。而 `Scanner`（在 `java.util` 下）就必须写 `import java.util.Scanner;`。
- 如果同时 `import` 了两个同名类（比如 `java.util.Date` 和 `java.sql.Date`），其中一个在代码里必须写完整的全限定名 `java.sql.Date` 来区分。

## 八、本课小结与进阶衔接 {#summary}

恭喜你已经迈出了最扎实的一步！回顾这一课的核心：

- **工具链**：JDK 包含 JRE，JRE 包含 JVM；开发装 JDK，配好 `JAVA_HOME` 和 `Path` 后用 `javac` 编译、`java` 运行（不带 `.class` 后缀）。
- **数据类型**：8 种基本类型要烂熟于心；`long` 加 `L`、`float` 加 `F`；小数计算警惕精度丢失，大整数警惕溢出；`byte`/`short` 运算会自动提升为 `int`。
- **运算符**：整数除法截断小数，取余符号看被除数；`&&`/`||` 有短路保护；`i++` 先用后加，`++i` 先加后用。
- **字符串比较**：永远用 `.equals()` 比内容，`==` 比的是地址。
- **包机制**：包名对应目录，`package` 第一行，`java.lang` 自动导入。

当你把本课练习做完后，请继续阅读 [第 2 课：流程控制、字符串、数组与方法](/java/start-control-oop)。后续学完三课，想要理解 Java 底层类型与面向对象设计细节时，可以接着看 [Java 核心笔记](/java/core) 和 [JVM 内存结构](/java/jvm-concurrency#jvm)。

## 九、动手练习 {#practice}

请先自己在电脑上写代码运行验证，卡壳时再点开折叠的思路提示。

1. **练习 1：个人名片打印器** —— 定义变量保存你的姓名（`String`）、年龄（`int`）、身高（`double`，单位米）和是否已毕业（`boolean`），打印出一句完整的中文自我介绍。
2. **练习 2：摄氏转华氏温度** —— 摄氏温度 `C` 转华氏温度公式是 `F = C × 9 / 5 + 32`。当 `C = 37` 时，分别打印用整数除法算出的错误结果和用浮点计算的正确结果（`98.6`），对比差异并思考原因。
3. **练习 3：时间换算器** —— 给定总秒数 `int seconds = 3665;`，利用除法和取余运算符算出它等于几小时、几分钟、几秒，按 `1 小时 1 分 5 秒` 格式输出。
4. **练习 4：找出字符串相等的正确姿势** —— 模拟用户输入：`String input = new String("Java");`，分别用 `==` 和 `equals` 判断它是否等于 `"Java"`，观察输出差异，并解释为什么一个在项目中会导致 Bug 而另一个不会。

<details>
<summary>参考思路（点击展开）</summary>

1. 姓名用双引号字符串，身高写成如 `1.68` 的 double 字面量；用 `+` 把文字和变量拼成一句话，中间注意留空格或用中文标点分隔。
2. 整数除法写法：`C * 9 / 5 + 32`（`37 * 9` 得 `333`，除以整数 `5` 得 `66`，加 `32` 得 `98`，小数被截断）；浮点写法把 `9` 改成 `9.0` 或先把 `C` 强转为 `double`。
3. 小时 = `seconds / 3600`；去掉小时后剩下的秒数是 `seconds % 3600`，用它除以 `60` 得到分钟；最后的秒数是 `seconds % 60`。
4. `input == "Java"` 为 `false`（`new String` 在堆上新开了地址），`input.equals("Java")` 为 `true`；如果写登录或条件判断时用 `==`，用户输入正确的值也会进不了 `if`。

</details>
