# 文件系统

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

文件系统负责把"文件"这个抽象落到磁盘块上：它管理空闲块、维护目录树、为每个文件记录数据块的位置（FAT 链或索引节点 i-node）。理解"一次 read 系统调用背后发生了什么"，就要理解目录查找、块映射与空闲空间管理的协作。

本任务用内存字节数组模拟磁盘，实现一个支持多级目录、块级分配与读写的简单文件系统，并支持把磁盘镜像保存到文件与重新加载，让"持久化"本身也成为被实现的概念。

## 目标

完成本任务后，你将能够：
- 说明索引节点（i-node）分配的组织方式及与 FAT 链分配的取舍
- 实现文件的创建、删除、读写与追加
- 实现多级目录的树结构与路径解析
- 管理空闲块位图并保证分配/回收一致
- 把磁盘镜像序列化到文件并完整恢复文件系统状态

## 功能需求

1. **Disk**：模拟磁盘
   - 构造器 `Disk(int blockCount, int blockSize)`（blockCount 64~1024，blockSize 64~1024）
   - `void write(int block, byte[] data)`、`byte[] read(int block)`：按块读写，data 长度必须等于 blockSize
2. **Inode**：索引节点
   - 字段：`String name`、`boolean isDirectory`、`int size`、`List<Integer> blocks`（索引分配的块号）、`long createTime`
3. **Directory**：目录节点
   - 用 `Map<String, Inode>` 维护子项；`Inode resolve(String path)`：支持绝对路径 `/a/b/c` 与 `..`/`.`，逐级查找
4. **SimpleFileSystem**：文件系统主体
   - 构造器 `SimpleFileSystem(Disk disk)`：根目录 `/` 常驻
   - `Inode create(String path, boolean isDirectory)`：创建文件或目录，父目录不存在抛异常
   - `int write(String path, byte[] data)`：写文件内容，按需分配块，返回写入字节数
   - `byte[] read(String path)`：读出全部内容；`void append(String path, byte[] data)`
   - `void delete(String path)`：删除文件（目录须为空才可删），回收全部块
   - `String ls(String path)`：列出目录内容，如 `docs  0  dir`、`a.txt  150  file`
   - `void saveTo(Path image)` 与 `static SimpleFileSystem loadFrom(Path image)`：磁盘镜像持久化与恢复
5. **FileSystemDemo**：演示建目录、写多块文件（超过单块大小）、读回校验、删除并展示空闲位图变化

## 输入

- 磁盘：blockCount 64~1024、blockSize 64~1024，总容量 ≤ 1MB
- 路径：`/` 开头的绝对路径，长度 ≤ 200，每级名字 1~20 字符（字母数字下划线点）
- 文件数据：`byte[]`，单文件最大 = blockCount × blockSize
- 镜像文件：由 `saveTo` 生成的二进制文件

## 输出

- `write` 返回写入字节数；`read` 返回与写入逐字节一致的数据
- `ls` 每行一项：`名称  大小  类型`，目录项在前、按名称排序
- `create` 返回新建的 Inode；`delete` 执行后空闲位图必须回收相应块
- 边界：空文件分配 0 块、size=0；文件跨越多块时 read 拼接顺序正确；删除非空目录抛异常（见异常约定）

## 约束

1. 使用 Java（JDK 8+）实现
2. 块分配采用索引方式（Inode.blocks 列表），空闲管理用位图（boolean[] 或 long 位运算均可）
3. 目录树仅存内存，磁盘镜像只持久化块数据与元数据（实现方式自定，需能完整恢复）
4. 禁止用 `java.io.File` 表示"文件系统内的文件"（持久化镜像文件除外）
5. 代码需要说明块分配与回收的一致性保证

## 性能要求

- 单次读写在 O(文件块数) 内完成
- 创建 1000 个文件、总数据量 512KB 的操作集应在 2 秒内完成
- 无特殊性能要求，重点在于块管理与路径解析的正确性

## 异常情况

1. 路径为 `null`、空串、不以 `/` 开头或含非法字符：抛出 `IllegalArgumentException`
2. 路径中某级不存在：抛出 `java.nio.file.NoSuchFileException` 或 `IllegalArgumentException`（注释说明选择）
3. 创建时同名项已存在：抛出 `IllegalArgumentException`
4. 删除非空目录：抛出 `IllegalStateException`
5. 磁盘空间不足：`write` 抛出 `IllegalStateException`，且已分配的块必须回滚回收
6. `read`/`delete` 目标是目录或不存在：抛出对应异常；块号越界 `Disk` 抛 `IllegalArgumentException`

## 验收标准

1. 写入一个跨 5 块的文件后读回，内容逐字节一致
2. 多级目录创建、解析（含 `.` 与 `..`）正确
3. 删除文件后空闲位图回收全部块，可再分配；删除非空目录被拒绝
4. `saveTo` 后 `loadFrom` 恢复的文件系统目录树与文件内容完整一致
5. 空间不足时抛异常且不留下未回收的块（位图守恒）
6. `ls` 输出格式统一、排序正确
7. 代码通过全部单元测试

## 测试要求

1. 编写单元测试覆盖：
   - 正常：单块文件、多块文件读写、追加、多级目录、ls
   - 路径：`/`、深层路径、`.`/`..`、重复创建、大小写敏感
   - 边界：空文件、文件大小恰好整块倍数、磁盘写满前最后一个块
   - 异常：非法路径、目录不存在、非空目录删除、空间不足回滚
2. 持久化：保存 → 加载 → 全目录树与内容比对
3. 压测：1000 文件创建/删除后位图回到初始状态（无泄漏）

## 交付要求

1. `Disk.java` - 模拟磁盘
2. `Inode.java`、`Directory.java` - 元数据结构
3. `SimpleFileSystem.java` - 文件系统主体
4. `FileSystemDemo.java` - 演示程序
5. 对应单元测试文件

## 提示

- 位图管理空闲块：分配找第一个 0，回收置 0，写镜像时位图一并序列化
- 索引分配让 Inode 直接持有块号列表，追加时从位图再要新块
- 路径解析先按 `/` 切分，再从根目录逐级下钻，`..` 回上级
- 写文件跨块时按块切片拷贝，注意最后一块的剩余部分
- 空间不足回滚最简单的做法：先在临时列表收集将分配的块号，全部拿到后才真正写入
