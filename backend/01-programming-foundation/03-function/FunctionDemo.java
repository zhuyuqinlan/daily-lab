/**
 * 03 - 函数（方法）
 *
 * <p>本类演示并要求掌握以下知识点：
 * <ol>
 *   <li>方法定义与调用：无参无返回值、有参无返回值、有参有返回值，方法调用与执行流程</li>
 *   <li>参数传递：基本类型传“值的副本”，引用类型传“引用的副本”（Java 只有值传递）</li>
 *   <li>方法重载：同名方法不同参数列表（类型、数量、顺序），与返回值类型无关</li>
 *   <li>可变参数（Varargs）：本质是数组，必须是参数列表的最后一项</li>
 *   <li>方法作用域：局部变量的块级作用域、方法参数的作用域</li>
 *   <li>静态方法与实例方法的区别（了解即可）</li>
 *   <li>异常情况：参数校验（空值、非法参数）、异常沿调用栈传播、StackOverflowError</li>
 * </ol>
 *
 * <p>运行方式（默认包，无第三方依赖）：
 * <pre>
 *   javac FunctionDemo.java && java FunctionDemo
 * </pre>
 */
public class FunctionDemo {

    /** 测试用例通过计数（用于汇总测试结果） */
    private static int passedCount = 0;
    private static int totalCount = 0;

    /** 无终止递归的压栈层数（演示调用栈溢出时记录实际深度） */
    private static int callDepth = 0;

    /** 演示结果：StackOverflowError 是否被成功捕获（供测试用例断言） */
    private static boolean stackOverflowCaught = false;

    /** 演示结果：调用栈溢出时的递归深度（供测试用例断言） */
    private static int stackOverflowDepth = 0;

    public static void main(String[] args) {
        System.out.println("========== 1. 方法定义与调用 ==========");
        demonstrateMethodDefinition();

        System.out.println("\n========== 2. 方法调用与执行流程 ==========");
        demonstrateCallFlow();

        System.out.println("\n========== 3. 基本类型参数传递 ==========");
        demonstratePrimitivePassing();

        System.out.println("\n========== 4. 引用类型参数传递 ==========");
        demonstrateReferencePassing();

        System.out.println("\n========== 5. 方法重载 ==========");
        demonstrateOverloading();

        System.out.println("\n========== 6. 可变参数（Varargs） ==========");
        demonstrateVarargs();

        System.out.println("\n========== 7. 变量作用域 ==========");
        demonstrateScope();

        System.out.println("\n========== 8. 静态方法与实例方法 ==========");
        demonstrateStaticVsInstance();

        System.out.println("\n========== 9. 参数校验与异常处理 ==========");
        demonstrateValidationAndExceptions();

        System.out.println("\n========== 10. 方法调用栈溢出 ==========");
        demonstrateStackOverflow();

        System.out.println("\n========== 11. 测试用例 ==========");
        runTests();
    }

    // ==================== 1. 方法定义与调用 ====================

    /**
     * Java 中的方法必须定义在类里，不能独立存在。
     * 方法的两个核心要素：参数列表（输入）与返回值（输出），
     * 方法名 + 参数列表合称“方法签名”，编译器靠它区分不同的方法。
     */
    private static void demonstrateMethodDefinition() {
        // 1.1 无参无返回值方法：只执行动作，不需要输入，也不产出结果
        printBanner();

        // 1.2 有参有返回值方法：传入名字，返回拼接好的问候语
        System.out.println(greet("小明"));

        // 1.3 有参无返回值方法：自己完成打印，调用方拿不到数据
        printSum(3, 5);

        // 1.4 有参有返回值方法：返回值可以赋给变量，也可以直接参与表达式
        int sum = add(12, 30);
        System.out.println("add(12, 30) 的返回值 = " + sum);
        System.out.println("add(1, 2) + add(3, 4) = " + (add(1, 2) + add(3, 4)));

        System.out.println("maxOfThree(3, 9, 6) = " + maxOfThree(3, 9, 6));
        System.out.println("100 摄氏度 = " + celsiusToFahrenheit(100) + " 华氏度");
    }

    /** 无参无返回值方法：打印横幅。 */
    private static void printBanner() {
        System.out.println("+----------------------------+");
        System.out.println("|    Java 方法（函数）演示    |");
        System.out.println("+----------------------------+");
    }

