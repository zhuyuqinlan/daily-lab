/**
 * 02 - 控制流程
 *
 * <p>本类演示并要求掌握以下知识点：
 * <ol>
 *   <li>条件判断：if-else / else-if 链、三元运算符（? :）</li>
 *   <li>条件判断：switch（含 fall-through 与 break）</li>
 *   <li>循环结构：传统 for、增强 for、while、do-while</li>
 *   <li>无限循环及其终止方式（break 搭配 while(true)）</li>
 *   <li>循环控制：break、continue、带标签的 break/continue</li>
 *   <li>嵌套结构：嵌套 if-else、嵌套循环、条件判断与循环结合</li>
 *   <li>异常情况：非数字输入处理（NumberFormatException）</li>
 * </ol>
 *
 * <p>运行方式（默认包，无第三方依赖）：
 * <pre>
 *   javac ControlFlowDemo.java && java ControlFlowDemo
 * </pre>
 */
public class ControlFlowDemo {

    /** 测试用例通过计数（用于汇总测试结果） */
    private static int passedCount = 0;
    private static int totalCount = 0;

    public static void main(String[] args) {
        System.out.println("========== 1. if-else 条件判断 ==========");
        demonstrateIfElse();

        System.out.println("\n========== 2. 三元运算符 ==========");
        demonstrateTernary();

        System.out.println("\n========== 3. switch 语句（含 fall-through） ==========");
        demonstrateSwitch();

        System.out.println("\n========== 4. for 循环 ==========");
        demonstrateForLoop();

        System.out.println("\n========== 5. while 循环 ==========");
        demonstrateWhileLoop();

        System.out.println("\n========== 6. do-while 循环 ==========");
        demonstrateDoWhileLoop();

        System.out.println("\n========== 7. 无限循环及其终止 ==========");
        demonstrateInfiniteLoop();

        System.out.println("\n========== 8. break 与 continue ==========");
        demonstrateBreakAndContinue();

        System.out.println("\n========== 9. 带标签的 break / continue ==========");
        demonstrateLabeledControl();

        System.out.println("\n========== 10. 嵌套结构 ==========");
        demonstrateNested();

        System.out.println("\n========== 11. 非数字输入异常处理 ==========");
        demonstrateInputParsing();

        System.out.println("\n========== 12. 测试用例 ==========");
        runTests();
    }

    // ==================== 1. if-else 条件判断 ====================

    /**
     * 演示 if-else 与 else-if 链：根据成绩分数判断等级。
     *
     * <p>最佳实践：else-if 链的条件应按频率或确定性从高到低排列，
     * 一旦命中某个分支，后续分支不再判断，减少不必要的比较。
     */
    private static void demonstrateIfElse() {
        int[] scores = {95, 82, 67, 45, 100, -5};
        for (int score : scores) {
            System.out.print("分数 " + score + " -> ");
            System.out.println(gradeForScore(score));
        }
    }

    /**
     * 根据分数返回等级：使用 if / else-if / else 链。
     * 越界分数（&lt;0 或 &gt;100）视为异常输入。
     *
     * @param score 0~100 的整数分数
     * @return 对应的等级描述
     */
    private static String gradeForScore(int score) {
        if (score < 0 || score > 100) {
            return "非法分数";                // 先检查边界，避免后续判断出错
        } else if (score >= 90) {
            return "优秀";                     // >=90
        } else if (score >= 70) {
            return "良好";                     // 70~89
        } else if (score >= 60) {
            return "及格";                     // 60~69
        } else {
            return "不及格";                   // <60
        }
    }

    // ==================== 2. 三元运算符 ====================

    /**
     * 三元运算符（条件 ? 值1 : 值2）是 if-else 的简写形式，
     * 只能给单个表达式赋值，不能包含语句块，也不应嵌套过深以免降低可读性。
     */
    private static void demonstrateTernary() {
        int a = 10, b = 20, c = 30;

        // 两个数取较大值
        int maxAB = a > b ? a : b;
        System.out.println("max(" + a + ", " + b + ") = " + maxAB);

        // 三个数取最大值（嵌套三元，需谨慎使用）
        int maxABC = (a > b ? a : b) > c ? (a > b ? a : b) : c;
        System.out.println("max(" + a + ", " + b + ", " + c + ") = " + maxABC);

        // 偶数/奇数判断
        String parity = (a % 2 == 0) ? "偶数" : "奇数";
        System.out.println(a + " 是 " + parity);
    }

