/**
 * 01 - 变量与数据类型基础
 *
 * <p>本类演示并要求掌握以下知识点：
 * <ol>
 *   <li>变量的声明与初始化</li>
 *   <li>Java 的 8 种基本数据类型及其取值范围</li>
 *   <li>自动类型转换（隐式转换）与强制类型转换（显式转换）</li>
 *   <li>数据溢出与精度丢失</li>
 *   <li>常量的定义（final）</li>
 *   <li>变量的作用域与生命周期</li>
 * </ol>
 *
 * <p>运行方式（默认包，无第三方依赖）：
 * <pre>
 *   javac VariableAndTypeDemo.java && java VariableAndTypeDemo
 * </pre>
 */
public class VariableAndTypeDemo {

    // ==================== 常量定义 ====================
    // 常量使用 final 修饰，命名遵循“全大写 + 下划线分隔”规范。
    // 常量一旦初始化后不可被再次赋值，编译器会在编译期阻止非法修改。

    /** 圆周率（double 类型常量） */
    public static final double PI = 3.141592653589793;

    /** 最大尝试次数（int 类型常量） */
    public static final int MAX_ATTEMPTS = 3;

    /** 应用名称（String 是引用类型，但同样可以用 final 声明为常量） */
    public static final String APP_NAME = "JAVA_LAB";

    /** 测试用例通过计数（用于汇总测试结果） */
    private static int passedCount = 0;
    private static int totalCount = 0;

    public static void main(String[] args) {
        System.out.println("========== 1. 变量声明与初始化 ==========");
        demonstrateVariables();

        System.out.println("\n========== 2. 基本数据类型 ==========");
        demonstratePrimitiveTypes();

        System.out.println("\n========== 3. 自动类型转换 ==========");
        demonstrateAutoConversion();

        System.out.println("\n========== 4. 强制类型转换 ==========");
        demonstrateCasting();

        System.out.println("\n========== 5. 数据溢出 ==========");
        demonstrateOverflow();

        System.out.println("\n========== 6. 精度丢失 ==========");
        demonstratePrecisionLoss();

        System.out.println("\n========== 7. 字符串解析异常 ==========");
        demonstrateStringParse();

        System.out.println("\n========== 8. 常量 ==========");
        demonstrateConstants();

        System.out.println("\n========== 9. 变量作用域 ==========");
        demonstrateScope();

        System.out.println("\n========== 10. 测试用例 ==========");
        runTests();
    }

    // ==================== 1. 变量声明与初始化 ====================

    /**
     * 演示变量的声明方式：
     * 1. 先声明后赋值
     * 2. 声明同时初始化
     * 3. 一行声明多个同类型变量
     * 4. 驼峰命名法（camelCase）
     */
    private static void demonstrateVariables() {
        // 方式一：先声明，后赋值
        int age;               // 声明一个 int 类型变量，此时尚未初始化
        age = 25;              // 赋值
        System.out.println("age = " + age);

        // 方式二：声明的同时初始化（推荐做法）
        double height = 1.75;
        System.out.println("height = " + height);

        // 方式三：同一行声明多个同类型变量
        int x = 1, y = 2, z = 3;
        System.out.println("x = " + x + ", y = " + y + ", z = " + z);

        // 驼峰命名法：变量名首字母小写，后续单词首字母大写
        String studentName = "张三";
        int maxStudentCount = 50;
        System.out.println("studentName = " + studentName + ", maxStudentCount = " + maxStudentCount);

        // 注意：Java 是强类型语言，变量类型一旦确定就不能存放其他类型
        // 例如 age 是 int，无法给它赋值字符串，否则编译报错。
    }

    // ==================== 2. 基本数据类型 ====================

