---
title: 计算机基础自学文档树
updated: '2026-12-30'
description: 从零基础可动手实验的数据结构算法、操作系统网络、Linux/Git/Docker 入门教程到原理深挖专题的分层自学地图
---

# 计算机基础自学文档树 {#cs-basics-tree}

这里的笔记按「**直觉入门与动手实操 → 核心框架梳理 → 底层机制深挖**」分层组织。如果你打开网页是想**真正学会一门知识、能独立敲出代码和跑出实验现象**，请从下面三篇零基础自读教程开始，不必先背面试题。

## 阶段学习路径表（零基础推荐阅读顺序） {#learning-path}

| 阶段顺序 | 学习文档 | 解决什么困惑 | 建议前置 | 动手实验产出 |
| --- | --- | --- | --- | --- |
| **第 1 站** | [第 1 课：数据结构与算法从零通关](/cs-basics/data-structure-start) | 听到「大 O、栈、链表、递归、二分、DP」就发懵，不知道代码为什么要这么写、怎么跑起来 | 会一点基础编程概念（变量、if/for 循环即可），本机装好 JDK 17 | 亲手在 IDE 跑出反转链表、单调栈、哈希两数之和、树遍历与最大深度、闭区间二分、归并排序、爬楼梯与打家劫舍完整 Java 程序，完成 4 道 LeetCode 练习 |
| **第 2 站** | [第 2 课：操作系统与计算机网络直觉入门](/cs-basics/os-net-start) | 搞不懂进程线程区别、为什么银行余额会扣错、虚拟内存干嘛的、三次握手/四次挥手、NAT 与端口号、粘包和 HTTP 演进 | 无强制前置；对写代码和打开网页有日常体感即可 | 在 PowerShell / macOS / Linux 终端亲手执行 `ping`、`curl -v` 看 TLS 握手、`dig/nslookup`、`netstat/ss/lsof` 查端口监听并解读真实输出 |
| **第 3 站** | [第 3 课：Linux、Git 与 Docker 实操上手](/cs-basics/linux-git-start) | 见到黑底白字终端和 Git 报错就慌，不知道 `rm -rf` 多危险、commit 撤不回、容器镜像和 Dockerfile 怎么玩 | 完成第 2 站（或在电脑上装好 WSL2 / Docker Desktop） | 装好 WSL2 Ubuntu，写出自动筛 ERROR 的管道命令与 `backup.sh` 脚本，手动制造并解决一次 Git 冲突、用 `revert` 回滚，跑通 Nginx 容器、前端多阶段 Dockerfile 与 `compose.yaml`（网站 + MySQL） |
| **第 4 站** | [数据结构与算法套路](/cs-basics/algorithm) + [操作系统、网络与 Linux/Git/Docker](/cs-basics/os-network) | 有了直觉后想把知识收拢成解题框架与原理速查体系（滑窗、回溯、LRU、TCP 机制、Nginx 反代） | 完成第 1~3 站入门教程 | 独立默写双指针/滑窗/LRU 模板，口述三次握手与 HTTPS 流程，配通 Nginx 反向代理配置 |
| **第 5 站** | [计算机网络深入与抓包排障](/cs-basics/network-deep)、[操作系统深入与 Linux 性能调优](/cs-basics/os-linux-deep)、[算法进阶专题与手撕代码模板](/cs-basics/algorithm-advanced) | 线上连接超时/丢包、CPU 飙高 100%、OOM 被杀怎么定位；图论、并查集、背包 DP 等进阶算法怎么手撕 | 第 4 站框架已梳理清楚，最好有真实 Linux 环境 | 用 `tcpdump` / `ss` / `curl -w` 抓包定位网络慢请求，用 `top` / `pidstat` / `jstack` 定位 Java CPU 飙高，手写最小堆、拓扑排序与 Dijkstra |

## 文档树目录（展开到小节锚点） {#doc-tree}

### 第 1 课：数据结构与算法从零通关（`/cs-basics/data-structure-start`） {#tree-ds-start}

