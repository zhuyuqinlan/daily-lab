# Docker Compose

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

真实应用是多容器协作（应用+数据库+缓存+队列）。Compose 用一个 YAML 声明整套环境：服务、网络、卷、依赖顺序、健康检查、一键起停。本地开发与测试环境标准化全靠它。

本任务编写一个完整的多服务 compose 工程，覆盖依赖、健康、扩展与环境差异。

## 目标

完成本任务后，你将能够：
- 编写含依赖/健康检查/资源限制的 compose 文件
- 管理多服务生命周期与日志
- 用 profiles/多文件覆盖区分 dev/prod 环境
- 排查多容器协作的启动顺序问题

## 功能需求

1. **compose 工程搭建（compose.yaml）**
   - 服务四件：app（Spring Boot）、mysql、redis、nginx（反向代理 app）
   - depends_on + healthcheck + condition: service_healthy 的启动顺序控制
   - 自定义网络（app-net）隔离，mysql 不暴露宿主端口（仅内网）
2. **卷与配置**
   - named volume 持久化 mysql 数据：down -v 与 down 的数据差异验证
   - bind mount 挂载 app 配置文件，改配置重启生效
3. **健康检查体系**
   - mysql/redis 的 healthcheck 命令；app 的 /health 端点轮询
   - unhealthy 时 depends_on 的阻塞行为观察（condition 验证）
4. **环境区分（compose.prod.yaml 覆盖）**
   - dev：代码 bind mount + debug 端口；prod：资源限制（deploy.resources 或 mem_limit）、restart: always
   - docker compose -f 两文件叠加的合并规则验证
5. **运维命令清单（compose-lab.md）**
   - up -d/--build、ps、logs -f 组合、exec、down/-v、top、事件（events）观察
   - 一个服务崩了对其余服务的影响记录

## 输入

- 04 任务的 Java 应用镜像
- mysql/redis/nginx 官方镜像

## 输出

- compose 工程目录、lab 文档、启动顺序时间线

## 约束

1. compose v2 语法（无 version 字段），单文件可起全部服务
2. 服务间只走网络别名，禁止容器 IP 硬编码
3. 密码等敏感值用 .env 文件（.gitignore 排除）注入

## 性能要求

- 全栈冷启动到 app healthy ≤2 分钟（记录分阶段耗时）

## 异常情况

- app 比 mysql 先起的经典失败：healthcheck 修复前后对比
- mysql 数据卷属主/初始化脚本只执行一次的语义验证

## 验收标准

1. 四服务全部 healthy 且启动顺序正确（时间线证据）
2. down 后数据持久、down -v 后重置行为验证
3. dev/prod 两 profile 行为差异生效
4. 配置文件改动重启生效
5. 运维命令清单实操齐全

## 测试要求

1. 单服务重建（up -d --build app）不影响其他容器
2. mysql healthcheck 失败注入（错误密码）时的连锁行为
3. 网络隔离验证：外部容器无法直连 mysql（未入网）

## 交付要求

1. `compose.yaml`、`compose.prod.yaml`、`.env.example`
2. `compose-lab.md`
3. 初始化 SQL 与 nginx 配置

## 提示

- depends_on 只管启动顺序不管就绪，healthcheck+condition 才是就绪等待
- named volume 归 docker 管（docker volume ls），bind mount 归宿主管——备份策略不同
- 多文件叠加是"基础+差异"模式，prod 只写增量
- logs -f mysql app 可同时跟多服务日志，排障效率翻倍
