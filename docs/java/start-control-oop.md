---
title: 第 2 课：流程控制、字符串、数组与方法
description: 零基础 Java 第二课：条件判断与循环、数组遍历与常用工具、方法重载与值传递本质、String 不可变性与字符串常量池、Scanner 输入与格式化输出。
updated: '2026-12-30'
---

# 第 2 课：流程控制、字符串、数组与方法

读完 [第 1 课：环境搭建与第一个 Java 程序](/java/start-env-syntax) 后，你已经能搭好环境、定义变量、做简单计算了。但目前的程序都是“从上到下一路执行到底”的直线逻辑。

真正的程序需要会**做选择**（比如分数及格就给过、不及格提示补考）、会**重复劳动**（比如把 100 个学生的成绩挨个处理）、会**批量存放数据**（用数组），以及会**把重复代码封装成可复用的小块**（方法）。这一课我们就来解决这些问题，同时彻底搞清楚字符串和输入输出。

本课所有示例都是完整的可运行文件。请先在电脑上建好对应的 `.java` 文件，用 `javac -encoding UTF-8 文件名.java` 编译、`java 主类名` 运行，对照预期输出确认效果。

## 一、if / else 条件判断 {#if-else}

### 1.1 是什么、为什么

生活中我们每天都要做判断：“如果明天下雨，就带伞，否则不带”。在代码里，`if` 让程序只在某个布尔条件为 `true` 时执行一段代码；`else` 用来处理条件不满足时的备选方案。条件也可以扩展成 `else if` 链条，实现多分支选择。

需要特别注意：**Java 的 `if` 括号里只能放 `boolean` 类型的表达式**（结果只能是 `true` 或 `false`），不能像 C 语言那样把整数 `0` 或非零数直接当真假条件用。例如 `if (age = 18)` 不仅会把 `age` 赋值成 18（用了单个 `=`），而且结果是整数，在 Java 里会直接编译报错——判等必须写 `==`。

### 1.2 完整示例与常见坑

文件名 `IfElseDemo.java`：

```java
public class IfElseDemo {
    public static void main(String[] args) {
        int score = 86;
        String grade;
        if (score >= 90) {
            grade = "优秀";
        } else if (score >= 80) {
            grade = "良好";
        } else if (score >= 60) {
            grade = "及格";
        } else {
            grade = "不及格";
        }
        System.out.println("成绩 " + score + " 的等级是：" + grade);
        int age = 20;
        boolean hasIdCard = true;
        // 多条件组合：逻辑与 && 要求两边同时满足
        if (age >= 18 && hasIdCard) {
            System.out.println("可以进入网吧");
        } else {
            System.out.println("不符合进入条件");
        }
        // 省略花括号的风险演示（不推荐省略！）
        int balance = -5;
        if (balance > 0)
            System.out.println("余额充足");
        System.out.println("这行代码不在 if 里，无论余额多少都会打印");
        // 嵌套 if：先判断外层，再判断内层
        int temperature = -3;
        if (temperature < 0) {
            if (temperature < -10) {
                System.out.println("严寒天气，尽量少出门");
            } else {
                System.out.println("气温在零度以下，穿厚外套");
            }
        }
    }
}
```

预期输出：

```text
成绩 86 的等级是：良好
可以进入网吧
这行代码不在 if 里，无论余额多少都会打印
气温在零度以下，穿厚外套
```

> **常见坑**：
> 1. **省略花括号 `{}`**：`if` 不带 `{}` 时只能管住紧跟其后的**一行**语句。上面的例子里“余额充足”没打印，但“这行代码不在 if 里……”照样打印了。永远给 `if`/`else`/`for`/`while` 加上花括号，代码才不容易被别人误改出 bug。
> 2. **条件范围重叠顺序写反**：把 `if (score >= 60)` 放在 `if (score >= 90)` 前面，那么 95 分也会先满足 `>= 60` 而直接判成“及格”。多分支 `else if` 要按分数区间从高到低（或从低到高且连续）排列。
> 3. **语句末尾多写分号**：写成 `if (score > 60);` 时，分号本身就是一个“什么都不做的空语句”，后面的 `{ ... }` 变成了无条件执行的普通代码块，判断就完全失效了。

## 二、switch 多分支选择（传统与箭头表达式） {#switch}

### 2.1 是什么、为什么

当一个变量要对照好几个固定值做不同处理时（例如根据星期几 `1~7` 显示课程、根据菜单数字执行功能），写一长串 `else if` 又啰嗦又容易看乱。`switch` 专门处理“拿一个值去匹配一组固定候选值”的场景。它的匹配值支持 `byte`、`short`、`char`、`int` 及其包装类、`String`（Java 7+）和枚举，**不支持 `long`、`float`、`double` 和 `boolean`**。

### 2.2 传统 switch 与箭头表达式 switch 对比

传统 `switch` 里如果不写 `break`，匹配成功后程序会**继续往下执行后面的所有分支**，这叫“穿透（fall-through）”。箭头表达式 `->`（Java 14 正式引入）天然不会穿透，还能直接把结果返回给变量，是现代 Java 的首选写法。

文件名 `SwitchDemo.java`：

```java
public class SwitchDemo {
    public static void main(String[] args) {
        int day = 3;
        // 1. 传统 switch：不加 break 会穿透！
        System.out.print("传统写法（故意不加 break）输出：");
        switch (day) {
            case 1:
                System.out.print("周一");
            case 2:
                System.out.print("周二");
            case 3:
                System.out.print("周三");
            case 4:
                System.out.print("周四");
            default:
                System.out.println("默认分支");
        }
        // 传统 switch 正确写法：每个 case 处理完都加 break，default 兜底未知值
        String dayName;
        switch (day) {
            case 1:
                dayName = "星期一";
                break;
            case 2:
                dayName = "星期二";
                break;
            case 3:
                dayName = "星期三";
                break;
            default:
                dayName = "未知或周末";
        }
        System.out.println("传统 switch 规范输出：" + dayName);
        // 2. 箭头表达式 switch：不会穿透，可合并多个值，也可直接赋值给变量
        String advice = switch (day) {
            case 1, 2, 3, 4, 5 -> "工作日，好好学习";
            case 6, 7 -> "周末，适当休息";
            default -> "请输入 1~7 之间的数字";
        };
        System.out.println("箭头 switch 结果：" + advice);
        // 箭头分支里若需要多行代码，用大括号包住，并用 yield 返回值
        int points = switch ("A") {
            case "A" -> {
                System.out.println("（进入 A 分支的额外逻辑）");
                yield 100;
            }
            case "B" -> 80;
            default -> 0;
        };
        System.out.println("points = " + points);
    }
}
```

