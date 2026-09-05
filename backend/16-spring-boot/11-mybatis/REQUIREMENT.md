# MyBatis 集成与原理

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

MyBatis-Plus 是国内 Java 持久层的事实标准：Mapper 接口不用写实现类就能执行 SQL（动态代理——复用 07-14）、#{} 与 ${} 的注入边界、一二级缓存的取舍都是高频考点。本任务完成集成、原理验证与对比。

## 目标

完成本任务后，你将能够：
- 集成 MyBatis-Plus 并理解 Mapper 代理的工作原理
- 正确使用 #{} 与 ${} 并复现注入差异
- 验证一二级缓存的行为与生产建议
- 对比 MyBatis 与 JdbcTemplate 的取舍

## 功能需求

1. **集成与 CRUD（mybatis-demo/）**
   - mybatis-plus-boot-starter 集成（复用 16-01 自动配置理解）；BaseMapper CRUD/条件构造器/分页插件
   - 对接 11-database 的菜谱表（复用 schema）
2. **Mapper 代理原理（mapper-proxy-lab.md）**
   - 验证 Mapper 对象的真实类型（$Proxy——复用 07-14 的动态代理知识）
   - 调用链走读：getMapper→MapperProxy.invoke→定位 SQL→SqlSession 执行（图解）
3. **#{} 与 ${}（sql-inject-lab.md）**
   - 预编译占位 vs 字符串拼接的产物对比（日志 SQL 对照）
   - 注入载荷验证：${orderBy} 与 ${column} 的注入复现与修复（白名单——复用 17-03 载荷）
4. **缓存实验（cache-lab.md）**
   - 一级缓存：同 SqlSession 相同查询命中（命中率观察）；update 后失效验证
   - 二级缓存：namespace 级开启、跨 session 命中、多表更新脏数据风险——生产建议（关闭或谨慎）
5. **对比记录（mybatis-vs-jdbc.md）**
   - 与 15-08 JdbcTemplate 的对照：样板量/类型安全/SQL 控制力/学习成本

## 输入

- 11-database 的库表与 MySQL/H2 环境
- mybatis-plus-boot-starter

## 输出

- 集成工程、原理实验、对比文档

## 约束

1. Mapper 代理验证必须真实（打印类名与调用链——禁只写结论）
2. 注入载荷复用 17-03 的靶场载荷（安全知识联动）
3. 二级缓存实验含"脏数据风险"的复现（多表更新场景）

## 性能要求

- 分页查询（10 万行表）物理分页 P95 ≤50ms

## 异常情况

- 一级缓存在开启新 SqlSession 后失效的行为验证
- ${} 排序字段白名单外值的拒绝验证
- BaseMapper 空指针（Mapper 未扫描）的排查路径

## 验收标准

1. 集成与 CRUD/分页全部可用
2. Mapper 代理原理验证通过（类型证据）
3. 注入对照实验完整
4. 缓存两级行为与生产建议明确
5. 对比文档结论合理

## 测试要求

1. 代理类型证据截图
2. 注入载荷对照记录
3. 缓存命中/失效实验记录

## 交付要求

1. mybatis-demo/ 工程
2. 三份实验文档
3. 对比存档

## 提示

- "Mapper 接口为什么不用写实现类"的答案就是 07-14 的动态代理：MyBatis 在运行时生成 $Proxy，把方法名翻译成 SQL 定位键——学过的知识直接变现
- #{} 与 ${} 的分界："值用 #、结构（表名/排序字段）才用 $ 且必须白名单"——一句话守住 SQL 注入的门（呼应 17-03）
- 二级缓存的生产建议是"默认关"：多表关联下 namespace 级缓存的脏数据风险大于收益——除非彻底理解失效链
- MyBatis-Plus 的 BaseMapper 是"约定优于配置"的又一案例：方法名即语义（selectById），框架负责翻译