    // ==================== 3. switch 语句 ====================

    /**
     * 演示 switch 语句，重点展示 fall-through（贯穿）机制：
     * 当某个 case 末尾没有 break 时，会继续执行下一个 case 的代码，
     * 直至遇到 break 或 switch 结束。合理利用 fall-through 可合并多个分支。
     */
    private static void demonstrateSwitch() {
        // 3.1 基本 switch + break
        demonstrateSwitchBase();

        // 3.2 fall-through 贯穿
        demonstrateSwitchFallThrough();

        // 3.3 default 分支
        demonstrateSwitchDefault();
    }

    /** 基本 switch：每个分支用 break 结束，避免贯穿。 */
    private static void demonstrateSwitchBase() {
        int[] days = {1, 3, 7, 13};
        for (int day : days) {
            System.out.println("星期" + day + " -> " + weekdayName(day));
        }
    }

    /** 返回中文星期名，遇到非法值走 default 分支。 */
    private static String weekdayName(int day) {
        switch (day) {
            case 1:
                return "星期一";
            case 2:
                return "星期二";
            case 3:
                return "星期三";
            case 4:
                return "星期四";
            case 5:
                return "星期五";
            case 6:
                return "星期六";
            case 7:
                return "星期日";
            default:
                return "非法星期值";
        }
    }

    /**
     * fall-through 演示：工作日（1~5）共用同一处理逻辑，
     * 通过省略 break 让多个 case 落到同一段代码。
     */
    private static void demonstrateSwitchFallThrough() {
        System.out.println("-- fall-through：区分工作日与周末 --");
        int[] days = {2, 6};
        for (int day : days) {
            System.out.print(day + " 号星期 -> ");
            switch (day) {
                case 1:
                case 2:
                case 3:
                case 4:
                case 5:
                    // 上面的 case 都没有 break，依次贯穿到此处
                    System.out.println("工作日，要上班");
                    break; // 普通分支在此结束，避免继续贯穿
                case 6:
                case 7:
                    System.out.println("周末，休息");
                    break;
                default:
                    System.out.println("非法输入");
            }
        }
    }

    /** default 分支：所有 case 都不匹配时执行的兜底逻辑。 */
    private static void demonstrateSwitchDefault() {
        System.out.println("-- default 分支 --");
        // 注意：switch 支持的类型有 byte/short/int/char/String/枚举，
        // 以及这些基本类型对应的包装类型（Java 7+ 支持 String）。
        String[] roles = {"admin", "user", "guest"};
        for (String role : roles) {
            switch (role) {
                case "admin":
                    System.out.println("管理员，拥有全部权限");
                    break;
                case "user":
                    System.out.println("普通用户，基础权限");
                    break;
                default:
                    System.out.println("未知角色 \"" + role + "\"，仅访客权限");
            }
        }
    }

    // ==================== 4. for 循环 ====================

    /**
     * 演示两类 for 循环：
     * 1. 传统 for：遍历数组/执行指定次数的操作，以及倒序遍历。
     * 2. 增强 for（for-each）：遍历数组/集合，无法访问下标。
     */
    private static void demonstrateForLoop() {
        int[] nums = {3, 1, 4, 1, 5, 9, 2, 6};

        // 传统 for：正序遍历，可访问下标 i（从 0 到 length-1）
        System.out.print("正序遍历: ");
        for (int i = 0; i < nums.length; i++) {
            System.out.print(nums[i] + (i == nums.length - 1 ? "" : ", "));
        }
        System.out.println();

        // 传统 for：倒序遍历（从 length-1 递减到 0），注意边界不要写成 i>=0 时误减
        System.out.print("倒序遍历: ");
        for (int i = nums.length - 1; i >= 0; i--) {
            System.out.print(nums[i] + (i == 0 ? "" : ", "));
        }
        System.out.println();

        // 增强 for：简洁遍历，无法获取下标，也无法在遍历中修改元素
        System.out.print("增强for遍历: ");
        int sum = 0;
        for (int n : nums) {
            sum += n;
        }
        System.out.println("数组元素之和 = " + sum);
    }

    // ==================== 5. while 循环 ====================