预期输出：

```text
传统写法（故意不加 break）输出：周三周四默认分支
传统 switch 规范输出：星期三
箭头 switch 结果：工作日，好好学习
（进入 A 分支的额外逻辑）
points = 100
```

> **常见坑**：传统 `case` 忘写 `break` 是最经典的 bug，排查起来非常隐蔽（比如菜单选了“1. 新增用户”，结果新增完又顺着把“2. 修改用户”“3. 删除用户”全跑了一遍）。**新手能写箭头 `->` 就尽量用箭头写法**，从根源上杜绝穿透；字符串做 `case` 时同样注意它是按内容匹配的，而 `if` 里判断字符串仍要用 `equals`。

## 三、循环：for、while、do-while 与标签跳转 {#loops}

### 3.1 是什么、为什么

当你要把一段代码重复执行 N 次（或者“只要条件满足就一直重复”）时，就需要循环。三种循环本质一样，适用场景不同：

- **`for`**：已知大致循环次数（比如遍历数组、重复 10 次），把初始化、条件判断、步进更新写在同一行里最清晰。
- **`while`**：不知道具体几次，只知道“满足条件就继续”（比如不断读取用户输入直到输入 `quit`），**先判断条件再执行**。
- **`do-while`**：同样不知道次数，但要求**不管条件一开始成不成立，都至少先执行一次**（比如“先让用户输一次密码，不对再让他重输”），语法末尾的分号不能漏。

`break` 用来**立刻跳出整个当前循环**；`continue` 用来**跳过本轮剩下的代码，直接进入下一轮循环**。

### 3.2 完整示例与常见坑

文件名 `LoopDemo.java`：

```java
public class LoopDemo {
    public static void main(String[] args) {
        // 1. for 循环：计算 1 到 100 的和
        int sum = 0;
        for (int i = 1; i <= 100; i++) {
            sum += i;
        }
        System.out.println("1~100 的和 = " + sum);
        // 跳过 3 的倍数（continue）
        System.out.print("1~10 中不是 3 的倍数的数：");
        for (int i = 1; i <= 10; i++) {
            if (i % 3 == 0) {
                continue; // 跳过本次，直接执行 i++
            }
            System.out.print(i + " ");
        }
        System.out.println();
        // 2. while 循环：不断对折纸张厚度（0.1mm），问多少次后能超过珠峰高度 8848m
        double thickness = 0.1; // 单位毫米
        double target = 8848_000; // 8848 米换算成毫米
        int folds = 0;
        while (thickness <= target) {
            thickness *= 2;
            folds++;
        }
        System.out.println("对折 " + folds + " 次后厚度达到 " + (thickness / 1000) + " 米");
        // 3. do-while：哪怕初始值已满足退出条件，也会先跑一次
        int count = 5;
        do {
            System.out.println("do-while 至少执行这一次，count = " + count);
            count--;
        } while (count < 0);
        System.out.println("循环结束后 count = " + count);
        // 4. 标签 break / continue：跳出“外层循环”而不是只跳内层
        // 需求：在一个 3x4 的坐标网格里，找到第一个两坐标乘积为 6 的点并停止全部搜索
        outer:
        for (int row = 1; row <= 3; row++) {
            for (int col = 1; col <= 4; col++) {
                System.out.printf("检查 (%d,%d)  ", row, col);
                if (row * col == 6) {
                    System.out.println("\n找到目标坐标：" + row + "," + col);
                    break outer; // 直接跳出标签为 outer 的外层循环
                }
            }
            System.out.println();
        }
        // 标签 continue：跳过外层循环的当前轮次
        skipOuter:
        for (int r = 1; r <= 3; r++) {
            for (int c = 1; c <= 2; c++) {
                if (r == 2) {
                    continue skipOuter; // r==2 时内层还没走完就直接进入外层下一轮 r=3
                }
                System.out.printf("保留 (%d,%d)  ", r, c);
            }
        }
        System.out.println();
    }
}
```

预期输出：

```text
1~100 的和 = 5050
1~10 中不是 3 的倍数的数：1 2 4 5 7 8 10 
对折 24 次后厚度达到 1677.7216 米
do-while 至少执行这一次，count = 5
循环结束后 count = 4
检查 (1,1)  检查 (1,2)  检查 (1,3)  检查 (1,4)  检查 (2,1)  检查 (2,2)  检查 (2,3)  
找到目标坐标：2,3
保留 (1,1)  保留 (1,2)  保留 (3,1)  保留 (3,2)  
```

> **常见坑**：
> - **死循环**：`for (int i = 1; i <= 10; )` 忘了写 `i++`，条件永远成立，程序会永远卡住占满 CPU。另外循环条件如果包含浮点数累加判断（比如 `while (d != 1.0)`），由于浮点精度误差，`d` 可能永远精确不等于 `1.0`，条件判断浮点数应该用差的绝对值小于一个很小的数。
> - **循环变量作用域**：在 `for (int i = 0; ...)` 括号里声明的 `i`，出了大括号就不能访问了。如果循环结束后还要用到计数器，要在循环外面声明它。
> - **嵌套循环里 `break` 的误区**：不加标签的 `break` 只跳出**离它最近的那一层内层循环**，外层循环还会继续跑。想一次跳出多层，用上面演示的 `标签名:` + `break 标签名;`，它比到处设置标志位 `boolean found` 直观得多。

## 四、数组：批量数据的家 {#arrays}

### 4.1 是什么、声明与初始化、默认值

