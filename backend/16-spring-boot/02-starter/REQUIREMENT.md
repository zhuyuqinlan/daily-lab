# Starter

## 学习目标
- 说明 Starter 与 autoconfigure 模块的职责划分（依赖聚合 vs 条件装配）
- 解析 spring-boot-starter-web 的依赖树（mvn dependency:tree），指出它拉进了哪些组件
- 按"空 starter + autoconfigure 模块"的官方模式搭建双模块工程
- 为 Starter 编写配置属性类与元数据（additional-spring-configuration-metadata.json）
- 在使用方应用中通过修改 application.yml 切换 Starter 的行为，不改一行代码
- 编写 Starter 的单元测试（ApplicationContextRunner）