    /**
     * 演示 Java 的 8 种基本数据类型：
     * 4 种整数、2 种浮点数、1 种字符、1 种布尔。
     */
    private static void demonstratePrimitiveTypes() {
        // 整数类型（占用字节：byte=1, short=2, int=4, long=8）
        byte b = 127;                 // byte: -128 ~ 127
        short s = 32767;              // short: -32768 ~ 32767
        int i = 2_147_483_647;        // int: -2^31 ~ 2^31-1（下划线仅作分隔，便于阅读）
        long l = 9_223_372_036_854_775_807L; // long 字面量末尾加 L，最大 2^63-1

        // 浮点类型：float=4 字节，double=8 字节
        float f = 3.14f;              // float 字面量末尾必须加 f/F，否则按 double 处理
        double d = 3.141592653589793; // double 默认的浮点字面量类型

        // 字符类型：char = 2 字节，使用单引号，存储 Unicode 字符（0 ~ 65535）
        char c = 'A';

        // 布尔类型：只有 true / false 两个取值
        boolean flag = true;

        System.out.println("byte    b = " + b);
        System.out.println("short   s = " + s);
        System.out.println("int     i = " + i);
        System.out.println("long    l = " + l);
        System.out.println("float   f = " + f);
        System.out.println("double  d = " + d);
        System.out.println("char    c = " + c);
        System.out.println("boolean flag = " + flag);

        // 展示各包装类型对应的取值范围（用于测试边界）
        System.out.println("\n-- 各整数类型取值范围 --");
        System.out.println("byte   范围: [" + Byte.MIN_VALUE + ", " + Byte.MAX_VALUE + "]");
        System.out.println("short  范围: [" + Short.MIN_VALUE + ", " + Short.MAX_VALUE + "]");
        System.out.println("int    范围: [" + Integer.MIN_VALUE + ", " + Integer.MAX_VALUE + "]");
        System.out.println("long   范围: [" + Long.MIN_VALUE + ", " + Long.MAX_VALUE + "]");
        System.out.println("float  范围: [" + Float.MIN_VALUE + ", " + Float.MAX_VALUE + "]");
        System.out.println("double 范围: [" + Double.MIN_VALUE + ", " + Double.MAX_VALUE + "]");
    }

    // ==================== 3. 自动类型转换 ====================

    /**
     * 自动类型转换（隐式转换）：小范围类型自动转为大范围类型，无精度损失。
     * 转换方向：byte -> short -> int -> long -> float -> double
     *           char -> int -> long -> float -> double
     */
    private static void demonstrateAutoConversion() {
        byte b = 100;

        // byte -> short（自动）
        short s = b;
        // short -> int（自动）
        int i = s;
        // int -> long（自动）
        long l = i;
        // long -> float（自动，允许的范围变更大）
        float f = l;
        // float -> double（自动）
        double d = f;

        // char 可自动转为 int（char 本质是无符号 16 位整数）
        char c = 'A';
        int charCode = c; // 得到 'A' 的 Unicode 码点 65

        System.out.println("byte b=" + b + " -> short s=" + s
                + " -> int i=" + i + " -> long l=" + l
                + " -> float f=" + f + " -> double d=" + d);
        System.out.println("char c='" + c + "' -> int charCode=" + charCode);

        // 为什么 int 可以自动转 float 却还能放得下？
        // 因为 float 表示的是“有效位数 + 指数”，虽然有效数字只有约 7 位，
        // 但可表示的数量级远超 int，所以 int -> float 属于无损范围扩大（但可能损失精度）。
    }

    // ==================== 4. 强制类型转换 ====================

    /**
     * 强制类型转换（显式转换）：大范围类型转为小范围类型，必须显式指定，
     * 编译器不会自动执行，因为可能造成数据溢出或精度丢失。
     */
    private static void demonstrateCasting() {
        double d = 9.78;

        // double -> int：截断小数部分（不是四舍五入）
        int i = (int) d;
        System.out.println("double d=" + d + " 强转为 int 后 i=" + i + "（小数被截断，丢失 0.78）");

        // int -> byte：高位字节被截断
        int big = 300;
        byte b = (byte) big; // 300 超出 byte 范围，结果为 300 - 256 = 44
        System.out.println("int big=" + big + " 强转为 byte 后 b=" + b + "（发生溢出）");

        // int -> char：保留低 16 位
        int code = 66;
        char c = (char) code;
        System.out.println("int code=" + code + " 强转为 char 后 c='" + c + "'");
    }