    /**
     * 有参有返回值方法：拼接问候语并返回，
     * 由调用方决定如何使用结果（打印、存储、再加工）。
     */
    private static String greet(String name) {
        return "你好, " + name + "! 欢迎学习 Java 方法。";
    }

    /** 有参无返回值方法：只负责打印两数之和。 */
    private static void printSum(int a, int b) {
        System.out.println(a + " + " + b + " = " + (a + b));
    }

    /** 有参有返回值方法：返回两数之和，把结果交还给调用方。 */
    private static int add(int a, int b) {
        return a + b;
    }

    /** 有参有返回值方法：返回三个数中的最大值。 */
    private static int maxOfThree(int a, int b, int c) {
        int max = a;
        if (b > max) {
            max = b;
        }
        if (c > max) {
            max = c;
        }
        return max;
    }

    /** 摄氏度转华氏度：演示 double 参数与 double 返回值。 */
    private static double celsiusToFahrenheit(double celsius) {
        return celsius * 9 / 5 + 32;
    }

    // ==================== 2. 方法调用与执行流程 ====================

    /**
     * 方法调用像“栈”一样进出：调用者暂停在调用处，被调方法执行完毕后
     * 携带返回值回到调用处继续。嵌套调用时后调用的方法先返回（后进先出）。
     */
    private static void demonstrateCallFlow() {
        System.out.println("-- 调用链：main -> outer -> inner --");
        System.out.println("[main] 即将调用 outerMethod()");
        outerMethod();
        System.out.println("[main] outerMethod() 已返回，main 继续");
    }

    /** 中间层方法：演示“进入 - 调用别人 - 等对方返回 - 自己再返回”。 */
    private static void outerMethod() {
        System.out.println("  [outer] 进入 outerMethod()，即将调用 innerMethod()");
        innerMethod();
        System.out.println("  [outer] innerMethod() 已返回，outerMethod() 即将结束");
    }

    /** 最内层方法：调用栈的最深处，执行完立即逐层返回。 */
    private static void innerMethod() {
        System.out.println("    [inner] 进入 innerMethod()（调用栈最深处，无更多嵌套）");
    }

    // ==================== 3. 基本类型参数传递 ====================

    /**
     * 基本类型（byte/short/int/long/float/double/char/boolean）传参时，
     * 传递的是“值的副本”：方法内怎么改副本，都影响不到调用方的原变量。
     */
    private static void demonstratePrimitivePassing() {
        int original = 10;
        System.out.println("调用前 original = " + original);
        tryChangePrimitive(original);
        System.out.println("调用后 original = " + original
                + "（未被改变：方法内改的只是副本）");

        double price = 19.9;
        addTax(price);
        System.out.println("调用后 price = " + price + "（double 同样不受影响）");
    }

    /** 尝试修改基本类型参数：实际只修改了副本。 */
    private static void tryChangePrimitive(int value) {
        System.out.println("  [方法内] 修改前 value = " + value);
        value = 999;
        System.out.println("  [方法内] 修改后 value = " + value);
    }

    /** 对 double 参数“加税”：同样只作用于副本。 */
    private static void addTax(double price) {
        price = price * 1.13;
        System.out.println("  [方法内] 加税后 price = " + price);
    }

    /** 无副作用版本的 +1：测试用例用它验证基本类型传参不影响原变量。 */
    private static int bump(int value) {
        value++;
        return value;
    }

    // ==================== 4. 引用类型参数传递 ====================

    /**
     * 引用类型（数组、对象）传参时，复制的是“引用的值”（即对象地址的副本）：
     * - 通过引用修改对象内容（array[0] = x、p.x = y）→ 调用方可见；
     * - 给参数重新赋值（array = new int[]{...}）→ 只改了副本指向，调用方不可见；
     * - String 等不可变类型的任何“修改”都会产生新对象，对调用方无效。
     * 结论：Java 只有值传递，没有引用传递（C++ 的 & 那种）。
     */
    private static void demonstrateReferencePassing() {
        // 4.1 通过引用修改对象内容：影响调用方
        int[] numbers = {1, 2, 3};
        System.out.println("修改前 numbers[0] = " + numbers[0]);
        modifyArrayElement(numbers);
        System.out.println("修改后 numbers[0] = " + numbers[0]
                + "（通过引用修改对象内容，调用方可见）");

        // 4.2 在方法内给参数重新赋值：不影响调用方
        int[] other = {1, 2, 3};
        reassignArray(other);
        System.out.println("重新赋值后 other[0] = " + other[0]
                + "（引用的重新指向只作用于副本，调用方不可见）");

        // 4.3 自定义对象同理
        Point p = new Point(3, 4);
        System.out.println("移动前 p = " + p);
        movePointToOrigin(p);
        System.out.println("移动后 p = " + p + "（对象字段被修改，调用方可见）");

        // 4.4 不可变类型：String
        String text = "hello";
        makeStringUpperCase(text);
        System.out.println("方法处理后 text = " + text
                + "（String 不可变，方法内的“修改”对调用方无效）");

        System.out.println("结论：Java 只有值传递——基本类型复制值本身，引用类型复制引用的值。");
    }

