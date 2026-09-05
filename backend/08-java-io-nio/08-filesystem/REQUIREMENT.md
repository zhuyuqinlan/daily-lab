# 文件系统

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

NIO.2（java.nio.file）把文件系统操作现代化：Path/Files API、目录遍历、WatchService 文件监控、属性与权限管理。配置热更新、日志采集、文件同步等场景都依赖这套 API。

本任务构建文件监控与批量处理工具，掌握 Path 体系与观察者模式实践。

## 目标

完成本任务后，你将能够：
- 熟练使用 Path/Files 进行文件与目录操作
- 实现递归遍历与按条件过滤（glob/正则）
- 用 WatchService 监控目录变更
- 理解符号链接与原子操作的语义

## 功能需求

1. **目录工具（DirectoryToolkit.java）**
   - `List<Path> find(Path root, String glob)`：递归查找匹配文件（Files.walk 或 walkFileTree）
   - `Map<String, Long> stats(Path root)`：按扩展名统计文件数与总大小
2. **目录监控器（DirectoryWatcher.java）**
   - WatchService 监控指定目录的 CREATE/MODIFY/DELETE 事件，打印时间与文件名
   - 对新建的 .log 文件自动追加一行处理记录到 processed.log
   - 支持优雅退出（输入 stop 或注册关闭钩子）
3. **安全操作实验（fs-notes.md）**
   - 演示 Files.move 的 ATOMIC_MOVE 与 REPLACE_EXISTING 选项差异
   - 演示符号链接创建与 followLinks 参数对遍历的影响（防循环）
   - 记录 Files.walk 对无权限目录的异常与处理

## 输入

- 命令行参数：root 目录、glob 模式（如 *.log）
- 监控目录为测试目录（程序可自动创建并填充）

## 输出

- 查找结果列表与统计表
- 监控器的事件流水与 processed.log 内容

## 约束

1. 使用 Java 8 或更高版本，仅用 java.nio.file
2. 遍历必须处理访问异常（FileVisitResult.SKIP_SUBTREE）而非中断全局
3. 监控器事件处理与注册解耦（子线程或单线程循环均可，写明选择）

## 性能要求

- 万级文件目录遍历统计 ≤2 秒

## 异常情况

- root 不存在抛 NoSuchFileException 并友好提示
- 监控目录被删除时监控器记录异常并尝试重新注册（或退出，写明选择）
- 文件在读取瞬间被删除（TOCTOU）时捕获 NoSuchFileException 跳过

## 验收标准

1. 查找与统计结果与 `find`/`du` 命令对照一致
2. 监控器对三类事件均正确响应
3. 原子移动与符号链接实验结论记录完整
4. 万级文件性能达标
5. 编译运行无错误

## 测试要求

1. 空目录、深层嵌套（≥5 层）、含隐藏文件的遍历
2. 监控期间批量创建/删除/重命名文件的事件完整性
3. glob 特殊字符（*、?、{}}）的匹配行为

## 交付要求

1. `DirectoryToolkit.java`、`DirectoryWatcher.java`
2. `fs-notes.md` 实验记录
3. 附编译运行命令

## 提示

- Files.walk 返回惰性 Stream，配合 filter 优雅但注意关闭资源
- WatchService 的 poll/take 语义不同：take 阻塞等待，poll 可带超时
- 事件可能合并（攒批），处理后记得 reset key
- ATOMIC_MOVE 失败（跨文件系统）会抛 AtomicMoveNotSupportedException
