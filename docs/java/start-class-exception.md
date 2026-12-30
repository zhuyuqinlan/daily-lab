---
title: 第 3 课：面向对象、集合入门与异常
description: 零基础 Java 第三课：类、封装、static、继承多态、抽象类接口与 record、List/Set/Map 集合与泛型入门、异常处理体系与最佳实践，附学生成绩管理系统完整项目。
updated: '2026-12-30'
---

# 第 3 课：面向对象、集合入门与异常

前两课 [第 1 课：环境搭建与第一个 Java 程序](/java/start-env-syntax) 和 [第 2 课：流程控制、字符串、数组与方法](/java/start-control-oop) 教会了我们“写代码指令”：变量、循环、数组、方法和字符串。但如果要开发一个真正的软件——比如学生成绩系统，里面既有学生档案（姓名、学号、各科分数），又要存成百上千条记录，还要应对“输入的学号不存在”“分数输成了负数”等意外情况——只靠散落的变量和方法就会乱成一团。

这一课解决三件事：**用类和对象把数据与行为组织在一起（面向对象）**，**用现成的 List、Set、Map 集合优雅地存取数据**，以及**用异常机制让程序遇到错误时不崩溃**。最后我们会写一个 100 多行的完整控制台项目把前三课串起来。

## 一、类与对象：万物皆对象的起点 {#class-object}

### 1.1 类、字段、方法与构造器

**类（Class）是设计图或模板，对象（Object / 实例）是按这张图纸造出来的具体东西。** 比如“学生”是一个概念（类），而“学号为 1001 的张三”是一个具体的对象（实例）；同样一张“学生”图纸可以造出无数彼此独立的学生对象。

- **字段（Field，也叫成员变量、属性）**：写在类的大括号里、方法之外的变量，用来描述对象拥有什么数据（如 `name`、`score`）。每个对象各自保存一份自己的字段值。字段有**默认值**（数字为 0、布尔为 `false`、引用为 `null`），这点和方法里的局部变量不同。
- **方法（Method）**：描述对象**能做什么**（如 `study()`、`isPassed()`）。在普通方法内部，可以直接使用本对象的字段。
- **构造器（Constructor，构造函数）**：名字必须与类名**完全一样**，并且**没有返回值类型（连 `void` 都不写）**。每次 `new 类名(...)` 创建对象时，构造器都会被自动调用，用来给新对象的字段设置初始值。
  - 如果你一个构造器都不写，Java 编译器会偷偷帮你补一个无参数的**默认构造器**。
  - 但一旦你自己写了任何构造器（比如带参数的），编译器就**不再补默认构造器**了——这时再写 `new Student()` 不带参数就会编译报错。

下面用 `this` 把这一切串起来：

### 1.2 this 关键字是什么

**`this` 代表“当前正在操作的这个对象自己”**。最常见三个用途：

1. `this.字段名`：明确区分“类的成员变量”和“同名的方法参数或局部变量”。当构造器参数名也叫 `name` 时，参数 `name` 会把字段 `name` 的名字挡住（这叫“变量遮蔽”），必须用 `this.name = name;` 才能表示“把参数的值赋给当前对象的字段”。
2. `this(参数)`：在一个构造器里调用本类的另一个构造器（**必须写在第一行**），避免重复的初始化代码写好几遍。
3. 在方法里把当前对象传给别人，或者从方法里 `return this;` 实现链式调用。

文件名 `StudentDemo.java`：

```java
public class StudentDemo {
    // 定义学生类，作为文件里的非 public 顶层类（一个 .java 只能有一个 public 顶层类）
    public static void main(String[] args) {
        // new 会在堆内存中创建对象并调用对应构造器，stu1 变量保存对象的引用地址
        Student stu1 = new Student("1001", "张三", 88);
        Student stu2 = new Student("1002", "李四"); // 调用双参构造器，分数默认初始化为 0
        stu1.introduce();
        stu2.introduce();
        stu1.setScore(95); // 通过方法改分数
        stu2.setScore(-10); // 非法分数会被方法拦截，保持原值不变
        stu1.introduce();
        stu2.introduce();
        System.out.println("张三及格了吗：" + stu1.isPassed());
    }
}
class Student {
    // 字段（成员变量）
    String id;
    String name;
    private int score; // private：只能在本类内部直接访问，外面通过方法操作
    // 三参数构造器
    public Student(String id, String name, int score) {
        this.id = id;     // this.id 是字段，右边 id 是参数
        this.name = name;
        this.setScore(score); // 复用 setScore 里的合法性检查逻辑
    }
    // 两参数构造器：通过 this(...) 调用本类的三参数构造器，避免重复代码
    public Student(String id, String name) this(id, name, 0); // 必须放在构造器第一行 }
    // 对外提供的公开方法（行为）
    public void setScore(int newScore) {
        if (newScore < 0 || newScore > 100) {
            System.out.println("分数必须在 0~100 之间，拒绝设置为 " + newScore);
            return;
        }
        this.score = newScore;
    }
    public int getScore() return this.score; }
    public boolean isPassed() return this.score >= 60; // 在对象内部直接用自己的 score 字段 }
    public void introduce() System.out.printf("学号：%s，姓名：%s，成绩：%d%n", this.id, this.name, this.score); }
}
```

预期输出：

```text
学号：1001，姓名：张三，成绩：88
学号：1002，姓名：李四，成绩：0
学号：1001，姓名：张三，成绩：95
分数必须在 0~100 之间，拒绝设置为 -10
学号：1002，姓名：李四，成绩：0
张三及格了吗：true
```

> 上面代码里两个顶层类同放一个文件，编译运行方式：先 `javac -encoding UTF-8 StudentDemo.java`，再 `java StudentDemo`。执行 `javac` 后目录里会同时生成 `StudentDemo.class` 和 `Student.class` 两个文件。日常练习时，也可以把 `Student` 定义成 `main` 类里的 `public static class Student` 内部类，效果一样。

## 二、封装与访问修饰符 {#encapsulation}

**封装（Encapsulation）**的核心思想是：**把对象的内部数据藏好，不让外部随便乱改，只暴露安全、受控的方法接口给别人用。** 比如上面的 `score`，如果允许任何人写 `stu.score = -999;`，那分数校验规则就形同虚设。把它设为 `private`，只提供 `setScore`（内部做合法性检查）和 `getScore`（只读获取），规则就被牢牢保护住了。这在专业上叫“高内聚、低耦合”的基础实践：字段私有化（`private`）+ 按需开放 getter/setter。

Java 有 4 种访问权限修饰符，控制类、字段或方法的可见范围：

| 修饰符 | 同一个类内 | 同一个包内 | 不同包的子类中 | 不同包的任何地方 |
| --- | --- | --- | --- | --- |
| `private` | 可访问 | 不可 | 不可 | 不可 |
| 默认（不写修饰符） | 可访问 | 可访问 | 不可 | 不可 |
| `protected` | 可访问 | 可访问 | 可访问 | 不可 |
| `public` | 可访问 | 可访问 | 可访问 | 可访问 |

日常开发经验：字段一律先用 `private`；普通业务方法用 `public`；只在类内部给本类其他方法打下手、不希望外部直接调的辅助方法设为 `private`（比如校验身份证格式的私有方法）。

## 三、static：属于类而不是属于某个对象 {#static}

### 3.1 静态变量与静态方法