    /** 通过引用修改数组元素：影响调用方的原数组。 */
    private static void modifyArrayElement(int[] array) {
        array[0] = 99;
    }

    /** 给引用参数重新赋值：副本引用改指向新数组，调用方无感知。 */
    private static void reassignArray(int[] array) {
        array = new int[]{-1, -1, -1};
        array[0] = 99;   // 只改到新数组上
    }

    /** 通过引用修改对象字段：影响调用方的原对象。 */
    private static void movePointToOrigin(Point p) {
        p.x = 0;
        p.y = 0;
    }

    /** 对不可变的 String 做“修改”：产生新对象，原字符串不受影响。 */
    private static void makeStringUpperCase(String text) {
        text = text.toUpperCase();
    }

    // ==================== 5. 方法重载 ====================

    /**
     * 方法重载（Overload）：同一个类中方法名相同、参数列表不同（类型、数量、顺序）。
     * 编译器在编译期根据实参的静态类型选择最匹配的版本（静态分派）。
     *
     * <p>注意：
     * <ul>
     *   <li>仅返回值类型不同不构成重载，会导致编译错误；</li>
     *   <li>实参类型不完全匹配时，会先尝试自动类型提升（int -> double）；</li>
     *   <li>重载（Overload）与重写（Override）的区别：重载发生在同一个类中、
     *       参数列表必须不同；重写发生在继承关系中，子类重新实现父类的
     *       同名同参方法（属于后续 OOP 主题，此处了解即可）。</li>
     * </ul>
     */
    private static void demonstrateOverloading() {
        System.out.println("add(1, 2) = " + add(1, 2) + "          -> 匹配 (int, int)");
        System.out.println("add(1.5, 2.5) = " + add(1.5, 2.5) + "        -> 匹配 (double, double)");
        System.out.println("add(1, 2.5) = " + add(1, 2.5) + "          -> int 自动提升为 double");
        System.out.println("add(1, 2, 3) = " + add(1, 2, 3) + "          -> 匹配 (int, int, int)");
        System.out.println("repeat(\"ab\", 3) = " + repeat("ab", 3) + "      -> 匹配 (String, int)");
        System.out.println("repeat(3, \"ab\") = " + repeat(3, "ab") + "      -> 参数顺序不同，同样构成重载");

        // 下面的声明不构成重载（仅返回值类型不同），放开会导致编译错误：
        // private static double add(int a, int b) { return a + b; }
    }

    /** 重载版本一：double 参数（与 add(int, int) 参数类型不同）。 */
    private static double add(double a, double b) {
        return a + b;
    }

    /** 重载版本二：三个 int 参数（参数数量不同）。 */
    private static int add(int a, int b, int c) {
        return a + b + c;
    }