变量一次只能装一个值，而现实里我们经常要处理一批同类型的数据——比如全班 50 人的成绩、一年的 12 个月销售额。**数组（Array）是一种固定长度、连续存放同类型元素的容器**。

数组一旦创建，**长度（容量）就固定了，不能再扩容**。声明数组有两种写法，元素访问通过下标 `arr[下标]` 完成，**下标从 `0` 开始，到 `长度 - 1` 结束**。

创建出来的数组如果不手动赋值，每个元素会获得该类型的**默认值**（注意：数组元素有默认值，而方法里的普通局部变量没有！）：

| 元素类型 | 默认值 | 元素类型 | 默认值 |
| --- | --- | --- | --- |
| `byte`、`short`、`int` | `0` | `boolean` | `false` |
| `long` | `0L` | `char` | `\u0000`（空字符） |
| `float`、`double` | `0.0`、`0.0` | 引用类型（如 `String`） | `null`（空引用） |

### 4.2 数组遍历、越界与常见坑

- **获取长度**：`arr.length`（注意这是**属性**不是方法，后面没有括号，而字符串是 `str.length()`）。
- **普通 for 循环**：能拿到下标 `i`，适合需要知道位置或修改元素值的场景。
- **增强 for 循环（for-each）**：写法 `for (int n : arr)`，直接依次取出每个元素的值，不需要管下标，遍历代码更干净。但它拿不到当前下标，也不能直接改原数组里的元素值。

文件名 `ArrayDemo.java`：

```java
public class ArrayDemo {
    public static void main(String[] args) {
        // 方式一：指定长度创建，元素先都是默认值 0
        int[] scores = new int[5];
        scores[0] = 90;
        scores[1] = 85;
        System.out.println("数组长度：" + scores.length);
        System.out.println("未赋值的 scores[4] 默认值：" + scores[4]);
        // 方式二：创建时直接填好元素，长度由元素个数决定
        int[] nums = {5, 12, 7, 30, 18};
        // 普通 for 遍历：既能改元素也能用下标
        int max = nums[0];
        for (int i = 0; i < nums.length; i++) {
            if (nums[i] > max) {
                max = nums[i];
            }
        }
        System.out.println("最大值是：" + max);
        // 增强 for 遍历：语法简洁，取只读值首选
        int total = 0;
        for (int n : nums) {
            total += n;
        }
        System.out.println("总和是：" + total);
        // 演示直接 println 数组本身会打印出奇怪的地址串 [I@...，遍历用 Arrays.toString 更好看
        System.out.println("直接打印数组对象：" + nums);
        // 演示越界：故意放在 try-catch 里让程序继续往下跑（异常第 3 课详解）
        try {
            int bad = nums[nums.length]; // 合法下标是 0 ~ nums.length - 1
            System.out.println(bad);
        } catch (ArrayIndexOutOfBoundsException e) {
            System.out.println("成功捕获数组越界异常：" + e.getMessage());
        }
        // 引用类型数组默认全是 null
        String[] names = new String[3];
        System.out.println("names[0] 默认是 null：" + (names[0] == null));
    }
}
```

预期输出：

```text
数组长度：5
未赋值的 scores[4] 默认值：0
最大值是：30
总和是：72
直接打印数组对象：[I@776ec8df
成功捕获数组越界异常：Index 5 out of bounds for length 5
names[0] 默认是 null：true
```

（注：`[I@776ec8df` 里的哈希码在不同运行环境下可能不同，这是直接打印数组对象引用时的正常现象。）

> **常见坑**：
> 1. **下标从 1 开始想**：第 1 个元素是 `arr[0]`，最后一个元素是 `arr[arr.length - 1]`。循环写 `i <= arr.length` 必越界，正确写法永远是 `i < arr.length`。
> 2. **增强 for 想修改原数组**：`for (int n : nums) { n = 0; }` 只是把拷贝出来的临时变量 `n` 清零，`nums` 里的值**一点都没变**！改元素请用普通 `for` 配合 `nums[i] = ...`。
> 3. **`null` 数组与空数组不是一回事**：`int[] a = new int[0];` 是一个长度真的为 0 的空数组（`a.length` 等于 0）；而 `int[] b = null;` 意味着 `b` 根本没有指向任何数组，去访问 `b.length` 会抛出 `NullPointerException`（空指针异常）。

### 4.3 Arrays 工具类与二维数组

`java.util.Arrays` 是官方提供的数组工具箱，里面有现成的排序、查找、复制、比较、填充和格式化字符串方法。需要 `import java.util.Arrays;`。

- `Arrays.sort(arr)`：**原地**把数组排成升序（会直接修改原数组），没有返回值。
- `Arrays.toString(arr)`：把数组内容转成 `[1, 2, 3]` 这样好读的字符串。
- `Arrays.equals(a, b)`：比较两个数组**对应位置的内容**是否一样（`a == b` 只能判断是不是同一个数组对象）。
- `Arrays.copyOf(arr, newLen)`：复制出一个指定新长度的新数组，**原数组不变**。
- `Arrays.binarySearch(arr, key)`：在**已排序**的数组里用二分法快速查找下标，找不到返回负数。

**二维数组**可以理解为“数组的数组”——例如一个 3 行 4 列的表格。写法 `int[][] grid = new int[3][4];`，`grid.length` 是行数，`grid[0].length` 是第 0 行的列数。Java 还支持每一行列数不一样的“锯齿数组”。

文件名 `ArraysAndMatrixDemo.java`：

