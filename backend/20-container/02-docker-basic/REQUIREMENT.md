# Docker 基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

Docker 把容器三件套封装成易用的 CLI 与镜像分发体系：image/dockerfile/run 三概念贯穿日常。掌握镜像与容器的生命周期、常用 run 参数、资源限制与日志查看，就能覆盖 80% 的开发场景。

本任务完成 Docker 核心工作流的完整实操。

## 目标

完成本任务后，你将能够：
- 管理镜像与容器全生命周期（pull/run/ps/stop/rm/rmi）
- 熟练使用 run 高频参数（-d/-p/-v/-e/--name/--restart）
- 限制容器资源并验证
- 用 exec/logs/inspect 排查容器问题

## 功能需求

1. **生命周期实操（docker-lab.md，逐命令留痕）**
   - 镜像：pull/search/images/tag/save-load（导出导入）
   - 容器：run 前台与后台、交互式（-it）、自动删除（--rm）
   - 停止/启动/重启/暂停、rm -f、批量清理（prune 系列）
2. **高频参数实验**
   - -p 端口映射、-v 挂载、-e 环境变量、--network、--name/--hostname
   - --restart=always 与手动 stop 的行为差异（restart 策略不覆盖手动停止）
3. **资源限制（docker-run-limits.md）**
   - --cpus/--memory/--memory-swap 限制下压测观察（复用容器基础的压力脚本）
   - docker stats 实时观察
4. **排查三件套**
   - docker logs（-f/--tail）、docker exec -it 进容器、docker inspect 解读（IP/挂载/重启策略）
   - 进容器观察"容器内 ps 视角"并解读
5. **镜像瘦身观察**
   - 对比 ubuntu 与 alpine 基础镜像大小；docker history 查看镜像层构成

## 输入

- Docker 24+ 环境（docker compose 已装）
- 压测程序（busybox dd 或自定义）

## 输出

- docker-lab.md（生命周期+参数）、limits 文档、排查案例记录

## 约束

1. 全部实验可脚本重放（lab-*.sh）
2. 容器命名规范（lab- 前缀），实验后 docker rm -f 清理
3. inspect 输出只粘贴关键片段

## 性能要求

- 资源限制实验数据完整（限制前后 CPU/内存对比）

## 异常情况

- 端口冲突的报错与排查（lsof/ss 定位占用者）
- 内存超限容器被 OOM Kill 的 docker inspect OOMKilled 标志验证

## 验收标准

1. 生命周期与参数实验全部留痕
2. restart 策略三种情况（崩溃/手动停/重启宿主）行为正确
3. 资源限制数据齐全（含 OOM 场景）
4. 排查三件套案例完整
5. 环境清理完成（docker ps -a 无 lab- 残留）

## 测试要求

1. --rm 容器崩溃退出的自动清理验证
2. -v 匿名卷与命名卷的残留差异（prune 行为）
3. docker logs 对多进程容器（supervisor 风格）的输出聚合行为

## 交付要求

1. `docker-lab.md`、`docker-run-limits.md`
2. 实验脚本目录
3. 清理记录

## 提示

- 镜像是只读层，容器是可写层——docker diff 能看到容器改了哪些文件
- --restart=always 在 docker daemon 重启后会拉起容器，手动 stop 除外（策略记忆点）
- exec 进容器排查时记得它不会重置环境变量到镜像默认（inspect 看 Env）
- stats 是快速体检，生产环境要接 cAdvisor/Prometheus（后续任务）