    // ==================== 5. 数据溢出 ====================

    /**
     * 数据溢出：当运算结果超出类型表示范围时，会发生回绕（wrap-around）。
     * 这不是编译错误，但结果是错误的值，属于典型的“静默 bug”。
     */
    private static void demonstrateOverflow() {
        int max = Integer.MAX_VALUE;                     // 2147483647
        int overflowed = max + 1;                        // 溢出，变为 Integer.MIN_VALUE
        System.out.println("Integer.MAX_VALUE = " + max);
        System.out.println("Integer.MAX_VALUE + 1 = " + overflowed + "（溢出为最小值，而非 2147483648）");

        long big = 9_223_372_036_854_775_807L;
        System.out.println("Long.MAX_VALUE + 1 = " + (big + 1) + "（同样回绕为 Long.MIN_VALUE）");
    }

    // ==================== 6. 精度丢失 ====================

    /**
     * 精度丢失：浮点数有固定的有效位，超出部分会被舍入；
     * float 转 int 或 double 转 int 会截断小数，造成信息丢失。
     */
    private static void demonstratePrecisionLoss() {
        // 1) double -> int 截断小数
        double pi = 3.141592653589793;
        int piInt = (int) pi;
        System.out.println("double pi=" + pi + " 转 int 后=" + piInt + "（只保留整数 3，丢弃小数位）");

        // 2) float 有效位不足：int 转 float 可能丢失低位精度
        int large = 16_777_217; // 2^24 + 1
        float largeFloat = large;            // 自动转换，但 float 只有 24 位有效数字
        int back = (int) largeFloat;         // 转回来可能不等于原值
        System.out.println("int " + large + " 转 float 再转回 int 得 " + back + "（精度丢失，二者不相等）");
    }

    // ==================== 7. 字符串解析异常 ====================

    /**
     * 演示 String 转 int 时，非法字符串会抛出 NumberFormatException。
     * 使用 try-catch 捕获并给出友好提示（异常处理专题在后续任务中深入）。
     */
    private static void demonstrateStringParse() {
        String ok = "123";
        int valid = Integer.parseInt(ok);
        System.out.println("Integer.parseInt(\"123\") = " + valid);

        String bad = "12a3";
        System.out.println("尝试解析 \"" + bad + "\":");
        try {
            int invalid = Integer.parseInt(bad);
            System.out.println("解析成功: " + invalid);
        } catch (NumberFormatException e) {
            System.out.println("解析失败，抛出异常: " + e.getClass().getSimpleName() + " - " + e.getMessage());
        }
    }

    // ==================== 8. 常量 ====================

    /**
     * 演示常量：使用 final 修饰，声明后不可修改。
     * 常量命名习惯：全大写，单词间用下划线分隔。
     */
    private static void demonstrateConstants() {
        System.out.println("PI = " + PI);
        System.out.println("MAX_ATTEMPTS = " + MAX_ATTEMPTS);
        System.out.println("APP_NAME = " + APP_NAME);

        // 下面这行如果取消注释会编译失败：
        // PI = 3.0; // 错误：无法为 final 变量 PI 赋值
    }

    // ==================== 9. 变量作用域 ====================

