# 日期时间

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

时间处理是出 bug 最多基础设施之一：时区、夏令时、闰年、线程安全。java.util.Date 与 Calendar 设计糟糕且线程不安全，Java 8 的 java.time（JSR-310）以不可变类型与时区模型彻底解决。老代码中的 Date 互操作仍是日常。

本任务掌握 java.time 核心 API 与老类型转换，处理时区与格式化的典型坑。

## 目标

完成本任务后，你将能够：
- 区分 LocalDate/LocalTime/LocalDateTime/Instant/ZonedDateTime 的适用场景
- 正确处理时区转换与 UTC 纪元时间
- 用 DateTimeFormatter 安全解析与格式化
- 在 Date/Calendar 与 java.time 间互转

## 功能需求

1. **核心 API 练习（DateTimeBasics.java）**
   - 计算两个 LocalDate 之间的天数与"整月差"（Period）
   - 判断闰年与月末日期（Year.isLeap、withDayOfMonth/lastDayOfMonth）
   - Instant 与 LocalDateTime 的互转（含系统时区与指定时区两种）
2. **时区实验（TimeZoneDemo.java）**
   - 同一时刻在 UTC、Asia/Shanghai、America/New_York 的表示对比
   - 演示"仅日期不含时区"的歧义（生日跨时区含义不同）
3. **格式化与互操作（DateInterop.java）**
   - DateTimeFormatter 按 "yyyy-MM-dd HH:mm:ss" 与 ISO 格式解析/输出
   - Date ↔ Instant ↔ LocalDateTime 完整转换链； SimpleDateFormat 线程不安全实验（多线程并发格式化出现异常或错误结果）

## 输入

- 程序内定义的日期数据与固定时区常量
- 字符串日期用例：合法、非法、边界（闰年 2 月 29）

## 输出

- 各实验控制台输出，时间点用 ISO-8601 展示
- 并发格式化实验的异常/错误输出记录

## 约束

1. 使用 Java 8 或更高版本；新代码一律 java.time，Date 仅用于互操作演示
2. 格式化必须显式指定 Locale 或使用 ISO 常量
3. 时区使用 ZoneId，禁止 three-letter 缩写（如 CST）

## 性能要求

- 无特殊性能要求，重点在于正确性

## 异常情况

- 解析非法日期（2023-02-29）抛 DateTimeParseException 并捕获演示
- SimpleDateFormat 并发实验的异常需捕获记录，不可让进程崩溃

## 验收标准

1. Period 与天数差结果正确（含跨月跨年用例）
2. 三个时区展示的是同一时刻（epoch 秒一致）
3. Date 互转链往返无偏移（毫秒级一致）
4. SimpleDateFormat 不安全实验有可复现证据
5. 编译运行无错误

## 测试要求

1. 闰年 2024-02-29 的解析与加一年（2025-02-28 或报错？写清 API 行为）
2. DST 切换日（纽约 3 月第二个周日）的加减小时行为观察
3. 全部非法字符串用例的异常路径

## 交付要求

1. `DateTimeBasics.java`、`TimeZoneDemo.java`、`DateInterop.java`
2. 附编译运行命令
3. 输出与时区结论记录

## 提示

- Instant 是"时间线上的点"，LocalDateTime 是"墙上的钟"，混淆是时区 bug 之源
- Date.toInstant() 与 Date.from(instant) 是互转的桥
- DateTimeFormatter 不可变可安全共享，SimpleDateFormat 恰恰相反
- 加减日期用 plusDays/plusMonths，自动处理月末与闰年