    /** 重载版本三：(String, int) 参数顺序。 */
    private static String repeat(String text, int times) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < times; i++) {
            sb.append(text);
        }
        return sb.toString();
    }

    /** 重载版本四：(int, String) 参数顺序不同，内部复用版本三。 */
    private static String repeat(int times, String text) {
        return repeat(text, times);
    }

    // ==================== 6. 可变参数（Varargs） ====================

    /**
     * 可变参数的使用规则和限制：
     * <ol>
     *   <li>一个方法最多只能有一个可变参数；</li>
     *   <li>可变参数必须位于参数列表的最后；</li>
     *   <li>可变参数本质上是数组（int... 等价于 int[]），可以直接传入数组；</li>
     *   <li>调用时可传 0 个、1 个或任意多个实参，也可能被显式传入 null，遍历前应判空；</li>
     *   <li>与重载共存时，固定参数版本优先于可变参数版本被匹配，
     *       例如优先调用 printInfo(String) 而不是 printInfo(String, int...)。</li>
     * </ol>
     */
    private static void demonstrateVarargs() {
        System.out.println("sum() = " + sum() + "（0 个参数）");
        System.out.println("sum(5) = " + sum(5) + "（1 个参数）");
        System.out.println("sum(1, 2, 3, 4) = " + sum(1, 2, 3, 4) + "（多个参数）");

        int[] nums = {1, 2, 3};
        System.out.println("sum(数组) = " + sum(nums) + "（可直接传入数组）");

        System.out.println("join(\",\", \"a\", \"b\", \"c\") = " + join(",", "a", "b", "c"));
        System.out.println("join(\"-\") = \"" + join("-") + "\"（0 个内容）");
        System.out.println("join(\",\", 数组) = " + join(",", new String[]{"x", "y"}));
    }

    /**
     * 可变参数求和：int... 本质上是 int[]，支持 0 个到任意多个参数。
     * 可变参数可能被调用方显式传入 null，遍历前判空。
     */
    private static int sum(int... numbers) {
        if (numbers == null) {
            return 0;
        }
        int total = 0;
        for (int n : numbers) {
            total += n;
        }
        return total;
    }

    /**
     * 可变参数必须位于参数列表最后：分隔符固定在前，内容可变在后。
     * 用 StringBuilder 拼接避免循环中反复创建字符串对象。
     */
    private static String join(String separator, String... parts) {
        if (separator == null) {
            separator = "";
        }
        if (parts == null) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length; i++) {
            if (i > 0) {
                sb.append(separator);
            }
            sb.append(parts[i]); // 元素为 null 时按 "null" 拼接
        }
        return sb.toString();
    }

    // ==================== 7. 变量作用域 ====================

    /**
     * 作用域规则：
     * <ul>
     *   <li>方法参数：形参在整个方法体内可见；</li>
     *   <li>局部变量：从声明处开始，到所在代码块（{}）结束为止；
     *       if / for / while 等块内声明的变量出了块就不可见；</li>
     *   <li>不同作用域允许声明同名局部变量，但会降低可读性，不推荐；</li>
     *   <li>局部变量没有默认值，必须先初始化再使用（这点与类的字段不同）。</li>
     * </ul>
     */
    private static void demonstrateScope() {
        // 7.1 方法参数与方法的局部变量：在整个方法体内可见
        int methodLevel = 1;
        System.out.println("方法级变量 methodLevel = " + methodLevel);

        // 7.2 块级作用域：出了 if / for 代码块，变量即不可见
        if (methodLevel > 0) {
            int blockVar = 10;
            System.out.println("if 块内的 blockVar = " + blockVar);
        }
        // System.out.println(blockVar); // 编译错误：blockVar 已超出其作用域

        for (int i = 0; i < 3; i++) {
            int doubled = i * 2;
            // i 与 doubled 只在本次循环体内有效
        }
        // System.out.println(i + doubled); // 编译错误：两者均已超出作用域

        // 7.3 不同作用域允许声明同名局部变量（能编译，但容易混淆，不推荐）
        if (methodLevel > 0) {
            int blockVar = 20;  // 与上面 if 块中的 blockVar 互不相干
            System.out.println("另一个 if 块中的同名 blockVar = " + blockVar);
        }
        int blockVar = 30;      // 方法级再声明同名变量，与块内的不冲突
        System.out.println("方法级 blockVar = " + blockVar);

        // 7.4 局部变量必须先初始化再使用
        int initialized = 5;
        initialized += 10;
        System.out.println("局部变量初始化后参与运算 = " + initialized);
    }

    // ==================== 8. 静态方法与实例方法 ====================

    /**
     * 静态方法与实例方法的区别（了解即可，详细内容在 OOP 阶段展开）：
     * <ul>
     *   <li>静态方法属于类：用“类名.方法名”调用，没有 this，
     *       不能直接访问实例成员（成员变量、实例方法）；</li>
     *   <li>实例方法属于对象：必须先创建对象，用“对象.方法名”调用，
     *       既可以访问实例成员，也可以访问静态成员；</li>
     *   <li>静态成员（类变量）全类共享一份，实例成员每个对象各自一份。</li>
     * </ul>
     */
    private static void demonstrateStaticVsInstance() {
        System.out.println("-- 静态成员属于类，实例成员属于对象 --");
        Counter.incrementStatic();   // 静态方法：直接用类名调用
        Counter.incrementStatic();

        Counter c1 = new Counter();  // 实例方法：必须先创建对象
        Counter c2 = new Counter();
        c1.incrementInstance();
        c1.incrementInstance();
        c2.incrementInstance();

        System.out.println("c1.getInstanceCount() = " + c1.getInstanceCount()
                + "（每个对象各自独立）");
        System.out.println("c2.getInstanceCount() = " + c2.getInstanceCount());
        System.out.println("Counter.getStaticCount() = " + Counter.getStaticCount()
                + "（全类共享同一份）");
    }

    // ==================== 9. 参数校验与异常处理 ====================

    /**
     * 方法与异常的三种常见配合方式：
     * <ol>
     *   <li>参数校验、快速失败：非法参数在方法入口处直接抛出
     *       IllegalArgumentException，避免错误数据流入方法内部；</li>
     *   <li>异常传播：方法自己不处理时，异常沿调用栈逐层向上抛，
     *       直到某一层 try-catch 捕获为止；</li>
     *   <li>防御式判空：对可能为 null 的参数提前检查，
     *       而不是任由 NullPointerException 爆出来。</li>
     * </ol>
     */
    private static void demonstrateValidationAndExceptions() {
        System.out.println("-- 1) 参数校验：非法参数快速失败 --");
        try {
            System.out.println("divide(10, 4) = " + divide(10, 4));
            System.out.println("divide(10, 0) = " + divide(10, 0)); // 会抛出异常
        } catch (IllegalArgumentException e) {
            System.out.println("捕获非法参数异常: " + e.getMessage());
        }

        System.out.println("-- 2) 异常沿调用栈传播：computeRatio 未捕获 -> main 捕获 --");
        try {
            computeRatio(7, 0);
        } catch (IllegalArgumentException e) {
            System.out.println("在调用方捕获到从 divide 抛出的异常: " + e.getMessage());
        }

        System.out.println("-- 3) 同一方法可能抛出不同异常，分别捕获 --");
        try {
            parsePositiveInt("abc");
        } catch (NumberFormatException e) {
            System.out.println("输入不是数字: " + e.getMessage());
        }
        try {
            parsePositiveInt("-3");
        } catch (IllegalArgumentException e) {
            System.out.println("数值不合法: " + e.getMessage());
        }
        System.out.println("parsePositiveInt(\"42\") = " + parsePositiveInt("42"));

        System.out.println("-- 4) 防御式判空，避免 NullPointerException --");
        System.out.println("safeLength(null) = " + safeLength(null));
        System.out.println("safeLength(\"hello\") = " + safeLength("hello"));
    }

    /** 带参数校验的除法：除数为 0 时快速失败。 */
    private static double divide(int dividend, int divisor) {
        if (divisor == 0) {
            throw new IllegalArgumentException("除数不能为 0");
        }
        return (double) dividend / divisor;
    }

    /** 中间层方法：自己不处理异常，让异常沿调用栈继续向上传播。 */
    private static double computeRatio(int a, int b) {
        return divide(a, b);
    }

    /** 解析正整数：可能抛 NumberFormatException（非数字）或 IllegalArgumentException（非正数）。 */
    private static int parsePositiveInt(String input) {
        int value = Integer.parseInt(input); // 非数字 -> NumberFormatException
        if (value <= 0) {
            throw new IllegalArgumentException("必须是正整数，实际为 " + value);
        }
        return value;
    }

    /** 防御式判空：null 按 0 处理，不让 NullPointerException 冒出来。 */
    private static int safeLength(String text) {
        return text == null ? 0 : text.length();
    }

    // ==================== 10. 方法调用栈溢出 ====================

    /**
     * 每次方法调用都会在 JVM 线程栈上压入一个栈帧（保存参数、局部变量、返回地址），
     * 方法返回时栈帧弹出。递归没有终止条件时，栈帧只压不出，最终耗尽栈空间，
     * 抛出 StackOverflowError。线程栈大小可通过 -Xss 调整（如 java -Xss512k）。
     * 正常的递归必须有基准情形（终止条件），递归的更多细节在 04-recursion 展开。
     */
    private static void demonstrateStackOverflow() {
        System.out.println("-- 正常递归：有终止条件，逐层返回 --");
        System.out.println("factorial(5) = " + factorial(5));

        System.out.println("-- 无终止递归：栈帧只压不出，最终耗尽调用栈 --");
        callDepth = 0;
        try {
            recursiveWithoutExit();
        } catch (StackOverflowError e) {
            stackOverflowCaught = true;
            stackOverflowDepth = callDepth;
            System.out.println("捕获 StackOverflowError！递归约 " + callDepth
                    + " 层后调用栈被压满");
            System.out.println("提示：线程栈大小可用 -Xss 调整，例如 java -Xss512k FunctionDemo");
        }
    }

    /** 有终止条件的递归（正常示范）：到达基准情形后逐层返回。 */
    private static long factorial(int n) {
        if (n <= 1) {
            return 1L;          // 基准情形：必须有，否则无限递归
        }
        return n * factorial(n - 1);
    }

    /** 无终止条件的递归：每次调用都压入新栈帧，最终 StackOverflowError。 */
    private static void recursiveWithoutExit() {
        callDepth++;
        recursiveWithoutExit();
    }

    // ==================== 11. 测试用例 ====================

    /** 测试入口：集中运行所有测试用例并汇总结果。 */
    private static void runTests() {
        testMethodBasics();
        testParameterPassing();
        testOverloading();
        testVarargs();
        testStaticVsInstance();
        testExceptionsAndBounds();
        testStackOverflowResult();
        System.out.println("\n测试结果: " + passedCount + "/" + totalCount + " 通过");
    }

    /** 测试 1：各类方法的返回值正确性。 */
    private static void testMethodBasics() {
        check("add(2, 3) = 5", add(2, 3) == 5);
        check("add(-1, 1) = 0", add(-1, 1) == 0);
        check("maxOfThree(3, 9, 6) = 9", maxOfThree(3, 9, 6) == 9);
        check("maxOfThree(-5, -2, -8) = -2", maxOfThree(-5, -2, -8) == -2);
        check("0 摄氏度 = 32 华氏度", celsiusToFahrenheit(0) == 32.0);
        check("100 摄氏度 = 212 华氏度", celsiusToFahrenheit(100) == 212.0);
        check("greet 拼接问候语", greet("张三").equals("你好, 张三! 欢迎学习 Java 方法。"));
        check("bump 返回 +1 后的值", bump(10) == 11);
    }

    /** 测试 2：参数传递的效果（基本类型 vs 引用类型）。 */
    private static void testParameterPassing() {
        int original = 10;
        bump(original);
        check("基本类型传参不影响原变量", original == 10);

        int[] arr = {1, 2, 3};
        modifyArrayElement(arr);
        check("通过引用修改数组元素会影响调用方", arr[0] == 99);

        int[] other = {1, 2, 3};
        reassignArray(other);
        check("方法内重新赋值引用不影响调用方", other[0] == 1 && other.length == 3);

        Point p = new Point(3, 4);
        movePointToOrigin(p);
        check("通过引用修改对象字段会影响调用方", p.x == 0 && p.y == 0);

        String text = "hello";
        makeStringUpperCase(text);
        check("String 不可变：方法内修改不影响调用方", text.equals("hello"));
    }

    /** 测试 3：方法重载的匹配规则。 */
    private static void testOverloading() {
        check("add(1, 2) 匹配 (int, int) 版本", ((Object) add(1, 2)) instanceof Integer);
        check("add(1.5, 2.5) 匹配 (double, double) 版本", ((Object) add(1.5, 2.5)) instanceof Double);
        check("add(1, 2.5) 自动提升匹配 double 版本", ((Object) add(1, 2.5)) instanceof Double);
        check("add(1, 2, 3) 匹配三参数版本", add(1, 2, 3) == 6);
        check("repeat(\"ab\", 3) = ababab", repeat("ab", 3).equals("ababab"));
        check("repeat(2, \"xy\") 参数顺序不同构成重载", repeat(2, "xy").equals("xyxy"));
        check("repeat(\"ab\", 0) 边界：0 次为空串", repeat("ab", 0).isEmpty());
    }

    /** 测试 4：可变参数的各种调用形式与边界。 */
    private static void testVarargs() {
        check("sum() 零个参数 = 0", sum() == 0);
        check("sum(5) 一个参数 = 5", sum(5) == 5);
        check("sum(1, 2, 3, 4) = 10", sum(1, 2, 3, 4) == 10);
        check("sum 可直接接收数组", sum(new int[]{1, 2, 3}) == 6);
        check("sum(null) 判空后返回 0", sum(null) == 0);
        check("join 逗号连接多个内容", join(",", "a", "b", "c").equals("a,b,c"));
        check("join 零个内容为空串", join("-").isEmpty());
        check("join 可直接接收字符串数组", join(",", new String[]{"x", "y"}).equals("x,y"));
        check("join 内容数组为 null 时判空返回空串", join(",", (String[]) null).isEmpty());
        check("join 元素为 null 时按 \"null\" 拼接", join(",", "a", null).equals("a,null"));
    }

    /** 测试 5：静态方法与实例方法的访问方式及成员归属。 */
    private static void testStaticVsInstance() {
        Counter c = new Counter();
        c.incrementInstance();
        c.incrementInstance();
        check("实例成员每个对象独立", c.getInstanceCount() == 2);

        Counter fresh = new Counter();
        check("新对象的实例成员从 0 开始", fresh.getInstanceCount() == 0);

        int before = Counter.getStaticCount();
        Counter.incrementStatic();
        check("静态成员全类共享，调用一次加 1", Counter.getStaticCount() == before + 1);
    }

    /** 测试 6：边界条件与异常情况。 */
    private static void testExceptionsAndBounds() {
        check("factorial(0) = 1（基准情形）", factorial(0) == 1);
        check("factorial(5) = 120", factorial(5) == 120);
        check("divide(10, 4) = 2.5", divide(10, 4) == 2.5);

        boolean threw = false;
        try {
            divide(1, 0);
        } catch (IllegalArgumentException e) {
            threw = true;
        }
        check("divide 除数为 0 抛出 IllegalArgumentException", threw);

        threw = false;
        try {
            parsePositiveInt("abc");
        } catch (NumberFormatException e) {
            threw = true;
        }
        check("parsePositiveInt 非数字抛出 NumberFormatException", threw);

        threw = false;
        try {
            parsePositiveInt("-3");
        } catch (IllegalArgumentException e) {
            threw = true;
        }
        check("parsePositiveInt 非正数抛出 IllegalArgumentException", threw);

        check("parsePositiveInt(\"42\") = 42", parsePositiveInt("42") == 42);
        check("safeLength(null) = 0", safeLength(null) == 0);
        check("safeLength(\"hello\") = 5", safeLength("hello") == 5);
    }

    /** 测试 7：调用栈溢出演示的结果。 */
    private static void testStackOverflowResult() {
        check("无终止递归最终抛出 StackOverflowError 且被捕获", stackOverflowCaught);
        check("溢出前递归深度大于 0（栈帧被反复压入）", stackOverflowDepth > 0);
    }

    /**
     * 简单的断言辅助方法：统计测试总数与通过数。
     *
     * @param name 测试用例名称
     * @param ok   断言条件
     */
    private static void check(String name, boolean ok) {
        totalCount++;
        if (ok) {
            passedCount++;
            System.out.println("[PASS] " + name);
        } else {
            System.out.println("[FAIL] " + name);
        }
    }

    // ==================== 附属类：用于演示的静态内部类 ====================

    /**
     * 可变点对象：用于演示引用类型参数传递
     * （对象字段被方法修改后，调用方可见）。
     */
    private static class Point {
        private int x;
        private int y;

        Point(int x, int y) {
            this.x = x;
            this.y = y;
        }

        @Override
        public String toString() {
            return "(" + x + ", " + y + ")";
        }
    }

    /**
     * 计数器：用于演示静态成员与实例成员的区别。
     * staticCount 全类共享一份，instanceCount 每个对象各自一份。
     */
    private static class Counter {
        private static int staticCount = 0;   // 类变量：所有实例共享
        private int instanceCount = 0;        // 实例变量：每个对象一份

        /** 静态方法：只能直接访问静态成员。 */
        static void incrementStatic() {
            staticCount++;
            // instanceCount++; // 编译错误：静态方法不能直接访问实例成员
        }

        /** 实例方法：既可以访问实例成员，也可以访问静态成员。 */
        void incrementInstance() {
            instanceCount++;
            staticCount++;
        }

        static int getStaticCount() {
            return staticCount;
        }

        int getInstanceCount() {
            return instanceCount;
        }
    }
}