```java
import java.util.Arrays;
public class ArraysAndMatrixDemo {
    public static void main(String[] args) {
        int[] arr = {30, 10, 50, 20, 40};
        Arrays.sort(arr);
        System.out.println("排序后：" + Arrays.toString(arr));
        System.out.println("查找 20 的下标：" + Arrays.binarySearch(arr, 20));
        int[] copy = Arrays.copyOf(arr, 8); // 扩容式复制，多出的位置补默认值 0
        System.out.println("复制并扩长到 8：" + Arrays.toString(copy));
        int[] arr2 = {10, 20, 30, 40, 50};
        System.out.println("内容相等吗：" + Arrays.equals(arr, arr2)); // true
        System.out.println("引用相同吗：" + (arr == arr2));             // false
        // 二维数组：成绩表（3 名学生，每人 4 门课）
        int[][] grades = {
            {90, 85, 88, 92},
            {76, 80, 79, 81},
            {60, 70, 65, 75}
        };
        System.out.println("行数：" + grades.length + "，第 0 行列数：" + grades[0].length);
        for (int r = 0; r < grades.length; r++) {
            int rowSum = 0;
            for (int c = 0; c < grades[r].length; c++) {
                rowSum += grades[r][c];
            }
            System.out.printf("第 %d 名学生的平均分是 %.2f%n", r + 1, rowSum / (double) grades[r].length);
        }
    }
}
```

预期输出：

```text
排序后：[10, 20, 30, 40, 50]
查找 20 的下标：1
复制并扩长到 8：[10, 20, 30, 40, 50, 0, 0, 0]
内容相等吗：true
引用相同吗：false
行数：3，第 0 行列数：4
第 1 名学生的平均分是 88.75
第 2 名学生的平均分是 79.00
第 3 名学生的平均分是 67.50
```

## 五、方法：把代码封装成积木 {#methods}

### 5.1 方法定义、参数、返回值与重载

**方法（Method）**是一段有名字、可以被反复调用的代码块。我们已经写过的 `main` 就是特殊的方法，现在学着自己写普通方法。

定义方法的标准格式：

```java
修饰符 返回值类型 方法名(参数类型 参数名, ...) {
    // 方法体
    return 要返回的结果; // 如果返回值类型是 void，不需要 return 值
}
```

- **参数（形参）**：方法干活需要的原材料；调用时传进来的具体值叫“实参”。
- **返回值**：方法干完活交回的结果，调用处可以用变量接住它。**方法执行到 `return` 就会立刻退出**，后面的代码不会执行（`void` 方法也可以单独写一句 `return;` 提前结束）。
- **方法重载（Overload）**：在同一个类里，**方法名相同，但参数列表不同**（参数个数、参数类型或类型顺序不同）的多个方法。编译器会根据你调用时传的参数自动挑选匹配的那个。
  - 注意：**光靠返回值类型不同不算重载**！两个方法如果名字和参数列表完全一样，只是一个返回 `int` 一个返回 `double`，编译器无法区分，会报错。
- **可变参数（Varargs）**：参数类型后写三个点 `类型... 参数名`，允许调用时传 0 个、1 个或任意多个同类型参数，方法内部会把它当成**数组**来处理。它**必须是参数列表里的最后一个参数**，且一个方法最多只能有一个可变参数。

文件名 `MethodDemo.java`：

```java
public class MethodDemo {
    public static void main(String[] args) {
        // 调用普通方法
        int sum = add(10, 20);
        System.out.println("add(10, 20) = " + sum);
        // 调用重载方法：编译器按参数类型/个数自动匹配
        System.out.println("add(1.5, 2.5) = " + add(1.5, 2.5));
        System.out.println("add(1, 2, 3) = " + add(1, 2, 3));
        // 可变参数：不传、传 2 个、传 4 个都行
        System.out.println("maxAll() = " + maxAll());
        System.out.println("maxAll(7) = " + maxAll(7));
        System.out.println("maxAll(3, 9, 2, 8) = " + maxAll(3, 9, 2, 8));
        greet("小明", "晚上好");
    }
    // 重载 1：两个整数相加
    public static int add(int a, int b) return a + b; }
    // 重载 2：两个 double 小数相加
    public static double add(double a, double b) return a + b; }
    // 重载 3：三个整数相加
    public static int add(int a, int b, int c) return a + b + c; }
    // 可变参数：内部把它当 int[] 数组用
    public static int maxAll(int... numbers) {
        if (numbers.length == 0) {
            return Integer.MIN_VALUE;
        }
        int max = numbers[0];
        for (int n : numbers) {
            if (n > max) {
                max = n;
            }
        }
        return max;
    }
    // void 方法：只执行动作，不返回数据
    public static void greet(String name, String message) {
        System.out.println(name + "，" + message + "！");
    }
}
```

预期输出：

```text
add(10, 20) = 30
add(1.5, 2.5) = 4.0
add(1, 2, 3) = 6
maxAll() = -2147483648
maxAll(7) = 7
maxAll(3, 9, 2, 8) = 9
小明，晚上好！
```

### 5.2 方法签名（Method Signature）

以后我们会频繁看到“方法签名”这个词。在 Java 里，判断两个方法是否冲突、能否构成重载时，看的就是**方法签名 = 方法名 + 参数列表（参数类型、个数、顺序）**。

比如 `public static void say(String text)` 和 `public void say(String s)` 的方法签名是**一样的**（修饰符和形参名不算在签名里），如果写在同一个类里就会编译报错，提示“已在类中定义了方法”。

### 5.3 Java 值传递：彻底讲透“改字段 vs 重新赋值”

**Java 只有值传递（Pass by Value），没有引用传递！** 这句话的意思是：调用方法时，Java 会把实参变量的值**复制一份副本**传给形参。

- 如果实参是**基本类型**（如 `int`），副本就是数值本身，方法里改形参，外面的变量纹丝不动。
- 如果实参是**引用类型**（如对象、数组），副本里存的是**对象的内存地址引用**。这就会出现初学者最困惑的现象：
  - **在方法里用形参修改对象内部的字段（`ref.field = ...`）**：形参和外部变量指向**堆内存里的同一个对象**，所以外部对象的字段也跟着变了！
  - **在方法里把形参重新赋值指向一个新对象（`ref = new Person(...)`）**：只是让形参变量这个“遥控器”换指了另一台“电视机”，**外部变量手里的遥控器还在指原来的对象**，外部变量本身完全没有被改。

文件名 `PassByValueDemo.java`：