前面讲的字段和方法都是属于**对象实例**的——每个 `new` 出来的学生各自有自己的 `score`。加上 `static` 关键字后，成员就**属于这个类本身**，所有实例共享同一份：

- **静态变量（类变量）**：内存里**只有一份**，存在方法区（元空间）对应的类信息区域里，被所有该类的对象共享。比如统计“当前一共创建了多少个 Student 对象”，计数器就该是 `static int count`，而不是每个对象各存一份自己的计数。
- **静态方法**：通过 `类名.方法名()` 直接调用（比如 `Math.max(3, 5)`、`Integer.parseInt("12")`），不需要先 `new` 对象。它的约束很重要：**静态方法里不能直接使用非静态字段和非静态方法，也不能用 `this`**！因为静态方法执行时，根本还没有任何一个具体对象，它不知道 `this.score` 指的是哪个学生的分数。反过来，**普通非静态方法可以自由访问静态变量和静态方法**。
- 调用静态方法请写 `类名.静态方法()`，虽然 Java 也允许用实例变量写 `stu1.静态方法()`，编译器只会自动忽略前面的 `stu1` 换成类名——看到这种写法极易让人误以为它和对象状态有关，不推荐。

### 3.2 静态代码块与内存语义

**静态代码块**：写法是 `static { ... }`，写在类的大括号里、方法外面。它在**类第一次被加载到 JVM 内存时执行，且整个程序运行期间只执行一次**（早于任何构造器，也早于 `main` 里对类对象的创建）。常用来在类加载时初始化一些复杂的固定数据，比如预先加载一组固定的字典映射表。

**内存语义小结**：普通对象的字段存在**堆（Heap）**里的对象实例内部，`new` 一次就多一份；`static` 成员跟着类走，JVM 只加载这个类一次，它就**全局独一份**，直到程序结束或类被卸载。

文件名 `StaticDemo.java`：

```java
public class StaticDemo {
    public static void main(String[] args) {
        System.out.println("main 开始执行，当前已创建数量：" + Counter.createdCount);
        Counter c1 = new Counter();
        Counter c2 = new Counter();
        Counter c3 = new Counter();
        System.out.println("通过类名访问 createdCount = " + Counter.createdCount);
        System.out.println("c1 和 c2 共享同一个静态计数器：" + (c1.createdCount == c2.createdCount));
        c1.instanceShow();
        // c1 若设为 null 后仍可读静态变量（编译器自动转成 Counter.createdCount），但不建议这么写
        c1 = null;
        System.out.println("c1 为 null 也不影响静态变量（不推荐此写法）：" + Counter.createdCount);
        System.out.println("正确姿势：Counter.getCreatedCount() = " + Counter.getCreatedCount());
    }
}
class Counter {
    static int createdCount = 0; // 静态变量：所有实例共享一份
    String label = "普通实例";   // 实例变量：每个对象各有一份
    static {
        // 类被加载时最先执行一次（在 main 第一行之前就运行了）
        createdCount = 0;
        System.out.println("【静态代码块执行】Counter 类正在被 JVM 加载");
    }
    public Counter() {
        createdCount++; // 每构造一个对象，共享计数器加 1
        this.label = "第 " + createdCount + " 个实例";
    }
    public static int getCreatedCount() {
        // 静态方法里不能直接访问非静态字段 label，因为不知道指的是哪个对象的 label
        return createdCount;
    }
    public void instanceShow() {
        // 普通实例方法既能访问自己的实例字段，也能访问静态变量和静态方法
        System.out.println(this.label + "，静态方法读到的计数是 " + getCreatedCount());
    }
}
```

预期输出：

```text
【静态代码块执行】Counter 类正在被 JVM 加载
main 开始执行，当前已创建数量：0
c1 和 c2 共享同一个静态计数器：true
第 1 个实例，静态方法读到的计数是 3
c1 为 null 也不影响静态变量（不推荐此写法）：3
正确姿势：Counter.getCreatedCount() = 3
```

## 四、继承 extends、super 与方法重写 {#inheritance}

### 4.1 继承：复用与扩展父子关系

**继承（Inheritance）**用 `class 子类 extends 父类` 表示“子类 IS-A 父类”（比如“猫是一种动物”）。子类会自动获得父类中非私有（以及本包内默认权限）的字段和方法，不需要把代码再抄一遍，只需要写自己特有的属性和行为。

- 子类构造器在执行时，会**先调用父类的构造器**把“父类那部分”初始化好。如果父类有无参构造器，子类构造器不写 `super(...)` 时编译器会自动插入 `super()`；如果父类只有带参构造器，子类就必须显式在构造器第一行写 `super(参数)`。
- **`super`** 关键字代表“父类部分”：常用 `super.方法名()` 调用被重写前的父类实现，或用 `super(参数)` 调用父类构造器。
- **方法重写（Override）**：子类觉得父类某个方法的实现不适合自己，就用**相同的方法名、参数列表和兼容的返回值类型**重新实现一遍。规范做法是在方法上加上 `@Override` 注解，让编译器帮你检查——如果你拼错了方法名或参数写错了，加上 `@Override` 编译器会立刻报错提醒你这不是重写而是新方法。
- **重载（Overload） vs 重写（Override）核心区别**：
  - 重载：**同一个类内**，方法名相同、**参数列表不同**，与返回值无关，编译期就确定调哪个。
  - 重写：**父子类之间**，方法签名（名字 + 参数列表）相同，运行时根据实际对象决定调哪个；子类方法访问权限**不能比父类更严格**（父类 `public` 的方法，子类不能改回 `private`），也不能抛出比父类范围更宽的受检异常。

文件名 `InheritanceDemo.java`：

```java
public class InheritanceDemo {
    public static void main(String[] args) {
        Dog dog = new Dog("旺财", 3);
        dog.eat();      // 子类重写过：先调用父类 super.eat()，再补充自己的话
        dog.introduce();// 子类特有方法，访问继承来的 name 和自己的 breed
        Animal animal = new Dog("来福", 2); // 向上转型（下面细讲）
        animal.eat(); // 实际对象是 Dog，执行的是 Dog 重写后的 eat()
    }
}
class Animal {
    protected String name;
    private int age; // private 字段子类不能直接写 this.age，要调父类提供的方法
    public Animal(String name, int age) {
        this.name = name;
        this.age = age;
        System.out.println("父类构造器执行：创建了一只动物，年龄 " + age);
    }
    public int getAge() return this.age; }
    public void eat() System.out.println(this.name + " 正在吃东西"); }
}
class Dog extends Animal {
    private String breed;
    public Dog(String name, int age) {
        super(name, age); // 显式调用父类构造器初始化 name 和 age
        this.breed = "中华田园犬";
    }
    @Override
    public void eat() {
        super.eat(); // 先保留父类的通用动作，也能不写 super 完全重写
        System.out.println("（狗狗具体表现：埋头猛啃骨头）");
    }
    public void introduce() {
        // name 是父类 protected 可直接用；age 是 private，用继承来的 getAge() 获取
        System.out.printf("狗狗信息：姓名=%s，年龄=%d，品种=%s%n", this.name, getAge(), breed);
    }
}
```

预期输出：

```text
父类构造器执行：创建了一只动物，年龄 3
父类构造器执行：创建了一只动物，年龄 2
旺财 正在吃东西
（狗狗具体表现：埋头猛啃骨头）
狗狗信息：姓名=旺财，年龄=3，品种=中华田园犬
来福 正在吃东西
（狗狗具体表现：埋头猛啃骨头）
```

