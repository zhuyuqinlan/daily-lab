---
title: 操作系统深入与 Linux 性能调优
updated: '2026-12-30'
description: CPU 缓存与伪共享、系统调用与 epoll、零拷贝与 DMA 对比、Page Cache 与内存回收 OOM、文件系统 inode 与脏页回写、USE 方法与 Java 进程排障实战。
---

# 操作系统深入与 Linux 性能调优

进程线程基础、死锁四条件、虚拟内存与页面置换、以及日常 Linux/Git/Docker 命令见 [操作系统与工程基础](/cs-basics/os-network#操作系统核心)。本篇深入 CPU 微架构对程序性能的影响、系统调用与 IO 多路复用底层机制、内存分配与回收、文件系统与磁盘脏页，并建立一套可复现的线上性能排障方法论。

## CPU 架构与程序性能 {#cpu-cache-microarch}

### L1 / L2 / L3 多级缓存与 Cache Line

现代 CPU 每秒几十亿次运算，而主存（DRAM）访问延迟高达 **60～100ns**（折算 CPU 周期几百个周期）。为了不让 CPU 空等内存，处理器在核心与内存之间放了多级高速缓存：

| 层级 | 位置与共享范围 | 典型容量 | 访问延迟（量级参考） |
| --- | --- | --- | --- |
| 寄存器 Register | 单个 CPU 核心内 | 几十个（每字 64 位） | ~0.3ns（约 1 周期） |
| L1 Cache（分 L1d 数据 / L1i 指令） | 每个核心私有 | 32KB～64KB | ~1ns（4～5 周期） |
| L2 Cache | 每个核心（或每对核心）私有 | 512KB～2MB | ~3～5ns（10～15 周期） |
| L3 Cache（LLC，末级缓存） | 同一插槽多个核心共享 | 8MB～128MB | ~10～20ns（40～60 周期） |
| 主存 DRAM | 跨 NUMA 节点共享 | 几十 GB～TB | ~60～120ns（200～400 周期） |

- **空间局部性（Spatial Locality）**：CPU 不会只取你要的那 4 字节 `int`，而是按 **Cache Line（缓存行，x86 通常 64 字节）** 整块从主存搬进缓存。顺序遍历数组快、跨行跳跃链表慢，就是因为顺序数组一次搬 64 字节可以连续用 16 个 `int`（缓存命中率高），链表每个节点散落在不同缓存行造成大量 Cache Miss。
- **时间局部性（Temporal Locality）**：刚访问过的数据短期内很可能再次被访问，因此保留在 L1/L2 中。

### 伪共享（False Sharing）与 MESI 协议直觉

**多核缓存一致性靠 MESI 协议（Modified 已修改、Exclusive 独占、Shared 共享、Invalid 失效）保证**：每个核心维护自己的缓存副本，当核心 A 修改了自己缓存里的某个缓存行（置为 M 状态），硬件总线/互联网络会向其他核心广播消息，把其他核心上**同一缓存行**的副本标记为 `Invalid（I）`；其他核心下次再读这个数据就必须重新从 L3 或主存拉取（这叫 **Cache Line Bounce / 缓存行乒乓**）。

**伪共享（False Sharing）**：
- 两个独立的线程变量 `volatile long a` 和 `volatile long b` 逻辑上毫无关系、由**不同 CPU 核心上的线程分别修改**，但因为它们在内存地址上紧挨着，**恰好落在同一个 64 字节缓存行内**。
- 线程 1 改 `a` → 硬件强制把核心 2 上的整个缓存行失效；核心 2 改 `b` → 又把核心 1 的缓存行失效。两个核疯狂互相作废对方缓存，性能比单线程串行执行还要慢几倍！
- **Java 经典案例**：多线程并发累加计数器，若每个线程把计数写到同一个紧凑对象数组相邻下标（或 `LongAdder` 优化前的 `volatile long[]`），高并发下伪共享会吞噬多核扩展性。
- **解决办法**：
  1. **缓存行填充（Padding）**：在热字段前后补足无意义字段把对象撑大到跨缓存行（如剩余空间填满 7 个 `long`）。注意 JDK 8+ 有 `@Contended` 注解（需加 `-XX:-RestrictContended` 才在普通应用类生效；`java.util.concurrent` 内部包下的类默认可用，`LongAdder` 内部的 `Cell` 就用它消除伪共享）。
  2. 每个线程使用**线程本地累积器（`ThreadLocal` 或 `LongAdder` 的分段 `Cell[]`）**，最后汇总求和，避免热点共享写。

下面是一个可独立编译验证的伪共享与填充对比示例：

```java
// 保存为 FalseSharingDemo.java，用 java FalseSharingDemo.java（JDK 11+ 单文件运行）执行
public class FalseSharingDemo {
    // 未填充：两个 volatile long 紧挨着，大概率在同一 64 字节缓存行内（对象头 12~16 字节）
    static class SharedCounter {
        volatile long a = 0;
        volatile long b = 0;
    }
    // 填充后：前后补齐字段，使 a 和 b 不在同一个缓存行
    static class PaddedCounter {
        long p1, p2, p3, p4, p5, p6, p7; // 前置填充避开相邻共享对象尾缓存行
        volatile long a = 0;
        long q1, q2, q3, q4, q5, q6, q7; // 核心填充：a 与 b 之间塞满 56 字节
        volatile long b = 0;
    }

    private static long run(boolean padded) throws InterruptedException {
        long t0 = System.nanoTime();
        if (padded) {
            PaddedCounter c = new PaddedCounter();
            Thread t1 = new Thread(() -> { for (int i = 0; i < 200_000_000; i++) c.a++; });
            Thread t2 = new Thread(() -> { for (int i = 0; i < 200_000_000; i++) c.b++; });
            t1.start(); t2.start(); t1.join(); t2.join();
        } else {
            SharedCounter c = new SharedCounter();
            Thread t1 = new Thread(() -> { for (int i = 0; i < 200_000_000; i++) c.a++; });
            Thread t2 = new Thread(() -> { for (int i = 0; i < 200_000_000; i++) c.b++; });
            t1.start(); t2.start(); t1.join(); t2.join();
        }
        return (System.nanoTime() - t0) / 1_000_000;
    }

    public static void main(String[] args) throws Exception {
        run(true); // 预热 JIT
        System.out.println("未填充耗时 ms: " + run(false));
        System.out.println("填充后耗时 ms: " + run(true));
    }
}
```

### 内存屏障与可见性/有序性的硬件根源

CPU 为了压榨流水线效率，会**乱序执行**不相互依赖的指令，并且引入 **Store Buffer（写缓冲）** 和 **Invalidate Queue（无效化队列）**：核心执行 `x = 1` 并不立刻写进 L1 缓存，而是先放进 Store Buffer 然后继续往下执行后面的指令。所以「线程 A 先写 `x=1` 再写 `flag=true`，线程 B 看到 `flag==true` 却读到旧 `x=0`」在弱内存模型硬件上完全可能发生。

**内存屏障（Memory Barrier / Fence）** 就是插入给 CPU 和编译器的指令，强制保证：
- LoadLoad / StoreStore 屏障：前面的读/写不能重排到屏障后面的读/写之后。
- StoreLoad 屏障（开销最大，常对应 x86 `mfence` 或锁前缀指令 `lock cmpxchg`）：强制刷空 Store Buffer，保证之前的写入对其他核心立即可见，且后面的读不会读到旧值。Java `volatile` 变量写操作底层在 x86 上正是通过 `lock` 前缀指令实现 StoreLoad 语义，`synchronized` 的解锁与加锁也有对应的 Happens-Before 屏障约束。

### 分支预测与指令流水线

CPU 采用**深度流水线（Fetch 取指 → Decode 译码 → Execute 执行 → Memory 访存 → Writeback 写回）**和**乱序/超标量执行**：一条指令还没算完，后面的指令已经提前进入流水线。

当遇到 `if (x > 0)` 时，分支结果要等 `x` 比较完才知道，为了不让流水线空转，CPU 用**分支预测器（Branch Predictor）**赌一个走向先把后续指令执行下去（Speculative Execution，投机执行）：
- **预测正确**：流水线零停顿。
- **预测错误**：刷掉整个流水线已做的投机工作，回滚现场重新取指（惩罚约 **10～20 个时钟周期**）。

经典实证：对包含大量 `0` 和 `1` 以及随机大数的数组做 `if (arr[i] > 128) sum += arr[i]` 求和——**先排序再求和会比未排序快好几倍**！因为排序后分支规律变成一长串「假」接一长串「真」，分支预测器几乎 100% 命中；未排序随机数据 50/50 跳变，分支预测疯狂失败。这也是为什么高性能计算中常用**无分支写法（Branchless）**：如 `sum += (arr[i] > 128) ? arr[i] : 0` 让编译器生成条件传送指令 `cmov` 消除跳转。

### 上下文切换、中断与软中断 ksoftirqd

**进程/线程上下文切换（Context Switch）** 不只是「换一下代码接着跑」，它包含两层成本：
1. **直接成本（内核态保存恢复现场）**：保存当前 CPU 的通用寄存器、程序计数器 PC、栈指针 SP、FPU 浮点寄存器等约几十项上下文到内核栈，再加载下一个线程的现场，切换页表基址寄存器（CR3，如果跨进程）。单次切换直接开销约 **1～5 微秒**（微秒级，看似很小，一秒切 10 万次就是几百毫秒纯 CPU 烧在切换上）。
2. **间接成本（隐性大头）**：切换到新进程后，新进程的代码和数据不在当前 L1/L2 缓存里，**TLB（页表缓存）也大量失效**，接下来成百上千次访存都要 Cache Miss 去主存慢慢拉，造成「切完之后跑不快」的冷启动效应。

**中断（Interrupt）与软中断（Softirq）**：
- 网卡收到数据包通过 DMA 写入内存后，向 CPU 发出**硬中断（IRQ）**，CPU 立即暂停手头工作执行网卡驱动注册的中断处理函数。硬中断处理必须极短（只做最紧急的事：把数据从硬件队列摘下来挂到系统队列、再触发一个软中断）。
- 剩下的重活（协议栈解析 IP/TCP 头、把数据拷贝进 socket 接收队列、唤醒等待的应用线程）放在**软中断（Softirq，以 `NET_RX` 类型为主）**上下文里执行。当网络流量极大（如每秒百万小包 PPS），软中断处理不过来时，内核会唤醒内核线程 **`ksoftirqd/<CPU编号>`** 来在用户态调度级别继续消化软中断队列。
- **线上症状**：网卡收包量大时 `top` 里看到某个或某几个 CPU 核心的 **`si`（Softirq 软中断占用率）高达 80%～100%**，甚至 `ksoftirqd` 进程 CPU 飙高，而 Java 应用自身 CPU 不高但接口延迟大增。可用 `cat /proc/softirqs` 看各核 `NET_RX` 分布不均（全压在 CPU0），通过**网卡多队列 RSS + IRQ 亲和性绑定（smp_affinity）** 把收包中断分摊到多个核心。

## 系统调用、IO 多路复用与零拷贝 {#io-syscall-epoll}

### 用户态与内核态切换、阻塞 read/write 的开销

- CPU 通过特权级（x86 Ring 3 用户态 / Ring 0 内核态）保护内核代码和硬件不被普通应用随便读写。
- 应用调用 `read(fd, buf, len)` 读文件时：
  1. 通过 `syscall` 指令从用户态陷入内核态，触发上下文切换（线程自己阻塞时还要让出 CPU 调度别的线程）。
  2. 内核检查 Page Cache 是否已有数据：没有则发起磁盘 IO 让线程进入睡眠（阻塞态），等磁盘通过 DMA 把数据写进内核 Page Cache 后唤醒线程。
  3. 内核把数据从**内核空间缓冲区拷贝到用户空间 `buf`**，返回用户态。
- **传统 BIO 读取一个 socket 数据的 2 次拷贝 + 4 次上下文切换**：`read()` 发生「用户态→内核态」切换，网卡通过 **DMA** 把数据拷到内核缓冲区（拷贝 1），内核拷贝到用户缓冲区（拷贝 2），再切回用户态；`write()` 发到 socket 时又要「用户态→内核态」切换，CPU 把数据从用户缓冲区拷到内核 socket 缓冲区（拷贝 3），网卡再从内核缓冲区通过 DMA 发走（拷贝 4，若用 scatter-gather DMA 可省 CPU 拷贝）。一次「文件转发到网络」如果走 `read + write` 组合，就是**4 次用户/内核态切换 + 4 次数据拷贝（2 次 DMA 拷 + 2 次 CPU 拷）**。

### select / poll / epoll 底层机制

| 维度 | `select` | `poll` | `epoll`（Linux 2.6+） |
| --- | --- | --- | --- |
| fd 数量上限 | 有，受 `FD_SETSIZE` 限制（通常 1024） | 无硬编码上限（可传超大 `nfds`） | 无上限（仅受进程最大打开文件数 `ulimit -n` 限制） |
| 每次调用开销 | 每次把整套 fd 位图从用户态拷进内核；内核 O(n) 线性轮询每个 fd | 每次把 `pollfd` 数组拷进内核；内核 O(n) 遍历检查 | **fd 只注册一次（`epoll_ctl`）**，`epoll_wait` 不再重复传 fd 列表 |
| 就绪通知方式 | 返回后就绪 fd 混在一起，应用仍需 **O(n) 遍历**整个数组找谁可读 | 同左，仍需遍历所有 `revents` | **直接返回就绪的 fd 链表（`epoll_wait` 返回多少个就处理多少个，O(1) 级收获）**，内部回调驱动 |
| 底层数据结构 | 位图 bitmap | 数组/链表 | **红黑树（`rbtree`）管理已注册的全部 fd** + **双向就绪链表（`rdllist`）存放当前就绪 fd** + 唤醒队列（`wq`） |

**epoll 为什么高效的关键细节（面试易漏）**：
epoll 内部并不是「应用调 `epoll_wait` 时才去遍历所有 fd 检查状态」，而是**事件回调驱动**的：
1. 应用 `epoll_create` 在内核创建一个 `eventpoll` 结构（内含红黑树根节点与就绪链表头指针），返回一个特殊的 epoll fd。
2. `epoll_ctl(EPOLL_CTL_ADD, fd)` 把目标 socket fd 包装成 `epitem` 节点插入红黑树，并**给这个 socket 的等待队列注册一个回调函数 `ep_poll_callback`**。
3. 当网卡收包触发软中断处理该 socket 时，内核发现它的接收缓冲区有数据了，调用该回调 → 直接把对应的 `epitem` **挂到 `eventpoll` 的就绪链表尾部**，并唤醒阻塞在 `epoll_wait` 上的线程。
4. 应用调用 `epoll_wait` 只需把**就绪链表里的节点拷贝到用户态数组**并返回（链表为空则阻塞睡眠）。所以十万连接里只有 100 个活跃，应用只处理这 100 个，而不是扫十万次。

### LT（水平触发） vs ET（边缘触发）及 EAGAIN 铁律

- **LT（Level Triggered，水平触发，默认模式）**：只要文件描述符内核接收缓冲区里**还有数据没读完**，下一次 `epoll_wait` 就会**继续通知你**这个 fd 就绪。
  - 好处：编程简单，你可以只读一部分（比如每次读 1KB 处理一点），下次还会通知你接着读。
  - 代价：如果业务逻辑处理慢但你不读完又不关心，或者每次都触发通知，系统调用次数相对多。
- **ET（Edge Triggered，边缘触发，`EPOLLET`）**：只在 fd 状态发生**「无数据 → 有数据」跳变的那一刻**通知你一次！如果这次通知你后你只读了 100 字节、缓冲区还剩 900 字节，**之后 `epoll_wait` 绝对不会再为这剩下的 900 字节通知你**，直到对端又发来新的数据触发新的边缘（或者你把缓冲区彻底读空后重新来新数据）。
  - **ET 为什么必须非阻塞 + 循环 `read` 直到 `EAGAIN`？**
    1. **必须非阻塞（`O_NONBLOCK`）**：因为 ET 要求一次事件触发就把当前缓冲区所有数据全部读完，而你对端究竟发了多少字节是未知的。如果用阻塞 socket，当你读到最后一包后，下一次循环 `read` 发现没数据了不会返回，而是**把当前工作线程永久阻塞挂起**，导致这个 epoll 线程上管理的其他成千上万个连接全部卡死！
    2. **必须循环读到 `EAGAIN`（错误码 `EAGAIN` / `EWOULDBLOCK`）**：非阻塞 `read` 在把内核接收缓冲彻底读空后会**立即返回 `-1` 并设置 `errno = EAGAIN`**（表示「现在没数据了，别卡着，等下次事件吧」）。读到 `EAGAIN` 才能确保没有任何残留字节留在 socket 里，下次对端一发新数据就能顺利产生新的「无→有」边缘。
    3. **配合 `EPOLLONESHOT`（常见于 Netty NIO）**：一个连接收到数据事件处理后，为了防止同一个 fd 的事件在多个 worker 线程中被并发消费乱序，可以临时摘除关注，业务处理完后再 `epoll_ctl(EPOLL_CTL_MOD)` 重新注册（`rearm` 重新武装），这会强制触发一次重新检查通知。

### 零拷贝技术对比：mmap、sendfile、splice

「零拷贝（Zero-Copy）」的「零」指**消除 CPU 参与的用户态与内核态之间数据拷贝**（以及减少用户/内核态切换），而不是物理上完全没有数据传输（DMA 拷贝仍然存在）。

| 方式 | 调用流程 | 用户/内核上下文切换次数 | 数据拷贝次数（CPU vs DMA） | 适用场景与局限 |
| --- | --- | --- | --- | --- |
| 传统 `read` + `write` | `read` 读入用户 buf，`write` 写入 socket | **4 次**（2 次读 + 2 次写） | **4 次**：2 次 DMA（磁盘→内核 Page Cache、内核 socket buf→网卡）+ **2 次 CPU**（内核→用户、用户→内核） | 最通用，可对数据做任意业务转换加工 |
| **`mmap` + `write`** | `mmap` 把文件映射到用户虚拟地址空间（建立页表映射不搬数据），`write` 直接指向映射地址写 socket | **4 次**（mmap 本身 1 次 + write 2 次，首次缺页另有开销） | **3 次**：1 次 DMA（磁盘→Page Cache），**2 次**内核侧拷贝（Page Cache 直接经内核 socket buf 或经地址映射省去用户拷贝；标准写法算 1 DMA + 2 CPU 内核内部拷贝） | 适合对文件做随机访问或修改（如 Kafka 早期日志索引读取、共享内存 IPC）；有缺页中断开销与地址空间映射成本，文件过大有映射窗口管理问题 |
| **`sendfile(out_fd, in_fd, ...)`** | 一次系统调用：内核直接在内核空间把文件页缓存数据塞进 socket 缓冲 | **2 次**（1 次系统调用进出） | 普通实现 **3 次**（DMA 磁盘→Page Cache、CPU Page Cache→socket buf、DMA socket buf→网卡）；配合支持 SG-DMA 的网卡 + `sendfile`  scatter-gather 优化后 **2 次 DMA + 0 次 CPU 拷贝** | **纯静态文件/日志分发神器**（Nginx 发静态文件 `sendfile on;`、Kafka 消费消息直接磁盘 Page Cache `sendfile` 到客户端 socket 无需进 JVM 堆，极省 GC） |
| **`splice(in_fd, ..., out_fd, ...)`** | 在内核中通过**管道（pipe）缓冲区页引用移动/拼接（splice 操作页引用而非拷贝字节）**搬运数据 | **2 次** | **2 次**（DMA 进 Page Cache + DMA 网卡发出，CPU 拷贝为 0，移动的是 pipe 指向页框的指针） | 更通用：输入输出不一定非得是 socket，可 pipe→file、file→pipe、socket→socket；要求至少一端是管道 fd |

**Page Cache 红利（Kafka 为什么吞吐极高）**：生产者写入 Broker 的消息先顺序追加写入操作系统的 **Page Cache**（应用 `write` 立即返回，不强制刷盘），消费者拉取消息时 Kafka 使用 `sendfile` 直接把内核 **Page Cache 中的同一份数据**发往客户端网卡——数据全程不经过 JVM 堆内存，避免了堆内对象分配与 GC 压力，也省掉了用户态拷贝。这也是「零拷贝 + Page Cache」成为高性能中间件基石的经典案例。

## Linux 内存管理深入 {#linux-memory}

### Page Cache 与 Buffer 的区别

`free -h` 输出里有两个容易混淆的列：`buff/cache`（或旧版分开的 `buffers` 和 `cached`）。现代 Linux 内核文档定义：
- **Page Cache（页缓存，`Cached` 列主要来源）**：缓存**文件内容数据**的内存页。你读文件、写文件、`mmap` 文件都优先走 Page Cache。这就是 Linux 下「内存越用越满」的原因——**空闲内存被内核自动拿去缓存文件加速 IO 了，应用要用内存时内核随时可回收干净页，不是内存泄漏**！看可用内存永远看 **`MemAvailable`**（或 `free -h` 的 `available`），而不是看 `free` 那一列很小就慌。
- **Buffer Cache（缓冲区缓存，`Buffers` 列）**：缓存**块设备（如 `/dev/sda`）层面的原始数据块**，以及文件系统元数据（如 inode 位图、块组描述符、目录块）的临时缓冲。现代内核早已把大部分页缓存和缓冲区统一融合在 Page Cache 体系里（Buffer 页作为 Page Cache 页的附件），二者简单记忆：**Cache 面向「文件」，Buffer 面向「裸块设备与文件系统元数据」**。

### slab / slub 分配器

Linux 内核自身运行也需要频繁分配大量**小而固定的对象**（例如 `inode` 结构、`dentry` 目录项结构、`task_struct` 进程描述符、`tcp_sock` 结构体），每个对象几十到几百字节。如果直接用按页（4KB）分配的伙伴系统（Buddy Allocator），分配一个 128B 的 inode 要浪费近 4KB，而且频繁按页分配/释放会造成严重的**内部碎片**。
- **slab 分配器思想**：为每种固定大小的内核对象预建一个**对象缓存池（kmem_cache）**，池子里提前按页申请好内存并切分成一个个对应大小的槽位，维护 freelist（空闲链表）。分配对象时直接从对应大小的 slab 空闲链表里 O(1) 拿一个，释放时归还链表，避免反复向页分配器申请释放。
- **slub** 是目前 Linux 默认使用的改进版 slab（逻辑更简单、减少每 CPU 元数据开销，`/proc/slabinfo` 可查看各类 slab 缓存使用情况；`slabtop` 实时查看）。

### 内存回收：kswapd 与 direct reclaim（直接回收）

当系统内存紧张（可用页低于水位线 `low watermark`）时，内核有两条回收路径：
1. **后台异步回收：`kswapd` 内核线程**。内存水位低于低水位时，内核唤醒 `kswapd` 在后台扫描不活跃的页（Inactive LRU 链表）、回收干净的 Page Cache、把脏页写回磁盘（writeback）、把匿名页（堆内存、栈内存）swap 到磁盘交换分区，试图把空闲页恢复到高水位。应用进程基本无感。
2. **同步阻塞回收：direct reclaim（直接内存回收）**。如果内存消耗速度远超 `kswapd` 后台回收速度，内存跌破最低水位（`min watermark`），**申请内存的应用进程自己必须亲自停下来去扫描和回收内存页、甚至等待脏页回写磁盘完成，才能继续运行**！
   - 线上典型症状：应用没有明显 CPU 热点业务变化、没有大量 GC，却突然偶发几十到几百毫秒卡顿（STW 级别的停顿但不在 JVM GC 日志里！），查看内核日志（`dmesg`）或 `/proc/vmstat` 中 `allocstall`（分配停顿计数器）、`pgscan_direct` 持续增长，以及 `top` 里 CPU 的 `si`/`wa` 高——基本就是 direct reclaim 拖慢。容器（cgroup 内存限额）环境特别容易触发 cgroup 级别的 direct reclaim。
   - 缓解：调大 `vm.min_free_kbytes`（让 `kswapd` 更早启动保留充足水位）、控制内存使用增长速率、合理设置 Swap（或 `vm.swappiness` 控制倾向）。

### OOM Killer 评分机制与 oom_score_adj

当物理内存 + Swap 彻底耗尽、回收也榨不出内存时，Linux 内核不会直接让整个系统死机，而是启动 **OOM Killer** 挑一个「代价最合适」的进程杀掉释放内存。
- **评分依据**：内核遍历所有可被杀的进程计算 `badness` 得分（主要正比于该进程占用的物理内存页数 RSS 与 Swap 页数占总可用内存的比例，外加 root 拥有的特权进程少量减分）。**占内存最多的进程得分最高，优先被杀**（所以经常把主库 Redis 或大内存 Java 应用杀掉，而放过一堆吃几十 MB 的小进程）。
- **查看与调整**：
  - 某进程当前得分：`cat /proc/<PID>/oom_score`（范围 0～1000，越大越容易被杀）。
  - 调整偏移量：`cat /proc/<PID>/oom_score_adj`（范围 **-1000 ～ +1000**，-1000 相当于 OOM 免死金牌 `OOM_SCORE_ADJ_MIN`）。可将 SSH 守护进程 `sshd` 设成 -1000 保证机器 OOM 时你还能登上去排查；把不重要的批处理脚本设成 +500 让它优先背锅。
- **容器内的 OOM 差异（极易踩坑）**：
  - JVM 进程收到 SIGKILL 瞬间消失（退出码 **137** = 128 + 9(SIGKILL)）。
  - 在容器里发生 OOM 有两种：**宿主机全局内存不足触发系统级 OOM Killer**，或**容器自身超出 cgroup memory.limit_in_bytes 触发 cgroup OOM**（`dmesg` 里显示 `Memory cgroup out of memory: Killed process ...`）。后者根本不会管宿主机的 `oom_score_adj`，因为是在 cgroup 内部选受害者。Java 容器化部署务必加 `-XX:+UseContainerSupport`（JDK 8u191+/JDK 11+ 默认开启）并显式设置 `-XX:MaxRAMPercentage=75.0` 让 JVM 按容器 cgroup 限额而非宿主机物理内存来计算最大堆，避免「堆还没满、容器限额先到了被 cgroup OOM 杀掉」。

### /proc/meminfo 关键字段

```text
MemTotal:       物理内存总量（不含内核保留不可分配部分）
MemFree:        完全空闲未使用的低水位内存
MemAvailable:   估算可供新应用启动而不触发 Swap 的可用内存（MemFree + 可回收 Page Cache 大部分 + 可回收 slab）——最重要指标
Buffers:        块设备与文件系统元数据缓冲区
Cached:         文件 Page Cache 占用（不含 SwapCached）
Dirty:          脏页大小：已在 Page Cache 中被修改但尚未写回磁盘的内存数据量（直接关联掉电丢失窗口和回写卡顿！）
Writeback:      当前正在向磁盘写回的页大小
SwapTotal / SwapFree: 交换分区总量与剩余
AnonPages:      匿名页大小（进程 malloc / JVM 堆通过 mmap/brk 申请的匿名内存，不能靠读文件恢复，内存不足只能 swap 或 OOM）
SReclaimable:   可回收的内核 slab 缓存（如 dentry、inode 缓存）
```

### 虚拟内存地址转换、TLB 与 HugePages 对 Redis/Java 的影响

- **多级页表与 TLB**：64 位 Linux 典型 4 级页表（PGD→PUD→PMD→PTE），每级通过虚拟地址的不同位段索引。一次内存访问理论上要额外走 4 次内存去读页表，延迟放大 5 倍！所以 CPU 用 **TLB（Translation Lookaside Buffer，页表项快表）** 缓存「虚拟页号 → 物理页框号」映射，TLB 命中率通常 99% 以上。
- **TLB 容量瓶颈与 HugePages（大页，通常 2MB，对比普通页 4KB）**：
  - 一个 TLB 条目普通页只覆盖 4KB，若 L2 TLB 有 1536 个条目，最多覆盖 `1536 × 4KB = 6MB` 的地址空间。对于几十 GB 堆内存的 Java 应用或几十 GB 数据集的 Redis，随机指针跳跃访问会频繁 TLB Miss，每次 TLB Miss 都要走多级页表遍历（Page Table Walk，最多再触发 4 次内存访问）。
  - 改成 **2MB HugePages** 后，单个 TLB 条目覆盖范围扩大 **512 倍**，同样 TLB 条目可覆盖 `1536 × 2MB = 3GB` 地址空间，TLB 命中率暴涨，页表层级少一级（页内偏移 21 位，最后一级页表直接对应 2MB 物理大页），对内存随机访问密集型应用有 **5%～15% 甚至更高** 的吞吐提升。
- **Redis 为什么官方反而建议关闭 Transparent Huge Pages（THP，透明大页）？**
  - THP 是内核**自动**把 4KB 小页合并成 2MB 大页的机制（`cat /sys/kernel/mm/transparent_hugepage/enabled` 若显示 `[always]` 即开启，推荐改成 `madvise` 或 `never`）。
  - 大页合并/拆分时内核要加锁、拷贝整理内存，会导致 Redis 这种单线程低延迟服务的 **fork（BGSAVE 生成 RDB 时）延迟毛刺和 COW（写时复制）放大**！尤其 Redis 写时复制以**页为粒度**复制内存，父进程修改 4KB 小页只需复制 4KB，若开启 THP 一旦触发大页拆小页延迟毛刺，且某些大页路径下写放大影响严重；另外 Redis 开启 THP 常导致延迟毛刺（latency spike）和内存碎片。因此生产 Redis 标准运维 checklist 之一就是 `echo never > /sys/kernel/mm/transparent_hugepage/enabled`（持久化到 GRUB 内核启动参数 `transparent_hugepage=never`）。
  - 对比之下，**Java 堆是长期大对象密集、很少 fork** 的场景，在显式预留静态 HugePages（`vm.nr_hugepages` + JVM `-XX:+UseLargePages`）测试验证后有时能获得吞吐收益，但开启透明大页 THP 也可能增加 GC 时内核整理内存开销，需压测决定，不能盲目照搬。

## 文件系统、inode 与脏页回写 {#filesystem-io}

### inode、dentry、软硬链接与「空间没满却写不进去」

- **inode（索引节点）**：文件系统存储文件元数据的结构体，记录**文件类型、权限、属主、大小、时间戳（atime/mtime/ctime）、实际数据块指针（直接块 + 间接块）**，**inode 里不存文件名**！文件名存在**目录文件的数据块里（目录项 dentry 映射：文件名 → inode 号）**。
- **目录的本质**：特殊文件，内容是「文件名 ↔ inode 编号」的对照表。读取路径 `/var/log/app.log` 的过程叫**路径解析（path resolution）**：从根 inode 找到 `var` 对应的 inode 读其目录块找到 `log` 的 inode，再找到 `app.log` 的 inode——为加速这个过程内核维护 **dentry cache（目录项缓存）**。
- **硬链接（`ln src dst`）与软链接（`ln -s src dst`）**：
  - 硬链接：目录里新增一条记录指向**同一个 inode 编号**。所有硬链接地位平等，删源文件（`unlink` 把链接计数 `nlink` 减 1）只要计数还大于 0 数据就还在。限制：**不能跨文件系统/分区创建**（inode 号只在单分区内唯一）、普通用户一般不能给目录建硬链接（防目录环路）。
  - 软链接（符号链接）：是一个独立 inode，其内容存的是目标文件的路径字符串。可以跨分区、可以指向目录。若源文件被删除，软链接变成悬空链接（点开报 `No such file or directory`）。
- **「`df -h` 磁盘空间没满，但程序写文件报 `No space left on device`」**：`df -i` 查一下——**inode 节点耗尽**了！ext4 格式化时 inode 数量就固定了，如果应用疯狂生成海量 0KB 或几字节的小碎文件（例如爬虫缓存或临时日志不清理），会把 inode 用尽，哪怕磁盘块空间还剩几百 GB 也无法新建任何文件。
- **「删了日志大文件，磁盘空间还没释放」**：文件删除只是 unlink 减少链接计数；**只要还有进程（比如运行中的 Java 应用）打开着这个文件的文件描述符（FD），内核就保持 inode 和数据块不释放**，直到进程关闭 FD 或进程退出！`lsof | grep deleted` 能立刻找到「删了但还占着磁盘」的文件与占用它的进程 PID，解决办法是重启进程或对进程内已打开日志执行清空 `: > /proc/<PID>/fd/<FD号>`，或以后用 `logrotate` 的 `copytruncate` / 发信号让应用 reopen 日志。

### ext4 日志（Journal）与 IO 安全

ext4 默认采用 **ordered（有序）日志模式**：写文件时，先把「元数据变更」（比如「把数据块 123 分配给文件 A，inode 大小改为 4KB」）写进独立的 Journal 日志区（先写 `journal commit` 落盘），**再把实际文件数据写到正式数据块**，最后再在日志里标记事务完成（checkpoint，检查点清理后可回收日志空间）。
- **为什么不是先改数据块**：如果直接原地改 inode 指向新数据块，写到一半突然断电，inode 指向的数据块里还是垃圾旧数据。先写 Journal 相当于记「操作意图账本」，重启时 fsck/挂载恢复只需重放（replay）已提交完整的日志事务，几十秒内即可恢复文件系统元数据一致性（对比 FAT32 全盘整盘扫描几小时）。
- **数据安全极限**：ordered 模式保证**崩溃后元数据不损坏、文件不会指向垃圾块**，但如果文件原有块被覆盖写（overwrite）且新数据还没写进盘，旧数据可能已部分被覆盖；只有显式调 `fsync(fd)` / `fdatasync(fd)` 才能强制保证「我的这批新数据已经真正落盘（经过 Page Cache 刷到物理介质）」。数据库 WAL（如 MySQL redo log）依赖的就是 `write + fsync` 持久化语义。

### Page Cache 脏页回写与 dirty_ratio（写抖动元凶）

Linux 默认是**延迟写回（writeback）**策略：`write()` 只是把数据写进 Page Cache 并把对应页标为 **Dirty（脏页）** 就立即返回给应用了，真正刷到磁盘由内核后台 flusher 线程（`[kworker]` / `writeback`）异步完成。
- **脏页控制的两个核心内核参数**（都在 `/proc/sys/vm/`）：
  - `dirty_background_ratio`（默认 10%）：脏页占可用内存比例超过 10% 时，唤醒后台 flusher 线程**异步慢慢回写**，不阻塞应用 `write()`。
  - `dirty_ratio`（默认 20%）：脏页比例一旦超过 20%，说明后台回写速度已赶不上应用写脏页速度，**内核强制正在 `write()` 的应用进程亲自参与同步写盘并限速（把应用写速度强行压到磁盘 IO 带宽）**！
- **线上经典事故**：程序平时写文件都飞快（几百 MB/s 内存写入速度），跑了一段时间后**每隔几秒卡一下几百毫秒甚至几秒**。一查发现程序往 Page Cache 猛灌了大量脏页但没怎么触发 fsync，平时只有 10%～20% 之间的后台慢慢刷，一旦越过 20% `dirty_ratio` 红线，进程在 `write` 系统调用里被强制阻塞等待慢磁盘回写！云主机用低 IOPS 云盘（如吞吐只有 100MB/s 而内存 32GB，20% 脏页就是 6.4GB，清空需要一分钟以上！）时尤其明显。数据库/高吞吐写日志服务常把 `dirty_ratio` 和 `dirty_background_ratio` **调低并调接近**（如 background=5，ratio=10）让脏页平滑细水长流地刷盘，避免一次性堆积爆发式回写。

### 磁盘 IO 调度器与随机/顺序 IO

Linux 块设备 IO 调度器（查看 `cat /sys/block/sda/queue/scheduler`）：
- **none（Noop）/ mq-deadline**：简单合并相邻扇区请求减少磁头移动（对机械盘有效）；对于 NVMe SSD（本身内部硬件队列极深、并行度极高），用 `none`（无调度器开销直接透传给硬件多队列）通常延迟最低。
- 应用层面：**机械盘随机 4KB IOPS 只有约 100～200 次/秒，顺序吞吐可达 150MB/s 以上（相差上千倍）**；SSD 随机 IOPS 高但仍建议顺序批量写日志（数据库 redo log 顺序写 + 数据文件后台随机刷脏就是典型设计）。

## 性能排障方法论与工具组合拳 {#perf-troubleshooting}

### USE 方法（Utilization / Saturation / Errors）

Brendan Gregg 提出的 **USE 方法**用于给每类硬件资源（CPU、内存、磁盘 IO、网络接口）按统一框架做体检，避免抓瞎乱猜：
- **Utilization（利用率）**：资源繁忙时间占比。例如 CPU 非空闲时间百分比（100% - `%idle`）、磁盘 `%util`（注意 SSD/多队列设备 `%util` 接近 100% 不一定饱和，因为硬件内部可以并行处理几十个请求）。
- **Saturation（饱和度）**：资源排队等待程度。**利用率能到 100%，饱和度看排队长度**——例如 CPU 的 Load Average（运行+不可中断睡眠队列长度，1 分钟均值）/ CPU 逻辑核数（>1 说明有排队），磁盘 IO 队列平均长度 `aqu-sz`（`iostat -x` 中 `avgqu-sz`）。**饱和度越高说明等待越严重，与利用率是两回事**（磁盘 `iowait` 高、利用率 100% 但延迟大就是队列堵了）。
- **Errors（错误）**：直接报错的计数。网卡 CRC 错包（`ethtool -S eth0` 或 `ip -s link` 的 `errors`/`dropped`）、磁盘 IO 错误（`dmesg` 中 `blk_update_request: I/O error`）、OOM 次数（`dmesg | grep -i oom`）。**排障先看有没有 Errors，再看 Utilization 和 Saturation**——有丢包/IO 错误时盯着 CPU 利用率看是无用功。

### load average 高但 CPU 利用率低（高频面试与生产坑）

`top` 第一行 `load average: 32.5, 20.1, 12.3` 表示系统 **1 分钟、5 分钟、15 分钟平均负载**。Linux 的 load average 统计的是 **`R`（Running，正在运行或就绪队列等 CPU）+ `D`（Uninterruptible Sleep，不可中断睡眠，绝大多数是等磁盘 IO、NFS 挂载卡死、内核驱动阻塞）状态的任务总数**！
- **CPU 满导致 load 高**：大量计算线程在 R 态抢 CPU，`top` 按 `1` 展开看到 `%us`（用户态）或 `%sy`（内核态）合计接近 100%，`%wa` 很低。
- **IO 堵导致 load 高但 CPU 低**：几十上百个线程发出磁盘读写请求后进入 **D 状态（`ps aux` 中 STAT 列显示 `D`）** 等磁盘响应，D 状态**不可被信号打断、不参与 CPU 时间片执行所以 CPU 空闲率很高**，但它们全被算进 load average！
  - `top` 典型画面：`%Cpu(s): 5.0 us, 3.0 sy, 92.0 id`（CPU 很闲），但 `load average: 150`，且某几个核心 `%wa`（iowait）很高；或者 NFS 服务端挂死时连 `%wa` 都不明显，只有 D 状态进程堆积。
  - 怎么找 D 状态进程：`ps -eo pid,ppid,stat,comm,wchan:30 | awk '$3 ~ /^D/'`（`wchan` 显示内核卡在哪个函数上，例如卡在 `nfs_wait` 就是 NFS 问题，卡在 `io_schedule`/`wait_on_page_bit` 就是磁盘 IO 慢）。
  - **容器视角注意**：`top` 看到的是**宿主机**的 load average，不是容器独享的负载。在 K8s 容器里看到 load=200 很可能是宿主机上别的 Pod 高负载造成的，本容器只被分配了 2 核 CPU 配额——一定要看 `cat /sys/fs/cgroup/cpu.max`（cgroup v2，格式 `200000 100000` 表示限 2 核）与 CPU throttling（限流）统计（`cpu.stat` 中的 `nr_throttled` 和 `throttled_usec` 持续增长说明容器被 CPU 配额限流，应用线程数再多也跑不出 CPU）！

### top / pidstat / vmstat / iostat / mpstat / strace / lsof / perf 组合拳

#### 1. 定位 Java 进程 CPU 飙高 100%（最经典面试实操）

标准五步法（假设 PID = 12345）：
1. `top`（或 `top -H -p 12345`）确认是哪个进程/哪个**线程**吃 CPU。
   - 如果 `top -H -p 12345` 里某个线程（比如 TID=12399）长期占满一个核 100%。
2. 把该线程十进制 TID 转成十六进制：`printf '%x\n' 12399` → 得到 `307f`。
3. `jstack 12345 | grep -A 30 -i '307f'` 直接定位到该线程的 Java 调用栈。
   - 若栈顶是业务 `while(true)` 死循环、正则回溯（catastrophic backtracking）、JSON 序列化大对象 → 定位到具体代码行修复。
   - 若 `jstack` 里大量 `GC task thread` 或 Java 业务线程频繁停在 GC 相关栈，且 `jstat -gcutil 12345 1000` 显示 **FGC（Full GC）次数每秒增长、老年代占用 99% 降不下来** → 是频繁 Full GC 把 CPU 打满，转去查内存泄漏或堆配置过小。
   - 若 `top` 里 `sy`（系统态 CPU）占比超过 40%，而 Java 应用线程 CPU 不算夸张 → 用 `strace -c -p 12345` 统计 5 秒系统调用次数，看是不是在疯狂 `futex`（锁竞争自旋/唤醒风暴）或 `epoll_wait`（惊群或空转）或频繁内存分配 `brk/mmap`。

#### 2. 核心工具速查与组合拳命令

| 工具 | 关键参数与用法 | 看什么指标、诊断什么问题 |
| --- | --- | --- |
| **`top` / `htop`** | `top -H -p PID` 按线程看；交互按 `1` 展开每核，按 `P`（CPU）/`M`（内存）排序 | 区分 `us`（应用用户态忙）、`sy`（内核态忙，系统调用/锁/网络协议栈开销）、`wa`（IO 等待）、`si`（软中断忙）、`st`（steal time 虚拟机被宿主机其他 VM 抢 CPU，云主机 `st > 5%` 说明邻居吵闹或超售严重） |
| **`vmstat 1 5`** | 每秒输出一次共 5 次（**看第 2 行起的数据，第 1 行是自开机以来均值没参考价值**） | `r`（运行队列长度，持续 > 核数说明 CPU 饱和）、`b`（阻塞/D 状态队列长度，持续 >0 说明 IO 或内核资源阻塞）、`si`/`so`（swap in/out，**只要持续非零就说明内存在和磁盘 Swap 交换，延迟必然抖动**，哪怕 free 还有一点点！）、`bi`/`bo`（块设备读写块数）、`us`/`sy`/`id`/`wa` |
| **`pidstat 1 5`** | `pidstat -u -w -p <PID> 1 5`（`-u` CPU 使用含 `%usr` `%system`，`-w` **上下文切换次数 `cswch/s` 自愿切换与 `nvcswch/s` 非自愿切换**） | `cswch/s`（自愿切换：等锁/等 IO/睡眠主动让出）很高说明锁或 IO 多；`nvcswch/s`（非自愿切换：时间片耗尽被抢占）很高说明 CPU 竞争激烈线程太多 |
| **`mpstat -P ALL 1`** | 看每个 CPU 核心的利用率分布 | 发现单核 100% 其他核全闲（典型 Java 单线程热点计算或 Nginx worker 不均、软中断集中 CPU0） |
| **`iostat -xz 1`** | 看扩展磁盘统计（关注：`r/s` `w/s` IOPS、`rkB/s` `wkB/s` 吞吐、`await` **每个 IO 平均耗时 ms（含排队）**、`aqu-sz` 队列长度、`%util`） | 机械盘 `await` 正常 <10ms，超过 20～30ms 说明磁盘扛不住；NVMe 正常零点几毫秒，`await` 飙升到几十 ms 说明存储层瓶颈或云盘打到突发 IOPS 积分上限；`w_await` 高而 `r_await` 正常指向写回/日志盘瓶颈 |
| **`strace`** | `strace -c -p PID`（汇总统计各系统调用耗时占比与调用次数）；`strace -tt -T -e trace=read,write,connect -p PID`（`-T` 显示每次调用花了多少微秒） | 排查「程序没死但一直卡」：若看到几百个线程全卡在 `futex(FUTEX_WAIT...)` 等一把锁，或大量 `connect(... EINPROGRESS)` 超时，一目了然。**注意生产慎用裸 strace 跟踪高吞吐进程，会明显拖慢性能**，优先 `-c` 短时采样 |
| **`lsof`** | `lsof -p PID`（列进程打开的文件/socket）；`lsof -i:8080`（谁占用端口）；`lsof -nP \| grep TCP` | 排查「Too many open files」文件描述符泄漏（先看 `ls /proc/<PID>/fd \| wc -l` 当前 fd 数对比 `ulimit -n`，`lsof -p PID` 看是不是大量 leaked 的文件句柄或 CLOSE_WAIT socket 没关） |
| **`perf`** | `perf top -g -p PID`（实时看 CPU 热点函数火焰图数据）；`perf record -g -p PID -- sleep 30 && perf report`（采样 30 秒生成调用栈剖析）；`perf stat -p PID sleep 5`（看 IPC 指令每周期数、cache-misses、branch-misses） | 想知道 CPU 到底烧在哪段原生代码/内核代码（而不是 Java 方法）时用 `perf`。例如定位伪共享看 `perf stat` 里的 `cache-misses` 异常高；定位 SSL 加解密耗时看 libcrypto 符号占比 |

#### 3. 内存持续上涨与泄漏定位（Java 与原生内存区分）

- **Java 堆内泄漏**：`jstat -gcutil PID 1s` 观察 Full GC 后老年代 `O` 列是否每次回收完都降不下来、持续阶梯式上涨。`jcmd PID GC.heap_dump /tmp/heap.hprof`（在线导出堆快照，大堆会导致短暂停顿）后用 MAT（Eclipse Memory Analyzer）看 Dominator Tree 找最大占用对象及 GC Roots 引用链。代码层面常见元凶：无界 `static Map` 缓存不设过期/容量、ThreadLocal 用完不 remove（线程池核心线程永不死导致 value 永不释放）、数据库/HTTP 大结果集一次拉百万行进 List。
- **Java 堆外内存（Direct Memory / 元空间 Metaspace / JNI 本地内存）泄漏**：`top` 看到 Java 进程 `RES`（物理内存）一直涨到 8GB，但 `-Xmx` 只配了 2GB，`jstat` 看堆也很健康！排查路径：
  - 看 `jcmd PID VM.native_memory summary`（需启动参数 `-XX:NativeMemoryTracking=summary` 开启），检查 `Internal`（DirectByteBuffer 直接内存池）、`Class`（Metaspace 元空间类元数据，动态代理/CGLIB 无限生成新类导致元空间撑爆）是否暴涨。
  - DirectByteBuffer 常见原因：Netty `ByteBuf` 使用完没调用 `release()` 引用计数归零（开启 Netty `-Dio.netty.leakDetection.level=paranoid` 压测环境精准抓泄漏栈）。
  - 原生堆（glibc malloc）碎片或 JNI 泄漏：查看 `/proc/<PID>/smaps_rollup` 与 `pmap -x PID`。

配套计网与 OS 深挖自测见 [计网与 OS 深挖题库](/interview/cs-basics/cs-network-os-deep)。