```java
public class PassByValueDemo {
    // 定义一个简单的学生类（static 内部类方便放在同一个文件里演示）
    static class Student {
        String name;
        int score;
        Student(String name, int score) {
            this.name = name;
            this.score = score;
        }
    }
    // 1. 修改基本类型副本：外部不变
    static void changeInt(int num) {
        num = 999;
        System.out.println("changeInt 内部 num = " + num);
    }
    // 2. 修改对象字段：形参和外部指向同一对象，外部跟着变
    static void changeScore(Student stu) {
        stu.score = 100; // 顺着地址找到同一个 Student 对象改字段
        System.out.println("changeScore 内部 stu.score = " + stu.score);
    }
    // 3. 给形参重新赋新对象：只改了形参自己的指向，外部变量指向不变！
    static void reassignStudent(Student stu) {
        stu = new Student("新同学", 60); // 形参变量换指向新对象
        System.out.println("reassignStudent 内部 stu.name = " + stu.name);
    }
    // 4. 先改原对象字段再重新赋值：原对象已改的字段保留，新对象带不出去
    static void modifyThenReassign(Student stu) {
        stu.score = 88; // 此时还没换指向，改的是外部那个对象！
        stu = new Student("另一位同学", 10);
        System.out.println("modifyThenReassign 内部最终 stu.score = " + stu.score);
    }
    public static void main(String[] args) {
        int number = 10;
        changeInt(number);
        System.out.println("main 中 number = " + number); // 10，没变
        Student s = new Student("小红", 70);
        changeScore(s);
        System.out.println("main 中小红的分数变为 = " + s.score); // 100，变了！
        reassignStudent(s);
        System.out.println("main 中 s 的姓名还是 = " + s.name); // 还是小红，没被换成新同学！
        modifyThenReassign(s);
        System.out.println("main 中小红的分数变为 = " + s.score); // 88，第 1 步改的还在
        System.out.println("main 中小红的姓名还是 = " + s.name); // 小红
    }
}
```

预期输出：

```text
changeInt 内部 num = 999
main 中 number = 10
changeScore 内部 stu.score = 100
main 中小红的分数变为 = 100
reassignStudent 内部 stu.name = 新同学
main 中 s 的姓名还是 = 小红
modifyThenReassign 内部最终 stu.score = 10
main 中小红的分数变为 = 88
main 中小红的姓名还是 = 小红
```

记住口诀：**“形参是一份新的变量，里面装的值（数值或引用地址）是复制来的”**。只要你在方法里写 `stu = ...`，改的就是形参这个盒子本身装的地址，外部盒子装什么跟你无关；而 `stu.score = ...` 没换地址，只是进了同一个房间挪家具。

> **常见坑**：以为在 `swap(Student a, Student b)` 方法里写 `Student temp = a; a = b; b = temp;` 就能交换 main 里的两个对象——结果 main 里两个变量完全没变。原因就是 `a = b` 只是在交换形参的指向，外部变量地址没变。想交换外部内容，可以让它们交换字段值，或者在 main 里用返回值返回处理后的对象。

## 六、String 字符串：不可变性、常用 API 与常量池 {#string}

### 6.1 String 不可变性及原因

**`String` 是引用类型**（首字母大写），但它不需要 `new` 就能直接写 `"abc"`。它最重要的特性是**不可变性（Immutable）**：一个 String 对象一旦被创建，它内部的字符内容**永远不会被修改**。

我们常用的 `replace`、`toUpperCase`、`substring`、`concat` 这些方法，名字听起来像在“改字符串”，实际上它们**每次都会返回一个全新的 String 对象**，原来的字符串原封不动！如果你不接住返回值（不赋值给变量），操作就等于白做了。

为什么 Java 要把 String 设计成不可变的？

1. **安全**：Java 的包名、文件路径、URL、网络连接参数、密码配置都用字符串表示。如果字符串能被别的代码偷偷改掉（比如传给 `open("/safe/path")` 途中被别人改成了 `"/etc/passwd"`），系统就会出严重安全漏洞。
2. **字符串常量池复用（省内存）**：因为字符串不会被改，多个变量才能放心共享同一个 `"hello"` 对象而互不干扰。
3. **线程安全**：多个人同时读同一个字符串永远不会读到被改坏的中间状态，不需要加锁。
4. **哈希值缓存加速**：`hashCode` 只需要第一次算完后缓存在对象里，之后放 HashMap 里直接取，速度极快（第 3 课的 HashMap 会用到）。

### 6.2 String 常用 API 速查表

| 方法签名 | 作用与返回值 | 易错提醒 |
| --- | --- | --- |
| `str.length()` | 返回字符个数（`int`） | 是方法不是属性；与数组的 `arr.length` 写法不同 |
| `str.charAt(int index)` | 取指定下标的 `char` 字符 | 下标同样从 0 开始，越界抛 `StringIndexOutOfBoundsException` |
| `str.substring(int begin)` | 截取从 `begin` 到结尾的子串 | 返回新对象 |
| `str.substring(int begin, int end)` | 截取 `[begin, end)` 区间的子串 | **含头不含尾**：`end` 位置本身的字符不包含在内 |
| `str.contains(CharSequence s)` | 判断是否包含子串，返回 `boolean` | 区分大小写 |
| `str.indexOf(String s)` | 返回子串第一次出现的下标 | **找不到返回 `-1`**（判断包含也可用 `indexOf(s) != -1`） |
| `str.split(String regex)` | 按分隔符切分成 `String[]` 数组 | **参数是正则表达式**！`.`、`*`、`+`、`|` 等符号有特殊含义 |
| `str.replace(CharSequence old, CharSequence new)` | 替换所有匹配的内容，返回新字符串 | 这里参数是**普通字面文本**，不走正则 |
| `String.join(CharSequence delimiter, ...)` | 把多个字符串用分隔符拼成一个串（静态方法） | 可传多个参数或一个 `Iterable`（如 List） |
| `str.trim()` / `str.isEmpty()` | 去掉首尾空白 / 判断长度是否为 0 | `""` 是空串（`isEmpty` 为 true），`" "` 含空格时 `isEmpty` 是 false，要先用 `isBlank()` 或 `trim()` |

### 6.3 完整代码：API 用法与 split 大坑

文件名 `StringApiDemo.java`：

