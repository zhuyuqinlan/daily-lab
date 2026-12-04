# MyBatis-Plus 实战

> **优先级：P0** | 实际工作中比原生 MyBatis 更常用，面试常问

## 学习目标
- 理解 MyBatis-Plus 相比 MyBatis 的增强点
- 用 MyBatis-Plus 完成单表 CRUD 零 SQL 开发
- 掌握条件构造器（QueryWrapper / LambdaQueryWrapper）的用法
- 实现分页查询、逻辑删除、自动填充、乐观锁等常用功能

## 学习内容
- MyBatis-Plus 核心：BaseMapper、IService、ServiceImpl
- 条件构造器：QueryWrapper、LambdaQueryWrapper、UpdateWrapper
- 分页插件：PaginationInnerInterceptor 配置与使用
- 逻辑删除：@TableLogic 注解、全局配置
- 自动填充：MetaObjectHandler 实现 createTime/updateTime 自动注入
- 乐观锁：@Version 注解、OptimisticLockerInnerInterceptor
- 代码生成器：MyBatis-Plus Generator 自动生成 Entity/Mapper/Service/Controller
- 与原生 MyBatis 混用：复杂 SQL 仍写 XML，简单操作用 MP

## 验收标准
- [ ] 在项目中集成 MyBatis-Plus，完成一张表的完整 CRUD（零 SQL）
- [ ] 用 LambdaQueryWrapper 实现多条件动态查询
- [ ] 配置分页插件，实现分页查询并返回总数
- [ ] 实现逻辑删除（删除标记字段，查询自动过滤）
- [ ] 实现 createTime/updateTime 自动填充
- [ ] 能在面试中说清 MyBatis-Plus 与 MyBatis 的关系、BaseMapper 的实现原理
- [ ] 能说出什么场景用 MP 自动方法、什么场景仍需手写 XML