    /**
     * while 循环：条件在每次迭代前判断，可能一次都不执行。
     * 适合“不知道循环次数，只知道终止条件”的场景。
     */
    private static void demonstrateWhileLoop() {
        // 计算 1 到 n 的累加和（while 版本）
        int n = 100;
        int sum = 0;
        int i = 1;                       // 循环变量在循环外初始化
        while (i <= n) {
            sum += i;
            i++;                         // 千万别忘记更新循环变量，否则死循环
        }
        System.out.println("1 + 2 + ... + " + n + " = " + sum);

        // 模拟“不断读取直到满足退出条件”的场景：找到第一个能被 7 和 5 同时整除的数
        int candidate = 1;
        while (candidate % 35 != 0) {   // 35 = 5*7
            candidate++;
        }
        System.out.println("第一个能被 7 和 5 同时整除的数是 " + candidate);
    }

    // ==================== 6. do-while 循环 ====================

    /**
     * do-while 循环：先执行一次循环体，再判断条件，
     * 与 while 的区别在于“至少执行一次”。
     * 适合“必须先做一次动作，再决定是否继续”的场景，例如菜单交互。
     */
    private static void demonstrateDoWhileLoop() {
        // 示例一：至少执行一次的倒计时
        int count = 0;
        do {
            System.out.println("do-while 至少执行一次，当前 count = " + count);
            count++;
        } while (count < 3);

        // 示例二：数字各位之和（即使输入为 0，也会得到一次结果 0）
        int num = 0;
        int digitSum = 0;
        do {
            digitSum += num % 10;   // 取出最低位
            num /= 10;              // 去掉最低位
        } while (num > 0);
        System.out.println("0 的各位之和 = " + digitSum);
    }

    // ==================== 7. 无限循环及其终止 ====================

    /**
     * 无限循环：while(true) 或 for(;;) 都会一直执行，
     * 必须依赖 break（配合某个退出条件）跳出，否则程序永远停不下来。
     * 这里用“猜数字”模拟：循环直到猜中目标值。
     */
    private static void demonstrateInfiniteLoop() {
        int secret = 7;   // 目标值
        int guess = 1;    // 模拟逐次猜测
        int attempts = 0;

        while (true) {                       // 无限循环
            attempts++;
            if (guess == secret) {           // 退出条件
                break;                        // 命中后跳出循环
            }
            guess++;
        }
        System.out.println("猜中数字 " + secret + "，共猜了 " + attempts + " 次（通过 break 退出无限循环）");
    }

    // ==================== 8. break 与 continue ====================

    /**
     * break：立即终止当前循环，跳出循环体。
     * continue：跳过本轮剩余的代码，进入下一次迭代。
     */
    private static void demonstrateBreakAndContinue() {
        System.out.println("-- break：找到第一个质数后停止 --");
        // 寻找 50 ~ 60 之间的第一个质数
        for (int n = 50; n <= 60; n++) {
            if (isPrime(n)) {
                System.out.println("第一个质数是 " + n);
                break; // 找到后不再继续，直接跳出循环
            }
        }

        System.out.println("-- continue：跳过偶数，只处理奇数 --");
        int[] nums = {1, 2, 3, 4, 5, 6, 7, 8, 9, 10};
        int oddSum = 0;
        for (int n : nums) {
            if (n % 2 == 0) {
                continue; // 偶数直接跳过，不参与累加
            }
            oddSum += n;
        }
        System.out.println("1~10 中奇数之和 = " + oddSum);
    }

    /** 判断 n 是否为质数（n &gt;= 2）。 */
    private static boolean isPrime(int n) {
        if (n < 2) {
            return false;
        }
        // 只需判断到 sqrt(n)，减少循环次数，控制时间复杂度
        for (int i = 2; i * i <= n; i++) {
            if (n % i == 0) {
                return false;
            }
        }
        return true;
    }

    // ==================== 9. 带标签的 break / continue ====================