```java
import java.util.Arrays;
public class StringApiDemo {
    public static void main(String[] args) {
        String text = "Hello Java";
        System.out.println("长度 length()：" + text.length());        // 10
        System.out.println("下标 0 字符：" + text.charAt(0));          // H
        System.out.println("substring(6)：" + text.substring(6));      // Java
        System.out.println("substring(0, 5)：" + text.substring(0, 5)); // Hello（不含下标 5）
        System.out.println("contains(\"Java\")：" + text.contains("Java"));
        System.out.println("indexOf(\"xyz\")：" + text.indexOf("xyz")); // 找不到是 -1
        // 不可变性演示：原字符串不变，接住返回值才生效
        String lower = text.toLowerCase();
        text.replace("Java", "Python");
        System.out.println("没接返回值的 replace 之后 text 还是：" + text);
        System.out.println("接了返回值的 lower 是：" + lower);
        text = text.replace("Java", "Python"); // 重新赋值给变量
        System.out.println("重新赋值后 text 变成：" + text);
        // split 普通分隔符用法
        String csv = "张三,李四,王五";
        String[] names = csv.split(",");
        System.out.println("split 结果：" + Arrays.toString(names));
        // join 反向拼接
        String joined = String.join(" | ", names);
        System.out.println("join 结果：" + joined);
        // 大坑：split(".") 会把字符串切得连渣都不剩（因为 "." 在正则里代表“任意字符”）
        String fileName = "report.final.txt";
        System.out.println("错误的 split(点) 结果长度：" + fileName.split(".").length);
        System.out.println("正确的 split(双反斜杠点)：" + Arrays.toString(fileName.split("\\.")));
        // 空字符串与空白字符串的区别
        String blank = "   ";
        System.out.println("blank.isEmpty() = " + blank.isEmpty());   // false，里面有 3 个空格
        System.out.println("blank.isBlank() = " + blank.isBlank());   // true，JDK 11+ 更推荐
    }
}
```

预期输出：

```text
长度 length()：10
下标 0 字符：H
substring(6)：Java
substring(0, 5)：Hello
contains("Java")：true
indexOf("xyz")：-1
没接返回值的 replace 之后 text 还是：Hello Java
接了返回值的 lower 是：hello java
重新赋值后 text 变成：Hello Python
split 结果：[张三, 李四, 王五]
join 结果：张三 | 李四 | 王五
错误的 split(点) 结果长度：0
正确的 split(双反斜杠点)：[report, final, txt]
blank.isEmpty() = false
blank.isBlank() = true
```