## 五、多态与向上转型 {#polymorphism}

**多态（Polymorphism）**的意思是“同一种调用形式，在不同对象身上表现出不同的行为”。它成立需要三个条件：**继承（或实现接口）+ 重写 + 向上转型**。

- **向上转型（Upcasting）**：把子类对象的引用赋值给父类类型变量，如 `Animal a = new Dog("来福", 2);`。这是**自动、安全**的（因为狗确实是一种动物）。此时编译器只看变量左边的类型是 `Animal`（决定**能不能调用某个方法**——如果调的是 `Animal` 里没有而 `Dog` 独有的方法 `introduce()`，会编译报错）；但**运行时实际执行哪个方法体，看的是右边 `new` 出来的真实对象**（所以 `a.eat()` 执行的是 `Dog` 里的重写版本），这叫“动态绑定 / 动态分派”。
- **向下转型（Downcasting）**：如果确实需要调子类特有方法，可以把父类引用再转回子类，如 `Dog d = (Dog) a;`。但如果强转前变量实际指向的是一只猫，强转成 Dog 会在运行时报 `ClassCastException`！安全做法是先用 `if (a instanceof Dog dog)` 判断并同时完成转型（JDK 16+ 模式匹配写法）。

```java
// 接上面的类演示向下转型与 instanceof 安全判断（可放在自己的 main 里测试）
Animal pet = new Dog("豆豆", 4);
if (pet instanceof Dog dog) {
    dog.introduce(); // 只有确实是 Dog 类型时才安全调用子类特有方法
}
```

注意：**静态方法不参与多态**！如果父类有 `public static void hello()`，子类也写了一个同名静态方法，那只是“隐藏（Hiding）”，通过 `animal.hello()` 调用时看的是变量声明的类类型，跟实例对象无关。`private` 方法也不能被重写（子类根本看不到它，写一个同名方法只是新定义了一个方法）。

## 六、abstract 抽象类与 interface 接口（含 default 方法） {#abstract-interface}

### 6.1 abstract 抽象类：不完全的模板

现实里有时父类定义得太抽象，根本不该让人直接 `new` 出它。比如“图形 Shape”，你知道所有图形都有“计算面积”这个能力，但“一个光秃秃的通用图形，它的面积公式是什么？”没法写。

这种类就用 `abstract` 声明为**抽象类**：
- 抽象类**不能被实例化**（`new Shape()` 编译报错），只能被继承。
- 里面可以写普通方法、普通字段、构造器，也可以写**抽象方法**（`public abstract double area();` —— **没有方法体 `{}`，用分号结尾**）。一旦类里有抽象方法，这个类本身就必须声明为抽象类。
- 子类继承抽象类后，**必须实现父类的所有抽象方法**（否则子类也得继续声明成 abstract）。抽象方法不能用 `private` 或 `static` 修饰，因为那样根本没法被重写实现。

### 6.2 interface 接口与 default 方法

**接口（Interface）**用 `interface` 定义，类用 `implements` 实现接口（Java 类只能单继承一个父类，但**可以同时实现多个接口** `implements Flyable, Runnable`）。

可以把接口理解成一份**“能力合同”或“插座标准”**：接口只规定“要实现我就必须提供哪些功能”，不关心你怎么实现。一个类实现多个接口互不影响。

- 接口里的字段默认都是 **`public static final` 常量**（写 `int MAX = 100;` 也自动是 public static final）。
- 接口里的普通抽象方法默认是 **`public abstract`**（实现时必须写 `public`）。
- 接口从 Java 8 起支持 **`default` 默认方法**：方法前有 `default` 关键字并带方法体。实现类可以直接用现成的，也可以重写它。设计 `default` 方法主要是为了让接口升级时能往老接口加新方法而不弄坏所有已经实现它的类。
- 实现接口的方法时访问权限必须是 `public`（因为接口里默认就是 public，不能缩小权限）。接口之间也可以用 `extends` 继承（且一个接口能继承多个接口）。

文件名 `AbstractInterfaceDemo.java`：

```java
public class AbstractInterfaceDemo {
    public static void main(String[] args) {
        // Shape s = new Shape(); // 错误：抽象类不能 new
        Shape circle = new Circle(2.0); // 多态：用父类/抽象类引用指向具体子类
        Shape rect = new Rectangle(3.0, 4.0);
        System.out.printf("圆的面积：%.2f，描述：%s%n", circle.area(), circle.describe());
        System.out.printf("矩形面积：%.2f，描述：%s%n", rect.area(), rect.describe());
        Printer p = new LaserPrinter();
        p.print("接口的抽象方法");      // 实现类提供的实现
        p.showStatus();                 // default 方法：直接用接口自带的默认实现
        // 同时实现多个接口的类
        Robot both = new Robot();
        both.print("我也能打印");
        both.showStatus();
    }
}
// 1. 抽象类：既有通用字段和非抽象方法，又有必须子类填空的抽象方法
abstract class Shape {
    protected String name;
    public Shape(String name) this.name = name; }
    public abstract double area(); // 抽象方法：没有实现体，留给子类写公式
    public String describe() {     // 普通方法：所有图形通用，子类直接用
        return "这是一个" + name;
    }
}
class Circle extends Shape {
    private double radius;
    public Circle(double radius) {
        super("圆形");
        this.radius = radius;
    }
    @Override
    public double area() return Math.PI * radius * radius; // Math.PI 是常量 }
}
class Rectangle extends Shape {
    private double width;
    private double height;
    public Rectangle(double width, double height) {
        super("矩形");
        this.width = width;
        this.height = height;
    }
    @Override
    public double area() return this.width * this.height; }
}
// 2. 接口：用 interface 定义能力合同，提供 default 方法
interface Printer {
    void print(String text); // 默认就是 public abstract，虽然不用写出来
    default void showStatus() { // default 方法自带方法体
        System.out.println("打印机状态检查：接口默认状态（就绪）");
    }
}
class LaserPrinter implements Printer {
    @Override
    public void print(String text) { // 实现接口方法必须写 public
        System.out.println("[激光打印] " + text);
    }
    // 不重写 showStatus() 也没问题，会继承接口的 default 版本
}
class Robot implements Printer, java.io.Serializable {
    @Override
    public void print(String text) System.out.println("[机器人手写] " + text); }
    @Override
    public void showStatus() { // 选择覆盖 default 方法
        System.out.println("机器人自检：电量 100%，墨盒充足");
    }
}
```

预期输出：

```text
圆的面积：12.57，描述：这是一个圆形
矩形面积：12.00，描述：这是一个矩形
[激光打印] 接口的抽象方法
打印机状态检查：接口默认状态（就绪）
[机器人手写] 我也能打印
机器人自检：电量 100%，墨盒充足
```

> **怎么选抽象类还是接口？** 一句话经验：**接口定义“能做什么”的能力契约**（尤其适合多实现，如“可打印”“可比较”）；**抽象类抽取一族相关对象的公共代码和字段**（强调“是什么”，利用单继承共享成员变量和通用方法逻辑）。

## 七、内部类简述与 record 记录类入门 {#inner-record}

### 7.1 内部类（Inner Class）简述

把类写在另一个类的内部，就是**内部类**。最常见的几种形态：