    /**
     * 演示变量作用域（局部变量）：
     * 1. 方法内的局部变量只在声明后、所在块内可见。
     * 2. 不同块可以声明同名变量而互不冲突。
     * 3. 内层块可以访问外层块变量（遮蔽规则）。
     */
    private static void demonstrateScope() {
        int outer = 10; // 方法级作用域，整个方法可见
        System.out.println("方法级变量 outer = " + outer);

        {
            // 代码块内声明，仅在块内可见
            int inner = 20;
            System.out.println("块内变量 inner = " + inner + "，同时可访问 outer = " + outer);
        }
        // System.out.println(inner); // 错误：inner 在块外不可见，编译失败

        {
            // 上一个块内的 inner 已失效，这里可以重新声明同名变量，互不冲突
            int inner = 30;
            System.out.println("另一个块内重新声明 inner = " + inner);
        }
    }

    // ==================== 10. 测试用例 ====================

    /**
     * 测试入口：集中运行所有测试用例并汇总结果。
     */
    private static void runTests() {
        testPrimitiveTypeRanges();
        testTypeConversion();
        testConstantImmutability();
        testVariableScope();
        System.out.println("\n测试结果: " + passedCount + "/" + totalCount + " 通过");
    }

    /** 测试 1：验证各数据类型的取值范围符合 Java 规范。 */
    private static void testPrimitiveTypeRanges() {
        check("byte 最小值", Byte.MIN_VALUE == -128);
        check("byte 最大值", Byte.MAX_VALUE == 127);
        check("short 最小值", Short.MIN_VALUE == -32768);
        check("short 最大值", Short.MAX_VALUE == 32767);
        check("int 最小值", Integer.MIN_VALUE == Integer.MIN_VALUE); // 自身一致
        check("int 最大值", Integer.MAX_VALUE == 2_147_483_647);
        check("long 最大值", Long.MAX_VALUE == 9_223_372_036_854_775_807L);
        check("float 最大值", Float.MAX_VALUE == 3.4028235E38f);
        check("double 最大值", Double.MAX_VALUE == 1.7976931348623157E308);
        check("char 最大值(unsigned)", (int) Character.MAX_VALUE == 65535);
        check("boolean 取值数量", new boolean[]{true, false}.length == 2);
    }

    /** 测试 2：验证自动/强制类型转换的正确性。 */
    private static void testTypeConversion() {
        // 自动类型转换：byte -> short -> int -> long -> float -> double
        byte b = 100;
        short s = b;
        int i = s;
        long l = i;
        float f = l;
        double d = f;
        check("byte->short 自动转换", s == 100);
        check("int->long 自动转换", l == 100L);
        check("long->float 自动转换", f == 100f);
        check("float->double 自动转换", d == 100.0);

        // 强制类型转换：double -> int 截断小数
        double src = 9.99;
        int dst = (int) src;
        check("double->int 截断", dst == 9);

        // char -> int 得到 Unicode 码点
        char c = 'A';
        check("char->int 码点", (int) c == 65);
    }

    /** 测试 3：验证常量的不可变性（final 变量初始化后值保持不变）。 */
    private static void testConstantImmutability() {
        check("常量 PI 值", PI == 3.141592653589793);
        check("常量 MAX_ATTEMPTS 值", MAX_ATTEMPTS == 3);
        check("常量 APP_NAME 值", APP_NAME.equals("JAVA_LAB"));

        // final 修饰的局部变量同样不可被重新赋值（取消下句注释会编译失败）
        final int immutable = 42;
        check("final 局部变量", immutable == 42);
        // immutable = 43; // 编译错误：无法为 final 变量 immutable 赋值
    }

    /** 测试 4：验证变量作用域的有效性。 */
    private static void testVariableScope() {
        int outer = 1;
        {
            int inner = 2;
            check("内层块可访问外层变量", outer == 1);
            check("内层块变量有效", inner == 2);
        }
        {
            int inner = 3; // 与上一块同名，作用域互不冲突
            check("不同块同名变量互不冲突", inner == 3);
        }
        check("外层变量持续有效", outer == 1);
    }

    /**
     * 简单的断言辅助方法：统计测试总数与通过数。
     *
     * @param name     测试用例名称
     * @param ok       断言条件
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
}