    /**
     * 带标签的 break / continue（了解即可）：
     * 当存在嵌套循环时，默认的 break/continue 只作用于“最内层”循环；
     * 通过给外层循环打标签，可以跳出或跳过指定的外层循环。
     */
    private static void demonstrateLabeledControl() {
        System.out.println("-- 带标签 break：找到目标后直接结束外层循环 --");
        int[][] matrix = {
                {1, 2, 3},
                {4, 5, 6},
                {7, 8, 9}
        };
        int target = 5;
        boolean found = false;

        outerLoop:                       // 外层循环标签
        for (int[] row : matrix) {
            for (int value : row) {
                if (value == target) {
                    found = true;
                    System.out.println("找到目标值 " + target);
                    break outerLoop;     // 直接跳出外层循环，而非只跳出内层
                }
            }
        }
        System.out.println("查找结束，是否找到：" + found);

        System.out.println("-- 带标签 continue：跳过外层某一次迭代 --");
        int[][] data = {
                {1, 2, 3},
                {3, -4, 5},
                {4, 5, 6}
        };
        // 只累加“不含负数的行”的元素；一旦某行出现负数就跳过整行
        // 期望：第 1 行 (1+2+3) + 第 3 行 (4+5+6) = 21，第 2 行含负数被跳过
        int cleanRowSum = 0;
        nextRow:
        for (int[] row : data) {
            for (int v : row) {
                if (v < 0) {
                    continue nextRow;    // 跳过当前“外层”迭代（即整行）
                }
            }
            for (int v : row) {
                cleanRowSum += v;
            }
        }
        System.out.println("不含负数行的元素之和 = " + cleanRowSum);
    }

    // ==================== 10. 嵌套结构 ====================

    /**
     * 演示嵌套结构：嵌套 if-else、嵌套循环，以及条件判断与循环的结合。
     */
    private static void demonstrateNested() {
        // 10.1 嵌套 if-else：判断某年是否为闰年
        System.out.println("-- 嵌套 if-else：闰年判断 --");
        int[] years = {2024, 2023, 1900, 2000};
        for (int year : years) {
            System.out.println(year + " 年 " + (isLeapYear(year) ? "是" : "不是") + "闰年");
        }

        // 10.2 嵌套循环：九九乘法表
        System.out.println("-- 嵌套循环：九九乘法表 --");
        for (int i = 1; i <= 9; i++) {
            for (int j = 1; j <= i; j++) {
                System.out.print(j + "x" + i + "=" + (i * j) + "\t");
            }
            System.out.println();
        }

        // 10.3 条件判断与循环结合：统计二维数组中偶数的个数
        System.out.println("-- 条件判断与循环结合：统计二维数组偶数个数 --");
        int[][] matrix = {
                {1, 2, 3},
                {4, 5, 6},
                {7, 8, 9}
        };
        int evenCount = 0;
        for (int[] row : matrix) {
            for (int value : row) {
                if (value % 2 == 0) {   // 循环体内嵌套条件判断
                    evenCount++;
                }
            }
        }
        System.out.println("二维数组中偶数共有 " + evenCount + " 个");
    }

    /** 判断闰年：能被 4 整除但不能被 100 整除，或能被 400 整除。 */
    private static boolean isLeapYear(int year) {
        if (year % 400 == 0) {
            return true;                     // 整百年需能被 400 整除
        } else if (year % 100 == 0) {
            return false;                    // 整百年但不能被 400 整除，不是闰年
        } else {
            return year % 4 == 0;            // 普通年份能被 4 整除即为闰年
        }
    }

    // ==================== 11. 非数字输入异常处理 ====================

    /**
     * 处理用户输入异常：当用户输入非数字时，
     * Integer.parseInt 会抛出 NumberFormatException，
     * 必须用 try-catch 捕获，避免程序崩溃。
     */
    private static void demonstrateInputParsing() {
        String[] inputs = {"42", "0", "-7", "abc", "3.14", " 8 "};

        for (String input : inputs) {
            try {
                int value = Integer.parseInt(input.trim()); // trim 去除首尾空格
                System.out.println("输入 \"" + input + "\" -> 解析成功，值为 " + value);
            } catch (NumberFormatException e) {
                System.out.println("输入 \"" + input + "\" -> 解析失败（非整数）: " + e.getMessage());
            }
        }
    }

    // ==================== 12. 测试用例 ====================

    /** 测试入口：集中运行所有测试用例并汇总结果。 */
    private static void runTests() {
        testIfElse();
        testTernary();
        testSwitch();
        testLoops();
        testBreakAndContinue();
        testNested();
        testLabeledControl();
        System.out.println("\n测试结果: " + passedCount + "/" + totalCount + " 通过");
    }

