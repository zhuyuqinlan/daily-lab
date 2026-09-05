# 容器基础

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

容器 = 进程隔离（Namespace）+ 资源限制（Cgroups）+ 分层文件系统（OverlayFS）。它不是轻量虚拟机——容器内进程就是宿主机进程，只是被"关进了隔离的笼子"。理解三件套才能解释"容器里 ps 看到什么""容器为何能被限流"。

本任务用底层工具手工制造一个"迷你容器"，建立正确心智模型。

## 目标

完成本任务后，你将能够：
- 说出容器三技术底座（Namespace/Cgroups/OverlayFS）的职责
- 用 unshare 手工创建隔离进程并观察差异
- 用 cgroups 限制进程 CPU/内存并验证效果
- 解释容器与虚拟机的本质区别

## 功能需求

1. **Namespace 实验（ns-lab.md）**
   - `unshare --pid --fork --mount-proc bash`：容器内 ps 只看到自己
   - 逐个 Namespace 验证：pid/net/mnt/uts/ipc/user，每个记录内外对比输出
2. **Cgroups 实验（cg-lab.md）**
   - cgroup v2：创建组、cpu.max 设 50%、运行 CPU 忙程序观察被限流（top 采样）
   - memory.max 设 100MB：分配超限触发 OOM 的记录
3. **OverlayFS 实验**
   - 手动 mount -t overlay：lower/upper/worker 三层，写入文件观察 upper 变化与合并视图
   - 删除 lower 层文件的 whiteout 现象观察
4. **对比笔记（container-vs-vm.md）**
   - 容器 vs 虚拟机：隔离级别、性能开销、启动时间、镜像大小、安全边界
   - 用数据说话：同机器两技术的启动时间与内存占用实测

## 输入

- Linux 宿主（虚拟机推荐，需 root）
- 实验脚本与 busybox/rootfs 基础目录

## 输出

- 三个实验文档 + 对比笔记

## 约束

1. 需 root 与内核 ≥5.x（cgroup v2 验证：stat -fc %T /sys/fs/cgroup）
2. 实验后清理 cgroup/mount（列出清理命令）
3. 每个结论附命令输出

## 性能要求

- 无特殊性能要求，重点在于机制理解

## 异常情况

- cgroup v1 环境的差异记录（控制器挂载路径不同）
- unshare 某些 Namespace 需要内核配置支持，报错时的替代方案记录

## 验收标准

1. 五类 Namespace 的内外对比证据齐全
2. CPU 限流与内存 OOM 行为实测记录
3. Overlay 三层合并与 whiteout 观察正确
4. 对比笔记有实测数据支撑
5. 环境清理完整

## 测试要求

1. 容器内 hostname 修改（UTS）不影响宿主的验证
2. cpu.max 的 period/quota 参数含义与换算
3. Overlay 下同路径文件在 upper 覆盖 lower 的行为

## 交付要求

1. `ns-lab.md`、`cg-lab.md`
2. Overlay 实验脚本与 `container-vs-vm.md`
3. 清理清单

## 提示

- ps 在新 PID Namespace 里只看到自己是"1 号进程"的直接体现
- cgroup v2 统一挂载在 /sys/fs/cgroup，mkdir 即建组
- Overlay 的 lower 只读、upper 可写，容器删除文件其实是 upper 里放白out标记
- 容器的安全边界弱于 VM：共享内核意味着内核漏洞可能逃逸（笔记里点名）
