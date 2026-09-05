# 监控工具

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

生产问题的第一现场靠工具留存：jps 找进程、jstat 看内存、jmap 拍堆、jstack 看线程、jcmd 全能、jconsole/jvisualfm 可视化。工具不熟，调优与排查就无从下手——这是 JVM 阶段的实操基本功。

本任务以一个可控的"病人程序"为对象，完成全套工具体检并输出诊断报告。

## 目标

完成本任务后，你将能够：
- 熟练使用 jps/jstat/jmap/jstack/jcmd 命令族
- 解读 jstat 各代数据与 GC 统计
- 从 jstack 输出定位线程状态与锁等待
- 用 jconsole 观察内存与线程的实时曲线

## 功能需求

1. **病人程序（SickApp.java）**
   - 提供四种病灶（参数选择）：内存缓慢增长、内存暴涨、死锁、CPU 空转
   - 运行时保持存活便于外部观察
2. **工具体检脚本与记录（tooling-notes.md）**
   - jps -l 找 PID；jstat -gcutil PID 1000 采样 30 次并解读趋势
   - jmap -histo PID 取对象直方图 Top10；jmap -dump 生成 hprof
   - jstack PID 抓线程栈：定位死锁（JDK 自动检测段）与 BLOCKED 链
   - jcmd PID VM.flags/Thread.print/GC.heap_info 三条命令输出
3. **死锁诊断实验**
   - 触发死锁后 jstack 复现 "Found one Java-level deadlock" 段并解读
4. **可视化观察**
   - jconsole 连接本机进程，截图或描述内存池曲线、线程数曲线

## 输入

- 病灶编号为程序启动参数
- 工具命令均从终端执行

## 输出

- 每种病灶的"体检报告"：命令、关键输出、诊断结论

## 约束

1. 使用 JDK 8+ 自带工具，禁止引入 Arthas 等外挂（可在笔记提及）
2. 每条命令保留真实输出片段，禁止伪造
3. jmap -dump 注意加 live 参数前先触发一次 GC 的说明

## 性能要求

- 无特殊性能要求，重点在于熟练度

## 异常情况

- jmap 对 JDK8+ 某些进程可能报 attach 失败，记录原因与替代（jcmd GC.heap_dump）
- 病人程序需处理外部 detach 后的清理

## 验收标准

1. 五个命令族均有真实输出记录
2. 四种病灶均可通过工具定位到具体代码位置
3. 死锁实验拿到 JDK 自动检测输出并解读
4. 体检报告结构完整（命令→现象→结论）
5. 编译运行无错误

## 测试要求

1. 内存增长病灶下 jstat 趋势与 jmap 直方图互证
2. CPU 空转病灶通过 jstack 采样两次对比定位热点线程
3. hprof 文件用 jhat 或 MAT 打开一次并记录入口

## 交付要求

1. `SickApp.java`
2. `tooling-notes.md` 体检报告
3. jstack/jmap 原始输出文件

## 提示

- jstat -gcutil 看"百分比趋势"最快定位是哪一代在涨
- 死锁线程在 jstack 里标有 "waiting to lock <0x...>"，两个线程互相等待成环
- jcmd 是 JDK 推荐的全能入口，能做的都优先 jcmd
- CPU 高的定位套路：top 找线程 → printf 转 16 进制 → jstack 对 nid