1. **成员内部类**：写在类里、方法外。能直接访问外部类的字段，但创建时要先有外部类实例（如 `out.new Inner()`）。
2. **静态内部类**：成员内部类加上 `static`。不依赖外部类实例，通过 `Outer.Inner x = new Outer.Inner()` 创建，只能直接访问外部类的静态成员。我们前面为图方便在示例里写的 `public static class Student` 就属于这一种，在实际项目中分文件定义顶层类更清爽。
3. **局部内部类**：定义在方法内部、只在方法范围内有效的类，很少手写出大段。
4. **匿名内部类**：只为用一次、没有类名的临时子类/接口实现，写法 `new Printer() { @Override public void print(String t) { ... } };`。在 Lambda 表达式流行前（Java 8 以前）到处都在用它（比如给按钮设置点击监听器）。现在只有含多个方法的接口才会偶尔用匿名内部类，单方法接口（函数式接口）直接用 Lambda `(x) -> ...` 替代即可。想深入 Lambda 与 Stream 见 [Java 核心笔记中的现代 Java 部分](/java/core)。

### 7.2 record 记录类入门（JDK 16+ 正式特性）

日常开发大量存在的类只是用来**纯存数据的载体**（比如一个坐标点 `x, y`，或者一条不可变的用户信息）。如果手写 `private final` 字段、全参构造器、getter、`equals`、`hashCode` 和 `toString`，要写 60 多行样板代码！

JDK 16 正式引入了 **`record`（记录类）**，一行搞定：

文件名 `RecordDemo.java`：

```java
public class RecordDemo {
    // 声明 record：自动拥有 final 私有字段 x、y，同名访问器 x() y()，构造器、equals、hashCode、toString
    // 注意：访问器方法叫 p.x()，不是 p.getX()！
    record Point(int x, int y) {
        // 紧凑构造器：可以在里面做参数合法性校验
        public Point {
            if (x < 0 || y < 0) {
                throw new IllegalArgumentException("坐标不能为负数");
            }
        }
        // 还能自己补充普通方法（以及 static 字段/方法），但不能再加非 final 实例字段
        public double distanceFromOrigin() return Math.sqrt(x * x + y * y); }
    }
    public static void main(String[] args) {
        Point p1 = new Point(3, 4);
        Point p2 = new Point(3, 4);
        System.out.println("直接打印 record：" + p1); // Point[x=3, y=4]
        System.out.println("访问器读取坐标：" + p1.x() + ", " + p1.y());
        System.out.println("两个内容相同的 record 用 equals 相等吗：" + p1.equals(p2));
        System.out.println("record 的字段不能被改：有 x() 但根本没有 setX() 方法");
        System.out.printf("到原点距离：%.1f%n", p1.distanceFromOrigin());
    }
}
```

预期输出：

```text
直接打印 record：Point[x=3, y=4]
访问器读取坐标：3, 4
两个内容相同的 record 用 equals 相等吗：true
record 的字段不能被改：有 x() 但根本没有 setX() 方法
到原点距离：5.0
```

`record` 本质上是“浅层不可变的数据类”：类本身是隐式 `final` 的不能被继承，所有组件字段都是 `final`（但字段如果装的是一个可变 List，List 里面的内容还是能改的，这点留意）。非常适合作为数据传输对象（DTO）和方法返回值。

## 八、Java 集合框架入门与泛型 {#collections-generics}

### 8.1 为什么不能只用数组

数组长度固定，创建后不能加容量；想动态增删中间元素、按键值对存“学号 → 学生”、自动去重，数组都不擅长。Java 提供了一整套**集合框架（Collection Framework）**，核心三大接口：

| 接口 | 代表实现类 | 特点与什么时候用 | 元素能否重复 / 有序 |
| --- | --- | --- | --- |
| `List`（列表） | `ArrayList`（最常用）、`LinkedList` | 像**自动扩容的数组**：按下标访问快、顺序和放入一致。日常存一组同类型对象、需要保留插入顺序时首选 | 可重复；有顺序（插入顺序） |
| `Set`（集合） | `HashSet`（最常用）、`TreeSet`（自动排序） | 像**数学里的集合**：去重！存一堆标签、ID、关键词并查重时用 | **不可重复**（按 `equals`/`hashCode` 判断）；`HashSet` 不保证遍历顺序等于插入顺序 |
| `Map`（映射） | `HashMap`（最常用）、`LinkedHashMap`、`TreeMap` | 像**字典**：用唯一的 Key（键）快速查到对应的 Value（值）。根据学号查学生、统计词频、缓存数据都靠它 | Key 不可重复（后放的同 Key 值会覆盖旧值），Value 可重复；`HashMap` 无序 |

> 注意：`List` 和 `Set` 都继承自 `Collection` 接口，而 **`Map` 不属于 `Collection`**（它是键值对映射关系，独立一支）。声明变量时推荐“左边写接口类型，右边写具体实现类”，例如 `List<String> list = new ArrayList<>();`——这样以后想换成 `LinkedList` 时只需要改右边一处。

### 8.2 泛型尖括号 `<T>` 是什么、为什么编译期检查

不写泛型直接写 `new ArrayList()`（这叫“裸类型”），Java 会把这个列表当成什么类型都能装的万能箱子（元素统一当作最顶层的 `Object` 类型），取出来用的时候必须强转，而且强转错了只有运行到那行才报错。

**泛型（Generics）**就是写在类名后面尖括号 `< >` 里的**类型参数**：

- `List<String>` 的意思是“这个列表里只准放 `String` 类型”。
- 创建时右边尖括号里可以留空，写成 `<>`（这叫“钻石运算符”，JDK 7+ 引入），编译器会自动根据左边类型推断右边也是 `<String>`。
- 定义通用类或方法时用字母占位代表类型，比如写 `class Box<T>` 里的 `T`（Type 的缩写），表示“调用者决定 T 具体是哪种类型”，常见的还有 `K`（Key）、`V`（Value）、`E`（Element）。

**为什么要在编译期检查？** 把“类型不匹配”的错误从线上运行时提前到写代码时的编译阶段！如果你写 `List<Integer> list = new ArrayList<>(); list.add("abc");`，`javac` 在编译时就会直接报错拒绝编译，绝不会等到用户操作时才抛出 `ClassCastException`。取出来时也直接是声明的类型，**不需要手动强转**。

还有一点要记住：**泛型尖括号里只能写引用类型，不能写基本类型！** 要写 `List<Integer>` 而不能写 `List<int>`。Java 会自动在 `int` 和包装类 `Integer` 之间做“自动装箱 / 拆箱”（`double` 对应 `Double`、`boolean` 对应 `Boolean`、`char` 对应 `Character`），所以存进去 `int` 字面量没问题，取出来的 `Integer` 当 `int` 用也没问题。

### 8.3 List、Set、Map 增删改查遍历完整代码