- [第 1 课：数据结构与算法从零通关](/cs-basics/data-structure-start)
  - [1. 复杂度直觉：不拿秒表，怎么预判代码快慢](/cs-basics/data-structure-start#complexity)（大 O 对比表、循环计数反例、动态数组均摊扩容）
  - [2. 数组与链表：连续停车场 vs 寻宝地图](/cs-basics/data-structure-start#array-linked-list)（ASCII 内存图、单链表反转完整 Java、Floyd 快慢指针判环）
  - [3. 栈与队列：撤销键与排队打饭](/cs-basics/data-structure-start#stack-queue)（`ArrayDeque` 栈与队列 API、单调栈逐行 dry-run、三种括号匹配失败场景）
  - [4. 哈希表：按编号直达的储物柜](/cs-basics/data-structure-start#hash-table)（冲突与负载因子、两数之和暴力 vs 哈希对照、异位词分组）
  - [5. 树与递归：相信你的分身](/cs-basics/data-structure-start#tree-recursion)（四种遍历、递归调用栈展开图、最大深度分治三步）
  - [6. 二分查找与双指针：剪枝砍掉一半](/cs-basics/data-structure-start#binary-search)（闭区间不变量防死循环、二分吃香蕉速度、对撞双指针）
  - [7. 排序与动态规划入门：拆小与记答案](/cs-basics/data-structure-start#sort-dp)（归并排序递归树与完整代码、DP 三步法、爬楼梯与打家劫舍逐格填表）
  - [8. 动手练习（LeetCode 21 / 121 / 155 / 102 带折叠提示）](/cs-basics/data-structure-start#practice) · [后续进阶入口](/cs-basics/data-structure-start#next-steps)

### 第 2 课：操作系统与计算机网络直觉入门（`/cs-basics/os-net-start`） {#tree-os-net-start}

- [第 2 课：操作系统与计算机网络直觉入门](/cs-basics/os-net-start)
  - [1. 进程与线程：一家工厂和厂里的工人](/cs-basics/os-net-start#process-thread)（多线程内存图、源码到进程加载、栈与堆地址布局、上下文切换书签类比、系统调用柜台类比）
  - [2. 进程间通信（IPC）与多线程同步：抢钱与死锁](/cs-basics/os-net-start#ipc-sync)（四种 IPC 直觉、余额 100 各取 80 交错时序图、Mutex 临界区、死锁四条件与固定顺序加锁）
  - [3. 虚拟内存：给每个进程发一张「假房产证」](/cs-basics/os-net-start#virtual-memory)（页表 VPN+偏移 4KB 拆解图、缺页中断、Swap 与 OOM Killer 联系）
  - [4. 网络分层与一次 HTTPS 请求全景旅程](/cs-basics/os-net-start#network-journey)（寄快递串起五层模型、`https://example.com` 从 DNS/ARP 到四次挥手全景图）
  - [5. IP、子网掩码、NAT 与端口：门牌号和房间号](/cs-basics/os-net-start#ip-port)（三段私有 IP、传达室 NAT、CIDR `/24` 与 `/26` 计算、常见端口表与五元组）
  - [6. TCP vs UDP：可靠专车与自行车送信](/cs-basics/os-net-start#tcp-udp)（三次握手 seq/ack 图与为什么不是两次/四次、四次挥手全双工关闭、TIME_WAIT 等 2MSL 原因）
  - [7. TCP 可靠性机制：重传、窗口与拥塞控制](/cs-basics/os-net-start#tcp-reliability)（序号确认与超时重传、滑动窗口、`rwnd` 与 `cwnd`、慢启动/拥塞避免/乘性减 ASCII 曲线）
  - [8. 粘包与半包：水管里的水，没有天然的一杯一杯](/cs-basics/os-net-start#sticky-packet)（粘包拆包原因图与固定长度/分隔符/长度前缀三种方案）
  - [9. UDP 适用场景、HTTP 演进与 HTTPS 安全](/cs-basics/os-net-start#udp-http-tls)（QUIC、HTTP/1.1 → 2 → 3 队头阻塞消除史、对称/非对称加密与 CA 信任链）
  - [10. 动手实验：亲眼看看你的电脑在干什么](/cs-basics/os-net-start#hands-on-lab)（`ipconfig`/`ip addr`、`ping`、`nslookup`/`dig`、`curl -v` 与 `-w` 计时、`netstat`/`ss`/`lsof`）
  - [11. 动手练习](/cs-basics/os-net-start#practice) · [后续深入入口](/cs-basics/os-net-start#next-steps)

### 第 3 课：Linux、Git 与 Docker 实操上手（`/cs-basics/linux-git-start`） {#tree-linux-git}

- [第 3 课：Linux、Git 与 Docker 实操上手](/cs-basics/linux-git-start)
  - [1. 为什么程序员必须会 Linux？怎么快速拥有一个 Linux？](/cs-basics/linux-git-start#why-linux)（WSL2 `wsl --install` 分步安装、macOS 终端与云服务器）
  - [2. Bash 基础 15 个命令分组精讲](/cs-basics/linux-git-start#bash-commands)（目录导航、`mkdir -p`/`cp`/`mv` 与 `rm -rf` 安全警告、`tail -f`、`>`/`>>`/管道 `|` 筛 ERROR 日志实验）
  - [3. 文件权限：`-rw-r--r--` 到底在说什么](/cs-basics/linux-git-start#permissions)（rwx 逐字符拆解、`chmod 755`/`644` 计算、`chown` 与 `sudo` 安全边界）
  - [4. 进程管理与软件包安装](/cs-basics/linux-git-start#process-pkg)（`ps aux`/`top`、`kill -15` 优雅停机 vs `kill -9` 强杀、`nohup`/`jobs`/`fg`、`lsof -i :8080`、`apt`/`dnf`）
  - [5. Shell 脚本小实战：自动打包备份脚本 `backup.sh`](/cs-basics/linux-git-start#shell-script)（`set -euo pipefail`、参数 `$1` 校验、`tar -czf` 按日期打包）
  - [6. Git 从零到协作：四个区、分支与解冲突](/cs-basics/linux-git-start#git-basic)（四区流转图、`user.name` 配置、`.gitignore`、书签分支、制造并解决冲突标记、push 与 Pull Request）
  - [7. Git 后悔药专题：改错了怎么救？](/cs-basics/linux-git-start#git-undo)（`--amend`、`restore --staged`、`reset --soft/mixed`、为什么公共分支只能用 `revert` 不能 `push -f`）
  - [8. Docker 容器入门：把「运行环境」一起打包的集装箱](/cs-basics/linux-git-start#docker-intro)（镜像与容器、Docker Desktop WSL2 后端、Nginx 五大命令实操、`-p 8080:80` 原理）
  - [9. 亲手写 Dockerfile：多阶段构建部署前端静态站](/cs-basics/linux-git-start#dockerfile-practice)（`node:22-alpine` 构建到 `nginx:alpine` 托管 `dist`、`.dockerignore`、分层缓存优化）
  - [10. `compose.yaml`：一键拉起「网站 + 数据库」组合](/cs-basics/linux-git-start#compose)（web + MySQL 编排、服务名内部 DNS 互访、`volumes` 持久化与 `docker compose up/down`）
  - [11. Linux + Git + Docker 一条龙实战作业](/cs-basics/linux-git-start#final-project) · [后续进阶入口](/cs-basics/linux-git-start#next-steps)

### 核心框架专题（已有笔记） {#tree-core}

- [数据结构与算法套路](/cs-basics/algorithm)
  - [基础数据结构](/cs-basics/algorithm#基础数据结构)（复杂度速查与选型、链表解题四板斧）
  - [树与递归](/cs-basics/algorithm#树与递归)
  - [高频算法套路](/cs-basics/algorithm#高频算法套路)（双指针、滑动窗口、二分查找与 LRU、回溯、DP 与单调栈/BFS）
  - [面试刷题与手撕策略](/cs-basics/algorithm#面试策略)
- [操作系统、网络与 Linux / Git / Docker](/cs-basics/os-network)
  - [操作系统核心](/cs-basics/os-network#操作系统核心)（进程线程、调度与死锁排查、内存管理与虚拟内存）
  - [TCP / UDP 与可靠传输](/cs-basics/os-network#tcp-udp)（可靠传输机制、拥塞控制与高频问答）
  - [HTTP / HTTPS 与 TLS](/cs-basics/os-network#http-https)（TLS 握手口述版、状态码与缓存跨域）
  - [Linux、Git 与容器部署基本功](/cs-basics/os-network#linux-git)（线上命令速查、reset/revert/rebase）
  - [Docker 与 Nginx 部署](/cs-basics/os-network#docker-nginx)（Java 镜像构建、Nginx 反向代理与负载均衡）

### 底层机制与进阶专题（已有笔记） {#tree-advanced}

- [计算机网络深入与抓包排障](/cs-basics/network-deep)
  - [TCP 状态机与异常连接](/cs-basics/network-deep#tcp-state-machine)（11 种状态、RST 场景、半连接/全连接队列、SYN 洪泛）
  - [滑动窗口、重传与 40ms 延迟](/cs-basics/network-deep#tcp-window-retransmit)（Nagle 与延迟 ACK、SACK 与 RTO/Karn）
  - [拥塞控制算法对比：Reno / CUBIC / BBR](/cs-basics/network-deep#congestion-bbr)
  - [MTU、MSS、IP 分片与 VPN 黑洞](/cs-basics/network-deep#mtu-mss-pmtud) · [NAT 原理与 NAT 穿透](/cs-basics/network-deep#nat-stun-turn)
  - [网络排障命令与抓包实战](/cs-basics/network-deep#network-troubleshooting)（`ss`、`mtr`、`tcpdump` 过滤器与 `curl` 分阶段计时）
- [操作系统深入与 Linux 性能调优](/cs-basics/os-linux-deep)
  - [CPU 架构与程序性能](/cs-basics/os-linux-deep#cpu-cache-microarch)（多级缓存与伪共享 MESI、内存屏障、上下文切换）
  - [系统调用、IO 多路复用与零拷贝](/cs-basics/os-linux-deep#io-syscall-epoll)（select/poll/epoll、LT vs ET、mmap/sendfile 零拷贝）
  - [Linux 内存管理深入](/cs-basics/os-linux-deep#linux-memory)（Page Cache、OOM Killer 评分、`/proc/meminfo` 与 TLB）
  - [文件系统、inode 与脏页回写](/cs-basics/os-linux-deep#filesystem-io)（inode/软硬链接、ext4 日志、磁盘 IO 调度）
  - [性能排障方法论与工具组合拳](/cs-basics/os-linux-deep#perf-troubleshooting)（USE 方法、Java 进程 CPU 100% 定位、内存泄漏排查）
- [算法进阶专题与手撕代码模板](/cs-basics/algorithm-advanced)
  - [图论与拓扑排序](/cs-basics/algorithm-advanced#graph-topology)（BFS/DFS 连通性、Kahn 拓扑、并查集、最短路/MST）
  - [堆、优先队列与手写最小堆](/cs-basics/algorithm-advanced#heap-priority-queue) · [位运算与位掩码技巧](/cs-basics/algorithm-advanced#bit-manipulation)
  - [区间、扫描线、前缀和与差分](/cs-basics/algorithm-advanced#interval-diff-prefix) · [字符串算法：KMP 与滚动哈希](/cs-basics/algorithm-advanced#kmp-rolling-hash)
  - [动态规划进阶](/cs-basics/algorithm-advanced#dp-advanced)（01/完全背包、LCS/LIS、股票状态机 DP） · [LeetCode 高频对应题号清单](/cs-basics/algorithm-advanced#lc-topics-table)

## 配套自测题库（自学后再来自测） {#interview-banks}

- [计算机网络与操作系统八股](/interview/cs-basics/network-os) · [计网与操作系统进阶补强](/interview/cs-basics/cs-network-os-plus)：完成第 2 课和框架专题后自测基础概念与工程场景题。
- [计网与 OS 深挖八股](/interview/cs-basics/cs-network-os-deep)：对应 `network-deep` 与 `os-linux-deep` 的底层原理与排障自测。
- [算法进阶与手撕专题](/interview/cs-basics/cs-algorithm-plus)：对应 `algorithm` 与 `algorithm-advanced` 的手撕与算法原理自测。