> **常见坑**：Java 代码里写 `"\\."` 时，双引号里有两个反斜杠——因为第一个 `\` 是用来转义第二个反斜杠本身的，传给 `split` 方法的真实字符串其实是 `\.`，而正则引擎看到 `\.` 才知道“我要匹配的是真的点号而不是任意字符”。

### 6.4 StringBuilder：循环拼接的性能救星

平时写两三句字符串相加（`String s = "a" + "b";`），用 `+` 完全没问题，编译器会帮你优化。但如果在**循环里反复 `s += i`**，会发生什么？

因为 String 不可变，每一次 `s += ...` 都会新建一个 StringBuilder 对象拼好，再生成一个**全新的 String 对象**赋给 `s`，上一轮创建的对象还没用完就成了垃圾等待回收。循环 10 万次就会白白制造 10 万个中间对象，非常浪费内存和时间。

**`StringBuilder` 是可变的字符串拼接器**：它内部维护一个可以自动扩容的字符数组，调用 `append` 方法时**直接在原来的对象身上追加内容**，不创建新 String，最后全部拼完只调用一次 `.toString()` 即可。

文件名 `StringBuilderDemo.java`：

```java
public class StringBuilderDemo {
    public static void main(String[] args) {
        // 直观用法演示
        StringBuilder sb = new StringBuilder();
        sb.append("订单号：").append(2026001).append("\n");
        sb.append("金额：").append(99.5);
        sb.insert(0, "【重要】"); // 在指定位置插入
        System.out.println("拼接结果：");
        System.out.println(sb.toString());
        // 性能对比：循环 50000 次拼接字符串
        int count = 50_000;
        long start1 = System.currentTimeMillis();
        String s1 = "";
        for (int i = 0; i < count; i++) {
            s1 += "a"; // 每次循环都在创建新 String 对象
        }
        long end1 = System.currentTimeMillis();
        long start2 = System.currentTimeMillis();
        StringBuilder sb2 = new StringBuilder(count); // 还能预先指定容量减少扩容次数
        for (int i = 0; i < count; i++) {
            sb2.append("a"); // 在原对象上直接追加，耗时极短
        }
        String s2 = sb2.toString();
        long end2 = System.currentTimeMillis();
        System.out.println("两种方式长度一致吗：" + (s1.length() == s2.length()));
        System.out.println("String + 循环耗时（毫秒）：" + (end1 - start1));
        System.out.println("StringBuilder 耗时（毫秒）：" + (end2 - start2));
    }
}
```

预期输出（**耗时数值随电脑性能波动很大，下面只是参考量级**，你会看到 StringBuilder 通常快几十到几百倍）：

```text
拼接结果：
【重要】订单号：2026001
金额：99.5
两种方式长度一致吗：true
String + 循环耗时（毫秒）：约几百到上千毫秒
StringBuilder 耗时（毫秒）：通常只有几毫秒到几十毫秒
```

> 补充：另一个类叫 `StringBuffer`，它和 `StringBuilder` 方法几乎一样，只是每个方法都加了 `synchronized` 线程锁（早期为了多线程安全）。单线程日常开发一律用 `StringBuilder`；多线程下简单拼接通常各自建局部 `StringBuilder` 比抢着用一把锁更高效。

### 6.5 字符串常量池与 == 大坑（完整代码）

Java 为了节省内存，在内存里维护了一块特殊的区域叫**字符串常量池（String Pool，位于堆内存中）**：

- 当你用**字面量**写 `String a = "java";` 时，JVM 先去常量池里找有没有 `"java"`。有就直接复用它的地址，没有就创建一份放进池里。所以多个字面量赋值的变量会指向**同一个对象**，`==` 碰巧返回 `true`。
- 当你用 **`new String("java")`** 时，JVM 会**绕过复用规则，强制在常量池外的堆空间新分配一块内存**，哪怕内容一模一样。两个 `new String("java")` 地址必定不同，`==` 必定为 `false`。
- **编译期常量折叠**：`"he" + "llo"` 这种两边都是字面量的拼接，编译器在编译时就帮你算好了是 `"hello"`，放进了常量池；但如果参与拼接的变量**不是 `final` 常量**，拼接发生在运行期，结果就是一个**新的堆对象**，不进常量池（除非手动调用 `.intern()` 主动放进池里）。
- **运行时 `==` 和 `equals` 陷阱**：用 `==` 比较字符串内容，平时字面量测试全对，一旦代码换成用户输入或接口返回的字符串，就莫名其妙全是 `false`。这就是为什么必须从第一天起只用 `equals` 判字符串内容。

文件名 `StringPoolDemo.java`：

```java
public class StringPoolDemo {
    public static void main(String[] args) {
        String a = "hello";
        String b = "hello";              // 直接复用常量池里的 hello
        String c = new String("hello");  // 强制在堆上新 new 一个对象
        System.out.println("a == b（字面量复用池）：" + (a == b));        // true
        System.out.println("a == c（new 新对象）：" + (a == c));          // false
        System.out.println("a.equals(c)（比内容）：" + a.equals(c));     // true
        String part1 = "he";
        String part2 = "llo";
        String concat = part1 + part2;   // part1/part2 是普通变量，运行期拼接生成新对象
        String fold = "he" + "llo";      // 编译期常量折叠，直接等于字面量 "hello"
        System.out.println("变量拼接 == 字面量：" + (concat == a));       // false
        System.out.println("字面量拼接 == 字面量：" + (fold == a));      // true
        System.out.println("intern() 主动入池后比较：" + (concat.intern() == a)); // true
        // 经典坑：从外部“动态”构造出来的字符串（模拟用户输入）
        StringBuilder userInput = new StringBuilder("ja");
        userInput.append("va");
        String input = userInput.toString(); // 新堆对象，不在常量池
        if (input == "java") {
            System.out.println("用 == 判断：通过"); // 不会进来！
        } else {
            System.out.println("用 == 判断：内容明明是 java 却判断不相等（Bug 出现了）");
        }
        if ("java".equals(input)) { // 正确做法，且把字面量放前面更安全
            System.out.println("用 equals 判断：正确通过");
        }
        // 进阶小坑：对 null 调用 equals 会报 NullPointerException
        String maybeNull = null;
        System.out.println("字面量在前对 null 调 equals 安全吗：" + "java".equals(maybeNull)); // 输出 false，不报错
    }
}
```

预期输出：

```text
a == b（字面量复用池）：true
a == c（new 新对象）：false
a.equals(c)（比内容）：true
变量拼接 == 字面量：false
字面量拼接 == 字面量：true
intern() 主动入池后比较：true
用 == 判断：内容明明是 java 却判断不相等（Bug 出现了）
用 equals 判断：正确通过
字面量在前对 null 调 equals 安全吗：false
```

## 七、Scanner 键盘输入与格式化输出 {#io-scanner}

### 7.1 用 Scanner 接收用户输入

到现在为止程序里的数据都是写死的。要让程序“能交互”（打开网页或软件能输入东西，背后就是这个原理的雏形），控制台程序可以用 `java.util.Scanner` 从键盘读取输入。

使用步骤：`import java.util.Scanner;` → 创建 `Scanner sc = new Scanner(System.in);` → 用 `sc.nextLine()`、`sc.nextInt()` 等方法读取 → 用完调用 `sc.close()` 释放资源。

### 7.2 nextInt 与 nextLine 的经典冲突坑

`Scanner` 最让人抓狂的新手坑是：**先用 `nextInt()` 读了整数，紧接着用 `nextLine()` 读字符串，结果 `nextLine()` 像没等你输入一样直接跳过了！**

原因：`System.in` 是一个先进先出的字节管道（缓冲区）。你敲 `18` 然后按回车，管道里其实进来了三个字符：`'1'`、`'8'` 和换行符 `\n`。`nextInt()` **只把数字 `'1'` 和 `'8'` 拿走了，把换行符 `\n` 留在了管道里**；紧接着 `nextLine()` 的职责是“读取到下一个换行符为止的一整行”，它一看管道里第一个就是上次剩下的 `\n`，立刻把这行（一个空串）读走了——于是根本没轮到你打字。

**最稳妥的解决办法**：整数、小数等输入也统一用 `nextLine()` 读成字符串，再手动转成数字（`Integer.parseInt(str)`、`Double.parseDouble(str)`）。这样每一行输入都被干干净净读完，还能顺手用 try-catch 处理用户乱输入字母导致的格式错误。若坚持用 `nextInt()`，则在它后面紧跟一句多余的 `sc.nextLine();` 把残留的换行符吃掉。

### 7.3 完整示例与 printf 格式化输出

运行下面代码后，终端会停下来等你打字。请依次输入：一行带空格的全名（如 `Zhang San`）、一个整数年龄、一个小数身高（如 `1.72`）。

文件名 `ScannerFormatDemo.java`：

```java
import java.util.Scanner;
public class ScannerFormatDemo {
    public static void main(String[] args) {
        Scanner scanner = new Scanner(System.in);
        System.out.print("请输入姓名（可以带空格）：");
        String name = scanner.nextLine(); // 读一整行（包括空格，直到回车）
        System.out.print("请输入年龄：");
        String ageLine = scanner.nextLine(); // 也用 nextLine 读，避免换行残留
        int age = Integer.parseInt(ageLine.trim()); // 去掉首尾空格后把字符串解析成 int
        System.out.print("请输入身高（米，如 1.72）：");
        double height = Double.parseDouble(scanner.nextLine().trim());
        // printf 格式化输出：第一个参数是格式模板，后面按顺序填值
        // %s 字符串，%d 整数，%.2f 保留两位小数的浮点数，%n 跨平台换行符
        System.out.printf("你好，%s！你今年 %d 岁，身高 %.2f 米。%n", name, age, height);
        // 对齐与补零演示
        System.out.printf("编号：%05d%n", 42);               // 不足 5 位前面补 0
        System.out.printf("%-8s|%8s%n", "语文", "数学");      // - 表示左对齐占 8 位，无 - 默认右对齐
        System.out.printf("%-8d|%8.1f%n", 92, 88.5);
        // 注意：Scanner 关闭了，System.in 这个输入流也会被一起关掉。
        // 如果后面整个程序都不再读键盘输入，放在最后关闭它是好习惯（第 3 课会学自动关闭写法）。
        scanner.close();
    }
}
```

输入示例与预期输出（`请输入...` 后面是你打字输入的内容）：

```text
请输入姓名（可以带空格）：Zhang San
请输入年龄：18
请输入身高（米，如 1.72）：1.72
你好，Zhang San！你今年 18 岁，身高 1.72 米。
编号：00042
语文      |      数学
92      |    88.5
```

> **常见坑**：
> - `next()` 与 `nextLine()` 的区别：`next()` 只读到**空格或 Tab** 就停（输入 `Zhang San` 只会拿到 `Zhang`），而 `nextLine()` 会把整行空格一起收下。输入人名、地址等短语时用 `nextLine()`。
> - 把 `Integer.parseInt` 的结果直接放进算术运算前没做检查：如果用户输入了 `"abc"` 或 `"3.5"`，程序会抛 `NumberFormatException`。第 3 课我们学完异常处理后，就能写出“输错格式也不崩溃，提示重新输入”的健壮程序。

## 八、本课小结与下一课预告 {#summary}

这一课信息量很大，但每一块都是你以后每天都要写的代码基本功：

- **流程控制**：`if/else` 条件顺序注意包含关系，养成加 `{}` 的习惯；`switch` 优先用箭头 `->` 避免穿透；循环分清 `for`（次数明确）、`while`（条件驱动）、`do-while`（至少一次）；多层循环跳出用 `标签:`。
- **数组**：长度固定、下标从 0 开始、访问用 `arr.length`；打印数组内容用 `Arrays.toString`，比较内容用 `Arrays.equals`；改元素用普通 `for`，读值用增强 `for`。
- **方法**：方法签名由“方法名 + 参数列表”决定，重载看参数列表，可变参数 `类型...` 必须放最后；Java **只有值传递**——改对象字段外部跟着变，给形参重新赋新对象外部不变。
- **字符串**：String 不可变，所有修改方法都要接返回值；`substring` 含头不含尾，`split` 参数是正则，比较内容永远用 `.equals`；循环大量拼接用 `StringBuilder`。
- **输入输出**：`Scanner` 混用 `nextInt` 和 `nextLine` 会吃掉下一行，统一 `nextLine()` 再解析最安全；`printf` 用 `%s`/`%d`/`%.2f` 排版对齐。

下一课 [第 3 课：面向对象、集合入门与异常](/java/start-class-exception)，我们会带你从“面向过程写步骤”跨入“面向对象设计程序”，并做出一个真正完整的学生成绩管理系统。

## 九、动手练习 {#practice}

1. **练习 1：质数判断与区间输出** —— 编写一个方法 `isPrime(int n)` 判断一个整数是否为质数（只能被 1 和它本身整除，注意 `n <= 1` 直接返回 false），并在 `main` 中输出 100 以内的所有质数。
2. **练习 2：字符串反转与回文判断** —— 编写方法 `isPalindrome(String s)` 判断一个字符串是否正着读和反着读一样（例如 `"level"`、`"上海自来水来自海上"`）。分别尝试用 `charAt` 首尾对比和 `StringBuilder.reverse()` 两种思路实现。
3. **练习 3：找数组第二大值** —— 给定数组 `int[] arr = {12, 35, 1, 10, 34, 35};`，编写方法返回数组中第二大的值（注意示例里有重复的最大值 35，第二大值应该是 **34** 而不是 35）。
4. **练习 4：值传递预测题** —— 先不要运行，在纸上写下代码 `StringBuilder sb = new StringBuilder("A"); change(sb);` 调用以下两个方法后 `sb.toString()` 分别是什么：`static void change(StringBuilder sb) { sb.append("B"); sb = new StringBuilder("C"); }`。然后上机验证结果。
5. **练习 5：迷你菜单计算器** —— 用 `Scanner` 读取用户选择的功能编号（`1` 加法、`2` 减法、`3` 退出）和两个数字，用箭头 `switch` 计算并格式化输出两位小数结果，选择 `3` 时结束循环（用 `while` + `break`）。

<details>
<summary>参考思路（点击展开）</summary>

1. 从 `2` 循环到 `n - 1`（想快一点可以只循环到 `n / 2` 或 `Math.sqrt(n)`），只要发现 `n % i == 0` 就立刻 `return false`，循环结束都没发现才 `return true`。外层在 `main` 里循环 `2~100` 筛选。
2. 首尾对比法：初始化 `left = 0`，`right = s.length() - 1`，当 `left < right` 时比较 `s.charAt(left)` 和 `s.charAt(right)`，不等返回 false，否则各向中间走一步；reverse 法：`new StringBuilder(s).reverse().toString().equals(s)`。
3. 初始化 `max = Integer.MIN_VALUE` 和 `second = Integer.MIN_VALUE`。遍历每个数 `n`：如果 `n > max`，让 `second = max`，再让 `max = n`；否则如果 `n > second && n != max`，只更新 `second = n`。加上 `n != max` 这个条件就能跳过重复的 35。
4. 结果都是 **`AB`**。`sb.append("B")` 修改的是原本那个 StringBuilder 对象（外部变量也指它），而 `sb = new StringBuilder("C")` 只是把形参指向了新对象 `"C"`，并没有改掉外部变量指向的原对象。
5. 用 `while (true)` 包循环，先 `nextLine` 读选项，在箭头 switch 里分支处理，`case "3"` 里打印再见并执行 `break;`（跳出 while）。注意箭头 switch 代码块里写 `break` 跳出外层循环是合法的。

</details>