文件名 `CollectionDemo.java`：

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
public class CollectionDemo {
    public static void main(String[] args) {
        // ==================== 1. List：增删改查与遍历 ====================
        List<String> fruits = new ArrayList<>();
        fruits.add("苹果");          // 增：追加到末尾
        fruits.add("香蕉");
        fruits.add("橙子");
        fruits.add(1, "草莓");       // 增：插到下标 1，后面的往后挪
        System.out.println("List 直接打印：" + fruits);
        System.out.println("按下标查 get(2)：" + fruits.get(2));
        fruits.set(0, "红苹果");     // 改：替换下标 0 的元素
        fruits.remove("香蕉");       // 删：按内容删第一个匹配的（按对象 equals 匹配）
        fruits.remove(0);            // 删：按下标删（参数是 int 时下标优先！）
        System.out.println("增删改后 List：" + fruits);
        System.out.println("包含草莓吗 contains：" + fruits.contains("草莓"));
        System.out.println("List 长度 size()：" + fruits.size());
        // 遍历 List 方式一：增强 for（最简单）
        for (String f : fruits) {
            System.out.println("遍历元素：" + f);
        }
        // 遍历 List 方式二：按下标（适合同时需要位置时）
        for (int i = 0; i < fruits.size(); i++) {
            System.out.printf("下标 %d -> %s%n", i, fruits.get(i));
        }
        // ==================== 2. Set：自动去重与查重 ====================
        Set<String> tags = new HashSet<>();
        tags.add("Java");
        tags.add("后端");
        tags.add("Java"); // 重复元素：add 返回 false，Set 里依然只有 2 个元素
        System.out.println("HashSet 自动去重后：" + tags + "，size=" + tags.size());
        System.out.println("Set 包含 Java 吗：" + tags.contains("Java"));
        tags.remove("后端");
        for (String tag : tags) { // 增强 for 遍历（HashSet 顺序不固定）
            System.out.println("标签：" + tag);
        }
        // ==================== 3. Map：键值对增删改查与遍历 ====================
        Map<String, Integer> scoreMap = new HashMap<>();
        scoreMap.put("1001", 88); // 增/改：put(key, value)
        scoreMap.put("1002", 92);
        scoreMap.put("1001", 95); // key "1001" 已存在，把旧值 88 覆盖成 95
        System.out.println("Map 内容：" + scoreMap);
        System.out.println("根据 key 1001 查分数 get：" + scoreMap.get("1001"));
        System.out.println("查不存在的 key 9999 返回什么：" + scoreMap.get("9999")); // 返回 null！
        // getOrDefault 更稳妥：查不到时给默认值，避免 null 拆箱报错
        System.out.println("getOrDefault 默认值 0：" + scoreMap.getOrDefault("9999", 0));
        System.out.println("是否包含 key 1002：" + scoreMap.containsKey("1002"));
        scoreMap.remove("1002"); // 按 key 删除
        // Map 遍历方式一：entrySet 一次拿到 key 和 value（效率最高，推荐）
        for (Map.Entry<String, Integer> entry : scoreMap.entrySet()) {
            System.out.println("学号 " + entry.getKey() + " 的分数是 " + entry.getValue());
        }
        // Map 遍历方式二：分别遍历 keySet 和 values
        for (String key : scoreMap.keySet()) {
            System.out.println("键集合遍历 key = " + key);
        }
        for (Integer val : scoreMap.values()) {
            System.out.println("值集合遍历 value = " + val);
        }
    }
}
```

预期输出（`HashSet` 与 `HashMap` 的遍历顺序不保证固定，括号里内容可能因顺序不同略有差异）：

```text
List 直接打印：[苹果, 草莓, 香蕉, 橙子]
按下标查 get(2)：香蕉
增删改后 List：[草莓, 橙子]
包含草莓吗 contains：true
List 长度 size()：2
遍历元素：草莓
遍历元素：橙子
下标 0 -> 草莓
下标 1 -> 橙子
HashSet 自动去重后：[Java, 后端]，size=2
Set 包含 Java 吗：true
标签：Java
Map 内容：{1002=92, 1001=95}
根据 key 1001 查分数 get：95
查不存在的 key 9999 返回什么：null
getOrDefault 默认值 0：0
是否包含 key 1002：true
学号 1001 的分数是 95
键集合遍历 key = 1001
值集合遍历 value = 95
```

> **集合常见坑**：
> - **`List.remove` 参数类型歧义**：`List<Integer>` 调用 `remove(1)` 删掉的是**下标 1** 的元素，而不是值为 `1` 的元素！想按内容值 1 删除必须写 `list.remove(Integer.valueOf(1))`。
> - **Map 取不到值返回 null 引发拆箱异常**：`Integer val = map.get("不存在")` 返回的是 `null`，如果你直接 `int n = map.get("不存在");`，自动拆箱就会抛出 `NullPointerException`！用 `getOrDefault(key, 默认值)` 最稳。
> - **遍历集合的同时直接删元素**：用增强 for 遍历 `List` 时在循环体里直接调用 `list.remove(...)`，会抛 `ConcurrentModificationException`（并发修改异常）。删元素应使用迭代器 `Iterator` 的 `remove()`，或者 JDK 8+ 自带的 `list.removeIf(item -> item.equals("香蕉"));` 条件删除，既简洁又安全。

## 九、异常处理：让程序出错时不崩溃 {#exceptions}

### 9.1 异常是什么、异常体系

程序运行中难免遇到意外：除数是 0、数组下标超界、用户把“abc”当年龄输入、读取的文件不存在、网络连不上…… Java 把这些“运行期不正常的情况”封装成了**异常（Exception）对象**并抛出（throw）。如果没有任何代码接住它，JVM 会打印错误堆栈并**终止整个程序**。

异常的顶层父类是 `java.lang.Throwable`，它下面分两大分支：

1. **`Error`（严重错误）**：表示 JVM 层面或系统级别的严重故障，比如内存溢出 `OutOfMemoryError`、栈溢出 `StackOverflowError`。**这类错误程序基本救不回来，也不应该去 try-catch 它**，而是去排查代码哪里把内存吃光了。
2. **`Exception`（异常）**：表示程序自身可以处理并恢复的问题。它又分两大类：
   - **非受检异常（Unchecked Exception，即 `RuntimeException` 及其子类）**：通常由**代码逻辑写得不严谨**引起，比如 `NullPointerException`（空指针）、`ArrayIndexOutOfBoundsException`（数组越界）、`ArithmeticException`（算数异常，如除零）、`ClassCastException`（强转失败）、`IllegalArgumentException`（参数不合法）。编译器**不强制**你写 try-catch，正确的做法是在根源把参数校验好、把空值判断好。
   - **受检异常（Checked Exception，除 RuntimeException 以外的其他 Exception 子类）**：表示外部环境因素引起的、即使代码写得再对也可能发生的问题，比如文件找不到 `IOException`、数据库连接失败 `SQLException`。编译器**强制要求**你处理它——要么用 `try-catch` 当场处理，要么在方法签名上用 `throws` 声明抛给调用者处理，否则**编译都通不过**。

### 9.2 try-catch-finally 与多异常捕获

- `try { ... }`：放可能出异常的代码块。一旦块内抛出异常，**try 块里剩下的代码立刻不再执行**，JVM 带着异常对象去寻找匹配的 `catch`。
- `catch (异常类型 e) { ... }`：处理对应类型的异常。可以有多个 `catch` 按“子类在前、父类在后”排列（如果把 `Exception` 放第一个，下面更具体的 `NullPointerException` 就永远进不去了，编译器还会报“不可达的代码”）。如果多个互不继承的异常处理方式一样，可以用 `catch (IOException | NumberFormatException e)` 合并写。
- `finally { ... }`：**无论 try 里有没有抛异常、有没有 return，finally 几乎都会执行**（除非 JVM 直接退出如 `System.exit(0)`）。专门用来释放资源（关流、关数据库连接）或做收尾工作。

文件名 `TryCatchDemo.java`：

```java
public class TryCatchDemo {
    public static void main(String[] args) {
        System.out.println("=== 测试 1：正常执行 ===");
        demoDivide(10, 2);
        System.out.println("\n=== 测试 2：触发除零异常并被捕获 ===");
        demoDivide(10, 0);
        System.out.println("\n=== 测试 3：字符串解析成数字失败，多分支捕获 ===");
        try {
            String userInput = "abc";
            int age = Integer.parseInt(userInput); // 抛 NumberFormatException
            System.out.println("解析出的年龄：" + age); // 这行不会执行
        } catch (NumberFormatException e) {
            // e.getMessage() 获取简短原因，e.printStackTrace() 打印完整调用栈（调试用）
            System.out.println("捕获到数字格式异常，输入内容无法转成整数：" + e.getMessage());
        } catch (Exception e) { // 兜底的父类异常放后面
            System.out.println("捕获到其他异常：" + e.getClass().getSimpleName());
        }
        System.out.println("\n程序没有崩溃，继续正常跑后面的业务逻辑！");
    }
    static void demoDivide(int a, int b) {
        try {
            int result = a / b;
            System.out.println("计算结果：" + result);
        } catch (ArithmeticException e) {
            System.out.println("算错了，除数不能为 0！原因：" + e.getMessage());
        } finally {
            System.out.println("finally 执行：收尾清理工作完成");
        }
    }
}
```

预期输出：

```text
=== 测试 1：正常执行 ===
计算结果：10
finally 执行：收尾清理工作完成
=== 测试 2：触发除零异常并被捕获 ===
算错了，除数不能为 0！原因：/ by zero
finally 执行：收尾清理工作完成

