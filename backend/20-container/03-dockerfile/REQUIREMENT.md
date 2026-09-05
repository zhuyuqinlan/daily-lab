# Dockerfile

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Dockerfile 是镜像的源代码。写好它考验的是对分层缓存、构建上下文、多阶段构建的理解：差的 Dockerfile 构建慢、镜像肥、安全性差。Java 应用的典型痛点是"一个 300MB 基础镜像 + 全量 JDK"被多阶段+JRE 瘦身解决。

本任务从原始到优化迭代三个版本，量化每次优化收益。

## 目标

完成本任务后，你将能够：
- 编写规范 Dockerfile 并解释每条指令的层行为
- 用分层缓存策略加速构建
- 用多阶段构建压缩 Java 应用镜像
- 按 COPY --chown/非 root 用户等要求加固镜像

## 功能需求

1. **v1 原始版（v1.Dockerfile）**
   - 基于 ubuntu:22.04，apt 装 JDK，COPY 整个工程，mvn 打包在容器内执行
   - 记录：镜像大小、构建时间（二次构建无缓存时间）
2. **v2 缓存优化版（v2.Dockerfile）**
   - 依赖文件（pom.xml）先行 COPY + 依赖层缓存，源码变更不重拉依赖
   - .dockerignore 排除 target/、.git/ 等；记录构建时间对比
   - 指令层行为实验：RUN 写文件后下层删除不减小镜像的证明（层只增不减）
3. **v3 生产版（v3.Dockerfile）**
   - 多阶段：builder（JDK+maven）→ runtime（JRE 精简镜像，如 eclipse-temurin:17-jre-alpine 或 distroless）
   - 非 root 用户运行、HEALTHCHECK、COPY --chown、时区与编码设置
   - JVM 容器感知参数（-XX:MaxRAMPercentage）写入启动命令
4. **验证清单（dockerfile-lab.md）**
   - 三版镜像大小/构建时间对照表
   - 容器内 id（非 root）、healthcheck 状态、日志输出到 stdout 的验证
   - 层缓存命中实验：改源码与改 pom 两种场景的构建时间

## 输入

- 一个简单 Spring Boot（或纯 Java）Maven 工程
- Docker 环境

## 输出

- 三个 Dockerfile、对照表、实验记录

## 约束

1. 三版必须都能运行同一业务入口
2. .dockerignore 必须生效（构建上下文大小对比：docker build 输出）
3. v3 镜像 ≤200MB（Java 17 JRE 路线）

## 性能要求

- v3 相比 v1 镜像体积减少 ≥60%（记录数据）
- 源码小改后 v2/v3 增量构建 ≤30 秒（依赖缓存生效）

## 异常情况

- alpine 与 glibc JDK 的兼容问题记录（musl）
- 非 root 用户写日志/临时目录的权限问题与修复

## 验收标准

1. 三版对照表数据完整
2. 层缓存命中实验两种场景行为正确
3. v3 安全加固项全部验证（非 root/healthcheck/参数）
4. .dockerignore 生效（上下文体积变化）
5. 三版应用行为一致

## 测试要求

1. RUN 两条命令合并（&&）与分写的层数与镜像差异
2. ENTRYPOINT 与 CMD 的差异（run 覆盖实验）
3. ENV 与 ARG 的作用域与持久化差异

## 交付要求

1. `v1/v2/v3.Dockerfile`、`.dockerignore`
2. `dockerfile-lab.md`（含对照表）
3. 构建与验证脚本

## 提示

- 缓存以"指令+上下文哈希"为单位，易变的 COPY 放最后
- 多阶段构建让构建工具链不进最终镜像，是瘦身的最大杠杆
- alpine 的 musl 与部分 Java 原生库不兼容，temurin alpine 版已适配要验证
- 容器日志黄金法则：只写 stdout/stderr，交给 docker logs 或采集器
