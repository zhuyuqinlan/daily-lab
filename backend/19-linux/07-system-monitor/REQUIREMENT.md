# 系统监控

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

CPU、内存、磁盘、网络四类资源是服务器健康的四大体征。top/vmstat/iostat/sar/free 各有视角：load 与 CPU 使用率的区别、buffer/cache 的角色、iowait 的含义，是性能排障的解读基本功。

本任务在受控压力下完成四资源的观察与解读。

## 目标

完成本任务后，你将能够：
- 用 top/uptime 解读 load average 与 CPU 各列（us/sy/wa）
- 用 free/vmstat 解读内存与交换行为
- 用 iostat/sar 解读磁盘 IO 瓶颈
- 完成一次"CPU 忙"与"IO 忙"的鉴别诊断

## 功能需求

1. **CPU 观察（cpu-lab.md）**
   - 压测工具（stress 或自写循环）制造：纯计算、多任务上下文切换两种负载
   - top/vmstat 1 采样解读：us/sy/id/wa 各列变化，load 与核数关系
2. **内存观察（mem-lab.md）**
   - free -h 的 buffer/cache/buff/cache 语义；available 与 free 的区别
   - 制造内存压力：观察 available 下降、swap 行为（vmstat 的 si/so）
   - OOM 记录：/var/log/messages 或 dmesg 中 oom-killer 日志样例
3. **磁盘 IO 观察（io-lab.md）**
   - dd/fio（或大文件拷贝）制造顺序写压力，iostat -x 1 看 util、await、w/s
   - 随机 vs 顺序 IO 的 iostat 指标对比
4. **网络观察**
   - iperf3（或大文件传输）下的 sar -n DEV/iftop 流量观察
5. **综合诊断报告（perf-diagnosis.md）**
   - 两个"疑难现场"（脚本制造）：CPU 忙 vs IO 忙，各用 ≥3 条命令证据链定位

## 输入

- stress/dd/iperf3 工具（安装记录）
- 容器/虚拟机环境（记录资源规格）

## 输出

- 四个资源实验文档 + 诊断报告

## 约束

1. 压测在实验环境进行，时长与资源可控（单次 ≤2 分钟）
2. 每个结论必须有两类工具交叉验证（如 top+vmstat）
3. 记录实验机的硬件规格（核数/内存/磁盘类型）

## 性能要求

- 无特殊性能要求，重点在于解读准确

## 异常情况

- OOM 实验需控制内存大小避免影响宿主（容器 memory limit 演示）
- sar 未开启 sysstat 采集时的手动采样替代

## 验收标准

1. load 与 CPU 使用率的关系解释正确
2. 内存实验中 buffer/cache 与 swap 行为解读正确
3. 顺序/随机 IO 的 iostat 指标差异数据齐全
4. 两个诊断现场的证据链完整（≥3 命令）
5. 工具安装与环境记录完整

## 测试要求

1. 单核饱和时 load 的爬升曲线记录
2. vmstat 的 r 队列长度与 CPU 饱和的关系
3. iowait 高时的线程栈定位（ps -eo stat 含 D 状态进程）

## 交付要求

1. `cpu-lab.md`、`mem-lab.md`、`io-lab.md`
2. `perf-diagnosis.md`
3. 压测脚本与采样原始输出

## 提示

- load 是"可运行+不可中断(D)任务数"，D 状态暴涨会把 load 顶高而 CPU 却闲
- free 的 available 才是"能分给新进程的量"，别盯着 free 列
- iowait 高≠磁盘慢：先确认有 IO 等待的进程（D 状态）再下结论
- 四步法：现象→资源定位→进程定位→代码定位（ps -o stat 是资源到进程的桥）