=== 测试 3：字符串解析成数字失败，多分支捕获 ===
捕获到数字格式异常，输入内容无法转成整数：For input string: "abc"

程序没有崩溃，继续正常跑后面的业务逻辑！
```

### 9.3 try-with-resources：自动关闭资源

像文件流 `FileInputStream`、网络连接 `Socket`、数据库连接等**必须手动关闭**的资源，以前都要在 `finally` 里写一堆啰嗦的 `if (res != null) { try { res.close(); } catch ... }`。如果在 try 里又抛了异常、close 时又抛了异常，处理起来更麻烦。

Java 7 引入了 **`try-with-resources`**：只要在 `try` 后面的圆括号里声明资源（要求该类实现了 `AutoCloseable` 接口），无论正常结束还是抛出异常，JVM 都会**自动帮你调用资源的 `close()` 方法**，连 `finally` 都不用写！

我们自己的类只要 `implements AutoCloseable` 并重写 `public void close()` 方法，也能放进 `try(...)` 里自动关闭。

### 9.4 throw 与 throws 的区别

这两个词只差一个字母 `s`，作用完全不同，是新手最容易混淆的点：

- **`throw`（带对象，后面跟异常实例）**：**主动抛出**一个异常对象的动作。格式 `throw new 异常类型("提示信息");`，写在**方法体里面**。一旦执行，当前方法立刻中止，把这个异常往调用栈上层抛。
- **`throws`（带类型，后面跟类名）**：**声明**这个方法可能会抛出哪些受检异常。写在**方法签名参数括号后面**，如 `public void readFile() throws IOException`。它只是给调用者的“预警提示”，告诉调用者“我这可能出问题，你得接住或者继续往上声明抛”。`throws` 后面可以写多个异常类型，用逗号隔开。

### 9.5 自定义业务异常

JDK 自带的 `IllegalArgumentException` 能表达“参数不对”，但当我们要区分业务含义（比如“余额不足” `InsufficientBalanceException`、“学号已存在” `DuplicateStudentException`），让上层代码能针对特定业务错误做出精确提示时，就可以自己定义异常类：

- 继承 `RuntimeException`（非受检异常，实际业务开发中更常用，调用方不被强迫满屏写 try-catch，比如 Spring 框架业务开发普遍采用）或继承 `Exception`（受检异常，强制调用方必须处理）。
- 提供几个标准构造器，至少包含 `public MyException(String message) { super(message); }`（`super(message)` 把提示文字交给父类 `Throwable` 保存，`e.getMessage()` 就能取出来）。

### 9.6 完整示例与异常最佳实践

文件名 `CustomExceptionDemo.java`：

```java
import java.io.Closeable;
import java.io.IOException;
public class CustomExceptionDemo {
    // 自定义业务异常：继承 RuntimeException
    static class InsufficientBalanceException extends RuntimeException {
        public InsufficientBalanceException(String message) super(message); // 把提示交给父类 Throwable 处理 }
    }
    // 模拟可关闭资源：演示 try-with-resources
    static class WalletResource implements AutoCloseable {
        @Override
        public void close() System.out.println("[资源自动关闭] WalletResource.close() 被 JVM 调用了"); }
    }
    static void pay(double balance, double amount) {
        if (amount <= 0) {
            // throw 主动抛出异常对象
            throw new IllegalArgumentException("支付金额必须大于 0，当前为：" + amount);
        }
        if (amount > balance) {
            // 业务逻辑不满足条件，主动抛出自定义异常
            throw new InsufficientBalanceException("余额不足！当前余额 " + balance + " 元，需支付 " + amount + " 元");
        }
        System.out.printf("支付成功：扣款 %.2f 元，剩余 %.2f 元%n", amount, balance - amount);
    }
    // 演示受检异常 throws 声明：方法签名上告诉调用者可能抛 IOException
    static void readConfig(boolean exists) throws IOException {
        if (!exists) {
            throw new IOException("配置文件不存在（模拟受检异常）");
        }
        System.out.println("配置文件读取成功");
    }
    public static void main(String[] args) {
        // try-with-resources：括号里声明资源，出不出异常都会自动 close
        try (WalletResource wallet = new WalletResource()) {
            pay(100, 30);   // 正常支付
            pay(100, 200);  // 抛 InsufficientBalanceException，try 块立刻中断，跳到下面的 catch
            pay(100, 50);   // 这行不会执行，因为上一行已经异常退出了
        } catch (InsufficientBalanceException e) {
            // 精确捕获自定义业务异常，给用户友好的提示
            System.out.println("【业务提示】" + e.getMessage());
        } catch (IllegalArgumentException e) {
            System.out.println("【参数错误】" + e.getMessage());
        }
        // 捕获受检异常（也可以不在 main 捕获而在 main 后写 throws，这里演示捕获）
        try {
            readConfig(false);
        } catch (IOException e) {
            System.out.println("【IO 异常已处理】" + e.getMessage());
        }
        System.out.println("主流程继续执行完毕");
    }
}
```

预期输出（注意看资源关闭发生在 catch 之前）：

```text
支付成功：扣款 30.00 元，剩余 70.00 元
[资源自动关闭] WalletResource.close() 被 JVM 调用了
【业务提示】余额不足！当前余额 100.0 元，需支付 200.0 元
【IO 异常已处理】配置文件不存在（模拟受检异常）
主流程继续执行完毕
```

> **异常处理最佳实践（非常重要）**：
> 1. **绝对不要吞异常（Swallow Exception）**！最糟糕的写法是 `catch (Exception e) {}` —— 空的 catch 块把报错悄悄吃掉，程序表面上“正常运行”，结果数据错了、任务没执行，上线后查几天都查不出原因。至少要把异常信息记日志（初期可以 `e.printStackTrace()` 或抛出更有业务含义的新异常）。
> 2. **不要用异常做正常的流程控制**：比如不要故意靠抛异常来跳出循环——异常对象创建时要填充调用栈，开销比普通 if 判断大得多，而且可读性差。异常只用于“异常情况”。
> 3. **捕获具体异常，别一上来就 catch (Exception e)**：只捕获你能处理的那一类异常，拿不准或处理不了的，继续向上抛出（`throws` 或在 catch 里补上下文后 `throw new CustomException("xx 操作失败", e);` 链式保留原始原因）。
> 4. **finally 里不要写 return**：如果 `finally` 里写了 `return`，它会**覆盖掉 `try` 里的 `return` 返回值，甚至把 try 里抛出的异常也吞掉**，是极易被忽视的暗坑。
> 5. **catch 异常类型按子类在前、父类在后**：先精确捕获特定异常，再兜底父类；自定义异常建议继承 `RuntimeException` 并通过 `throw` 主动抛出明确业务错误。

## 十、综合小项目：学生成绩管理系统（控制台版） {#mini-project}

现在我们把前三课的所有知识串起来做一个真正能跑的小系统，功能包括：

- 用 `Student` 类封装学生数据（学号、姓名、成绩），私有字段 + getter/setter + 构造器。
- 用 `ArrayList<Student>` 按顺序存放所有学生，用 `HashMap<String, Student>` 按学号实现 O(1) 快速查找与防重（学号唯一）。
- 自定义业务异常 `StudentNotFoundException` 与 `DuplicateStudentException`，配合 `Scanner` 循环读命令、`switch` 菜单分发，用户输错选项或业务出错都不会崩溃，能继续操作。
- 菜单功能：`1` 添加学生、`2` 根据学号查询、`3` 修改学生分数、`4` 删除学生、`5` 打印全部学生与平均分、`0` 退出。

把下面代码保存为 **`ScoreManagerApp.java`**（里面只有一个 `public` 主类，其他辅助类都写成 `static` 嵌套类放在主类里，单文件直接编译运行）：

```java
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Scanner;
public class ScoreManagerApp {
    // ---------- 1. 学生实体类：封装字段与合法性校验 ----------
    static class Student {
        private final String id; // 学号创建后不允许修改
        private String name;
        private double score;
        Student(String id, String name, double score) {
            this.id = id;
            setName(name);
            setScore(score);
        }
        public String getId() { return id; }
        public String getName() { return name; }
        public double getScore() { return score; }
        public void setName(String name) {
            if (name == null || name.isBlank()) {
                throw new IllegalArgumentException("姓名不能为空");
            }
            this.name = name.trim();
        }
        public void setScore(double score) {
            if (score < 0 || score > 100) {
                throw new IllegalArgumentException("分数必须在 0~100 之间");
            }
            this.score = score;
        }
        @Override
        public String toString() return String.format("学号=%s, 姓名=%s, 分数=%.1f", id, name, score); }
    }
    // ---------- 2. 自定义业务异常 ----------
    static class DuplicateStudentException extends RuntimeException {
        DuplicateStudentException(String message) { super(message); }
    }
    static class StudentNotFoundException extends RuntimeException {
        StudentNotFoundException(String message) { super(message); }
    }
    // ---------- 3. 仓库/业务类：ArrayList 存顺序 + HashMap 做索引查重 ----------
    static class StudentRepository {
        private final List<Student> students = new ArrayList<>();
        private final Map<String, Student> indexById = new HashMap<>();
        void add(Student s) {
            if (indexById.containsKey(s.getId())) {
                throw new DuplicateStudentException("学号 " + s.getId() + " 已存在");
            }
            students.add(s);
            indexById.put(s.getId(), s);
        }
        Student findById(String id) {
            Student s = indexById.get(id);
            if (s == null) {
                throw new StudentNotFoundException("找不到学号为 " + id + " 的学生");
            }
            return s;
        }
        boolean removeById(String id) {
            Student target = findById(id); // 不存在会自动抛 StudentNotFoundException
            indexById.remove(id);
            return students.remove(target); // 调用 Student 默认引用相等匹配删除
        }
        void printAllAndAverage() {
            if (students.isEmpty()) {
                System.out.println("（当前没有任何学生记录）");
                return;
            }
            double sum = 0;
            for (Student s : students) {
                System.out.println("  " + s);
                sum += s.getScore();
            }
            System.out.printf("共 %d 人，平均分 %.2f%n", students.size(), sum / students.size());
        }
    }
    // ---------- 4. 控制台主流程 ----------
    public static void main(String[] args) {
        StudentRepository repo = new StudentRepository();
        // 预置两条演示数据，方便一打开就能测查询
        repo.add(new Student("1001", "张三", 88.5));
        repo.add(new Student("1002", "李四", 92.0));
        // 用 Scanner 按行读取输入并手动解析，避免 nextInt 换行残留坑
        try (Scanner scanner = new Scanner(System.in)) {
            while (true) {
                System.out.println("\n===== 学生成绩管理系统 =====");
                System.out.println("1.添加  2.查询  3.改分  4.删除  5.全部与均分  0.退出");
                System.out.print("请选择功能编号：");
                String choice = scanner.nextLine().trim();
                try {
                    switch (choice) {
                        case "1" -> {
                            System.out.print("输入学号：");
                            String id = scanner.nextLine().trim();
                            System.out.print("输入姓名：");
                            String name = scanner.nextLine();
                            System.out.print("输入分数：");
                            double score = parseScore(scanner.nextLine());
                            repo.add(new Student(id, name, score));
                            System.out.println("添加成功！");
                        }
                        case "2" -> {
                            System.out.print("输入要查询的学号：");
                            System.out.println("查询结果：" + repo.findById(scanner.nextLine().trim()));
                        }
                        case "3" -> {
                            System.out.print("输入要改分的学号：");
                            String id = scanner.nextLine().trim();
                            System.out.print("输入新分数：");
                            double score = parseScore(scanner.nextLine());
                            repo.findById(id).setScore(score);
                            System.out.println("修改成功！");
                        }
                        case "4" -> {
                            System.out.print("输入要删除的学号：");
                            repo.removeById(scanner.nextLine().trim());
                            System.out.println("删除成功！");
                        }
                        case "5" -> repo.printAllAndAverage();
                        case "0" -> {
                            System.out.println("感谢使用，再见！");
                            return; // 直接结束 main 方法
                        }
                        default -> System.out.println("无效菜单编号，请输入 0~5");
                    }
                } catch (DuplicateStudentException | StudentNotFoundException | IllegalArgumentException e) {
                    // 统一捕获预期内的业务/输入异常：只打印友好提示，程序继续循环！
                    System.out.println("[操作失败] " + e.getMessage());
                }
            }
        }
    }
    private static double parseScore(String raw) {
        try {
            return Double.parseDouble(raw.trim());
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("分数必须是数字，你输入的是：" + raw);
        }
    }
}
```

在 JDK 17 或 21 上 `javac -encoding UTF-8 ScoreManagerApp.java && java ScoreManagerApp`，一次典型的交互流程如下（`👉` 后为手工输入的内容，程序运行时不会显示箭头）：

```text
===== 学生成绩管理系统 =====
1.添加  2.查询  3.改分  4.删除  5.全部与均分  0.退出
请选择功能编号：2
输入要查询的学号：1001
查询结果：学号=1001, 姓名=张三, 分数=88.5