    /** 测试 1：if-else 与 else-if 链的分支正确性。 */
    private static void testIfElse() {
        check("95 分应判为优秀", gradeForScore(95).equals("优秀"));
        check("82 分应判为良好", gradeForScore(82).equals("良好"));
        check("67 分应判为及格", gradeForScore(67).equals("及格"));
        check("45 分应判为不及格", gradeForScore(45).equals("不及格"));
        check("100 分应判为优秀", gradeForScore(100).equals("优秀"));
        check("60 分应判为及格", gradeForScore(60).equals("及格"));
        check("-5 分应判为非法", gradeForScore(-5).equals("非法分数"));
        check("101 分应判为非法", gradeForScore(101).equals("非法分数"));
    }

    /** 测试 2：三元运算符结果正确。 */
    private static void testTernary() {
        check("三元取两个数较大值", (10 > 20 ? 10 : 20) == 20);
        check("三元取负值较大", (-3 > -8 ? -3 : -8) == -3);
        check("三元判断奇数", (7 % 2 == 0 ? "偶数" : "奇数").equals("奇数"));
    }

    /** 测试 3：switch 各分支与 default。 */
    private static void testSwitch() {
        check("星期一", weekdayName(1).equals("星期一"));
        check("星期日", weekdayName(7).equals("星期日"));
        check("非法星期值", weekdayName(0).equals("非法星期值"));
        check("非法星期值 8", weekdayName(8).equals("非法星期值"));
        check("switch 支持字符串", roleLabel("admin").equals("管理员"));
    }

    /** switch 字符串分支（配合测试用例使用）。 */
    private static String roleLabel(String role) {
        switch (role) {
            case "admin":
                return "管理员";
            default:
                return "其他";
        }
    }

    /** 测试 4：各种循环结构正确执行与终止。 */
    private static void testLoops() {
        // for 循环：1~100 求和
        int sum = 0;
        for (int i = 1; i <= 100; i++) {
            sum += i;
        }
        check("for 循环 1~100 求和为 5050", sum == 5050);

        // while 循环：1~50 求和
        int wSum = 0, j = 1;
        while (j <= 50) {
            wSum += j;
            j++;
        }
        check("while 循环 1~50 求和为 1275", wSum == 1275);

        // do-while：至少执行一次
        int dw = 0, times = 0;
        do {
            times++;
        } while (dw > 0); // 条件一开始就为 false，但仍会执行一次
        check("do-while 至少执行一次", times == 1);
    }

    /** 测试 5：break 与 continue 的效果。 */
    private static void testBreakAndContinue() {
        // break：提前跳出循环
        int cnt = 0;
        for (int i = 0; i < 100; i++) {
            if (i == 10) {
                break;
            }
            cnt++;
        }
        check("break 在 i==10 时跳出，累计 10 次", cnt == 10);

        // continue：跳过偶数累加奇数
        int oddSum = 0;
        for (int i = 1; i <= 10; i++) {
            if (i % 2 == 0) {
                continue;
            }
            oddSum += i;
        }
        check("continue 跳过偶数后奇数之和为 25", oddSum == 25);
    }

    /** 测试 6：嵌套结构与闰年判断。 */
    private static void testNested() {
        check("2024 是闰年", isLeapYear(2024));
        check("2023 不是闰年", !isLeapYear(2023));
        check("1900 不是闰年", !isLeapYear(1900));
        check("2000 是闰年", isLeapYear(2000));

        // 嵌套循环输出乘法表，验证 9x9=81
        int product = 0;
        for (int i = 1; i <= 9; i++) {
            for (int j = 1; j <= i; j++) {
                if (i == 9 && j == 9) {
                    product = i * j;
                }
            }
        }
        check("嵌套循环 9x9 = 81", product == 81);
    }

    /** 测试 7：带标签的 break / continue。 */
    private static void testLabeledControl() {
        // 带标签 break：跳出外层循环
        int visited = 0;
        outer:
        for (int i = 0; i < 5; i++) {
            for (int j = 0; j < 5; j++) {
                visited++;
                if (i == 2 && j == 2) {
                    break outer;
                }
            }
        }
        check("带标签 break 跳出外层循环", visited == 13);

        // 带标签 continue：跳过一次外层迭代
        int sum = 0;
        outer2:
        for (int i = 1; i <= 3; i++) {
            for (int j = 1; j <= 3; j++) {
                if (i == 2 && j == 2) {
                    continue outer2; // 跳过 i==2 这一整体
                }
            }
            sum += i;
        }
        check("带标签 continue 跳过 i==2 后累加 1+3=4", sum == 4);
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
}