===== 学生成绩管理系统 =====
...
请选择功能编号：1
输入学号：1001
输入姓名：重复同学
输入分数：80
[操作失败] 学号 1001 已存在

...
请选择功能编号：3
输入要改分的学号：1002
输入新分数：一百
[操作失败] 分数必须是数字，你输入的是：一百

...
请选择功能编号：5
  学号=1001, 姓名=张三, 分数=88.5
  学号=1002, 姓名=李四, 分数=92.0
共 2 人，平均分 90.25
```

请花几分钟亲手把这个项目敲一遍，试着故意输错几次，观察异常如何被兜住、系统如何继续运行，你会对“类、集合、异常”三者的配合有非常直观的感觉。

## 十一、本课小结与后续进阶路线 {#summary-next}

到这里，你已经正式完成了 Java 零基础三课的学习！回顾这一课的核心：

- **面向对象**：类是模板、对象是实例；构造器负责初始化，`this` 指代当前对象；`private` 封装字段配 getter/setter；`static` 成员属于类全局独一份；继承用 `extends`，子类用 `super` 调父类构造器/方法，`@Override` 重写注意与重载区分；多态靠“继承 + 重写 + 向上转型”，编译看左边、运行看右边。
- **抽象与接口**：抽象类 `abstract` 抽取通用代码且不能直接 new；接口 `interface` 定能力契约可多重实现，支持 `default` 方法；`record` 一行定义不可变数据类（访问器是 `x()`）。
- **集合与泛型**：`ArrayList` 按下标有序存列表、`HashSet` 自动去重、`HashMap` 用 Key 快速找 Value；泛型 `List<String>` 在编译期保证类型安全且不能放基本类型；遍历删元素用 `removeIf`，查 Map 空值用 `getOrDefault`。
- **异常**：`RuntimeException` 是代码逻辑问题，受检异常强制处理；分清 `throw`（抛对象）与 `throws`（声明）；`try-with-resources` 自动关资源；自定义异常继承 `RuntimeException`；**绝不写空 catch 吞异常**。

接下来怎么走？把三课的练习题做完、再把成绩管理系统加上你自己的小功能（比如按分数从高到低排序输出 `Collections.sort` 或按条件删除学生）后，就可以进入进阶篇了：

- 深入语言核心与底层：[Java 核心：集合、泛型、IO 与反射](/java/core)，重点推荐接着读 [HashMap 源码与扩容机制](/java/core#hashmap)、[ConcurrentHashMap 并发容器](/java/core#concurrentmap) 和 [IO 与 NIO 模型](/java/core#io-nio)。我们前面用的集合为什么这么快，里面都会给出答案。
- 理解 Java 程序运行的底座与多线程：[JVM 原理与并发编程](/java/jvm-concurrency)，推荐阅读 [JVM 内存结构与垃圾回收](/java/jvm-concurrency#jvm)、[类加载机制与双亲委派](/java/jvm-concurrency#classload)、[JMM 内存模型](/java/jvm-concurrency#jmm)、[锁机制与 AQS](/java/jvm-concurrency#lock)、[线程池与并发工具](/java/jvm-concurrency#pool) 以及 [虚拟线程等现代并发](/java/jvm-concurrency#modern-concurrency)。
- 当你想往服务端后端方向发展时，再看 [Spring Boot、MyBatis 与数据库缓存](/java/spring-data)，从 [Maven 依赖管理](/java/spring-data#maven) 和 [Spring IoC/AOP](/java/spring-data#spring) 学起，把本课的类、集合和异常知识用到 Web 后端开发里。

## 十二、动手练习 {#practice}

1. **练习 1：封装你的银行账户** —— 写一个 `BankAccount` 类，私有字段 `accountNo`（账号，final 不可改）和 `balance`（余额）。提供 `deposit(double amount)` 存钱和 `withdraw(double amount)` 取钱方法，金额 `<= 0` 或取款超过余额时抛出自定义异常 `IllegalArgumentException`（或自定义 `InsufficientFundsException`）。再用 `static` 变量统计并打印一共创建了多少个账户。
2. **练习 2：多态练习——不同折扣计算** —— 定义接口 `DiscountStrategy`（折扣策略），含方法 `double apply(double price);`。写两个实现类：`VipDiscount`（打 8 折）和 `FullReductionDiscount`（满 100 减 20，满 100 才减，不足 100 原价）。把两种实现放进一个 `List<DiscountStrategy>` 里遍历，对同一个原价 `120` 分别计算并打印折后价。
3. **练习 3：词频统计器（Map 经典应用）** —— 给定字符串 `"apple banana apple orange banana apple"`，用 `HashMap<String, Integer>` 统计每个单词出现的次数并打印结果。提示：用 `split(" ")` 切词，遍历时用 `getOrDefault` 实现计数加一。
4. **练习 4：重写 equals 让 HashSet 正确去重** —— 定义一个 `Person` 类只有 `name` 字段，创建两个 `new Person("小明")` 放进 `HashSet<Person>`，先用默认行为打印 `set.size()`（你会发现是 2）。然后给 `Person` 重写 `equals` 和 `hashCode`（可以用 IDEA 右键 Generate → equals() and hashCode() 自动生成，或自己判断 name 相等），再观察 `size()` 是否变成了 1，并解释为什么 `HashSet` 去重要同时看 `equals` 和 `hashCode`。
5. **练习 5：改造成绩管理系统** —— 给上面的 `ScoreManagerApp` 增加菜单项 `6.按分数从高到低排序打印`（提示：用 `List.copyOf(repo 里的列表)` 复制一份再调用 `list.sort((a, b) -> Double.compare(b.getScore(), a.getScore()))`）和 `7.批量删除不及格学生`（提示：用 `removeIf(s -> s.getScore() < 60)` 同时记得清理 `HashMap` 索引里的对应记录）。

<details>
<summary>参考思路（点击展开）</summary>

1. 计数器写 `private static int totalAccounts = 0;`，在构造器里 `totalAccounts++;`，静态方法 `public static int getTotalAccounts()` 返回它。取钱先校验 `if (amount > balance) throw new IllegalArgumentException("余额不足")`。
2. `interface DiscountStrategy { double apply(double price); }`。满减实现里写 `return price >= 100 ? price - 20 : price;`。把 `new VipDiscount()`、`new FullReductionDiscount()` 放进 `List<DiscountStrategy>` 后用 for-each 循环调 `s.apply(120)`，体会面向接口编程的多态。
3. 遍历 `String[] words = text.split(" ");`：对每个 `w` 写 `map.put(w, map.getOrDefault(w, 0) + 1);`。原理是查不到时返回 0 再加 1 存进去，查到旧次数就加 1 覆盖旧值。
4. 不重写时 `HashSet` 用 `Object` 默认的 `equals`（比较内存地址），两个 new 出来的地址不同所以 size 是 2。重写时 `equals` 比较 `Objects.equals(name, other.name)`，`hashCode` 返回 `Objects.hash(name)`（需要 `import java.util.Objects;`）。`HashSet` 底层靠 HashMap：先用 `hashCode` 定位桶位置，桶里再用 `equals` 判断是否同一个 key——两者必须一致重写才能既放对位置又判对相等。
5. 在 `StudentRepository` 里加一个包可见字段或方法返回内部列表副本：`new ArrayList<>(students)`。排序用 lambda 比较器；批量删不及格时先调 `indexById.entrySet().removeIf(e -> e.getValue().getScore() < 60)` 清理 Map，再 `students.removeIf(s -> s.getScore() < 60)` 清理 List，保证两个容器里的数据一致。

</details>
