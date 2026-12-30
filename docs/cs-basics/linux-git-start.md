---
title: 第 3 课：Linux、Git 与 Docker 实操上手
description: 从 WSL2 安装到 Bash 命令、权限、Shell 脚本、Git 分支与后悔药、Docker 部署 Nginx 与多阶段构建的实操教程
updated: '2026-12-30'
---

# 第 3 课：Linux、Git 与 Docker 实操上手 {#linux-git-start}

这一课不讲空理论，目标是让你**打开终端不害怕**：学会在 Linux 里翻目录、看日志、杀进程、写一个小脚本；用 Git 管代码、开分支、解冲突、吃后悔药；最后用 Docker 把网站和数据库一键跑起来。请边看边敲，命令只有亲手敲错过才会记住。

## 1. 为什么程序员必须会 Linux？怎么快速拥有一个 Linux？ {#why-linux}

你去公司实习或工作，代码最终部署的服务器 95% 以上跑的是 Linux。生产服务器通常**没有图形界面**，只有黑底白字的命令行（Shell），出了问题你不能远程桌面点鼠标，只能靠命令查日志、看 CPU、重启服务。

新手怎么零成本获得 Linux 环境？按推荐顺序选一种：

1. **Windows 用户首选 WSL2（Windows Subsystem for Linux）**：微软官方出品的真 Linux 内核，直接嵌在 Windows 里，文件互通、速度极快。
   - 第一步：右键开始菜单 →「终端管理员」或「Windows PowerShell（管理员）」，执行：
     ```powershell
     wsl --install
     ```
   - 第二步：安装完成后**重启电脑**。重启后「开始菜单」里会多出 **Ubuntu**，点开它。
   - 第三步：第一次打开会花一两分钟初始化，提示你设置 Linux 的**用户名和密码**（注意：输入密码时屏幕上**什么都不显示**，连星号都没有，这是 Linux 的安全惯例，正常打字按回车即可，不是卡死）。
   - 以后每次想进 Linux：打开 PowerShell 输入 `wsl` 回车，提示符变成 `用户名@电脑名:~$` 就进来了；输入 `exit` 回到 PowerShell。
2. **macOS 用户**：macOS 本身底层就是 Unix，自带「终端（Terminal）」App 与本课 95% 的命令通用（个别命令参数如 `sed -i` 略有差异，本课已注明）。要跑 Linux 软件或 Docker 时用 Docker Desktop 即可。
3. **备选方案**：买一台几十元的学生云服务器（阿里云/腾讯云 Ubuntu 镜像）用 PowerShell `ssh 用户名@公网IP` 远程登录，或者用 VMware 虚拟机装 Ubuntu。

> 本课后面的 Linux 命令默认以 **Ubuntu（Debian 系）** 环境演示，路径前提示符 `$` 是普通用户、`#` 是 root 超级管理员（不用你手动输入提示符本身）。

## 2. Bash 基础 15 个命令分组精讲 {#bash-commands}

不要孤立背命令，按「我在哪 → 看东西 → 造东西 → 读文件 → 组合过滤」五组来记。

### 第一组：我在哪、去哪（`pwd`、`ls`、`cd`）

| 命令 | 全称/含义 | 示例与说明 |
| --- | --- | --- |
| `pwd` | print working directory（我在哪个目录） | 输出如 `/home/zhangsan/projects` |
| `ls` | list（列出当前目录内容） | `ls -la`：`-l` 显示详细权限/大小/时间，`-a` 连隐藏文件（以 `.` 开头的文件如 `.bashrc`）一起显示 |
| `cd` | change directory（切换目录） | `cd ..` 回上一级目录；`cd ~` 或直接 `cd` 回自己家目录（`/home/你的用户名`）；`cd /` 去根目录；`cd -` 回到刚才所在的目录（极其好用） |

Linux 路径用正斜杠 `/`（Windows 习惯用反斜杠 `\`，但在 Git Bash/WSL 里正斜杠通吃）。`~` 代表当前用户的家目录，`/` 是整棵目录树最顶端的「根」，所有路径都从它分叉。

### 第二组：造目录、造文件、复制移动删除

| 命令 | 作用 | 示例与注意事项 |
| --- | --- | --- |
| `mkdir` | make directory 建目录 | `mkdir -p a/b/c`：`-p` 表示父目录不存在就一并创建（不加 `-p` 直接报 `No such file or directory`） |
| `touch` | 创建空文件（若已存在则刷新修改时间） | `touch hello.txt` |
| `cp` | copy 复制 | `cp a.txt b.txt` 复制文件；`cp -r dir1 dir2` 复制整个目录（`-r` 递归，目录必须加） |
| `mv` | move 移动 / 重命名 | `mv old.txt new.txt`（重命名）；`mv a.txt ~/Desktop/`（移动位置） |
| `rm` | remove 删除 | `rm file.txt` 删文件；`rm -rf dir` 强制删除整个目录 |

> **危险警告 `rm -rf`**：Linux 终端删除**不进回收站，删了就是彻底没了**！`-r` 是递归删除里面所有子目录，`-f` 是 force 强制、不问确认、不报错。绝对不要在 root 下敲 `rm -rf /`（删根目录）或者把变量写空导致路径变成 `/xxx`（如 `rm -rf $DIR/` 而 `$DIR` 为空就成了 `rm -rf /`）。**安全习惯：删除前先 `ls` 看一眼要删的路径到底是什么，确认无误再把命令开头的 `ls` 改成 `rm`（先只加 `-i` 让它逐个问你确认）。**

### 第三组：读文件（`cat`、`less`、`head`、`tail`）

- `cat app.log`：一次性把文件全部喷到屏幕上，**只适合小文件**（看几 KB 的配置文件）。
- `less app.log`：分页查看大文件（几百 MB 的日志用它），按空格翻下一页，按 `↑`/`↓` 一行行滚，按 `q` 退出，按 `/关键字` 搜索回车后按 `n` 跳下一个匹配。千万别用 `cat` 打印几个 G 的日志把终端卡死。
- `head -n 20 app.log`：只看**开头前 20 行**（不加 `-n 20` 默认前 10 行）。常用来查看日志格式。
- `tail -n 100 app.log`：只看**末尾最后 100 行**。
- `tail -f app.log`：`-f` = follow（追踪），**实时盯着日志末尾**，文件一有新日志写进来就实时刷出来——线上排查接口报错必用命令，按 `Ctrl+C` 退出追踪。

### 第四组：重定向与管道——Linux 的乐高积木

- `>` **覆盖重定向**：把左边命令的输出写进文件（文件不存在就创建，**存在则清空原内容**！）。
- `>>` **追加重定向**：追加到文件末尾，不清空原内容。
- `|` **管道（Pipe）**：把左边命令的输出，当作右边命令的输入。像流水线传送带。
- `grep 关键字`：过滤器，只保留含有该关键字的行。
- `wc -l`：word count，`-l` 表示统计行数（line）。

### 动手实验：造一份模拟日志，筛出 ERROR 并统计条数

把下面这一整块直接复制到 Ubuntu / macOS 终端里粘贴执行（每行命令都能直接跑）：

```bash
# 1. 建一个练习目录并进入
mkdir -p ~/linux-lab && cd ~/linux-lab

# 2. 用 cat 配合 EOF 多行写入，一次生成 app.log 模拟日志文件
cat > app.log << 'EOF'
2026-12-30 10:00:01 INFO  User 1001 login success
2026-12-30 10:00:05 INFO  Query order list cost=12ms
2026-12-30 10:00:08 ERROR Database connection timeout, orderId=8821
2026-12-30 10:00:12 INFO  User 1002 login success
2026-12-30 10:00:15 WARN  Memory usage high: 85%
2026-12-30 10:00:19 ERROR NullPointerException at OrderService.java:88
2026-12-30 10:00:23 INFO  Health check ok
2026-12-30 10:00:30 ERROR Database connection timeout, orderId=8825
EOF

# 3. 查看文件末尾 5 行
tail -n 5 app.log

# 4. 用管道筛出所有 ERROR 行，并统计一共有几行 ERROR
grep "ERROR" app.log | wc -l

# 5. 把筛出来的 ERROR 行追加保存到 error.log（重定向到文件）
grep "ERROR" app.log > error.log

# 6. 确认 error.log 内容（应为 3 行错误日志）
cat error.log

# 7. 追加一条新错误到原日志末尾，观察 >> 不会清空原有日志
echo "2026-12-30 10:01:00 ERROR New payment failure" >> app.log
grep -c "ERROR" app.log
```

预期运行输出（关键几行）：

```text
2026-12-30 10:00:30 ERROR Database connection timeout, orderId=8825
2026-12-30 10:00:23 INFO  Health check ok   ← tail 输出顺序按时间从上到下（上面是示例末尾片段）
...
3
2026-12-30 10:00:08 ERROR Database connection timeout, orderId=8821
2026-12-30 10:00:19 ERROR NullPointerException at OrderService.java:88
2026-12-30 10:00:30 ERROR Database connection timeout, orderId=8825
4
```

（`tail -n 5` 输出的是倒数第 5 行到最后一行，共 5 行且保持原先后顺序；`grep -c "ERROR"` 是 `grep` 自带的计数参数，直接输出 `4`。）

## 3. 文件权限：`-rw-r--r--` 到底在说什么 {#permissions}

在 Linux 里执行 `ls -l`，看到的第一列字符串：

```text
- r w - r - - r - -
│ └─┬─┘ └─┬─┘ └─┬─┘
│   │     │     └── 其他人（Others）：r-- → 只能读（4）
│   │     └──────── 所属组（Group）：  r-- → 只能读（4）
│   └────────────── 所有者（User）：   rw- → 可读可写（4+2=6）
└────────────────── 文件类型：- 普通文件，d 目录，l 软链接（快捷方式）
```

以 `-rw-r--r--`（数字权限 `644`）为例：
- **所有者（owner）**：文件的创建者，拥有 `rw-`（读、写）权限。
- **所属组（group）**：文件所属用户组里的其他成员，拥有 `r--`（只读）。
- **其他人（others）**：既不是所有者也不在组里的路人，只有 `r--`（只读）。

### `chmod` 数字权限怎么算：4 读、2 写、1 执行

每种权限对应一个分值，把一类人的三个权限分值相加就得到一个 0~7 的数字：
- **读 `r` = 4**（对文件是读内容，对目录是 `ls` 看里面有什么）
- **写 `w` = 2**（改文件内容，对目录是能增删文件）
- **执行 `x` = 1**（对脚本/二进制是能不能运行它，对目录是能不能 `cd` 进去！）

最常见的两个数字：
- **`chmod 644 file.txt`**：`6 = 4+2`（所有者能读写），`4`（组只读），`4`（其他人只读）。适合普通配置文件、代码文件。
- **`chmod 755 script.sh`**：`7 = 4+2+1`（所有者读写执行），`5 = 4+1`（组和其他人可读可执行，但**不能改**你的脚本）。任何 Shell 脚本想直接 `./backup.sh` 运行，都必须有 `x` 执行权限。

另外两个常用操作：
- `chmod +x deploy.sh`：给用户加上执行权限（不用记数字的懒人写法）。
- `chown`：change owner 改文件主人。例如 `sudo chown zhangsan:zhangsan /var/www/html/index.html` 把文件所有者和所属组改成 `zhangsan`。

### 为什么改系统文件要加 `sudo`？

`/etc`、`/usr` 等系统目录的所有者是超级管理员 **root**，普通用户只有读权限没有写权限。直接改会报 `Permission denied`（权限不够）。`sudo`（superuser do）意思是「**临时借用 root 的权力执行这一条命令**」，它会要求输入你自己的密码，用完这一次就恢复普通身份（而不是像 `su` 那样长期变成 root，防误删）。

::: danger 安全原则
不要把 `sudo` 当万能膏药不加思考就敲。看到需要 `sudo` 先想清楚这条命令要改什么系统文件。网上教程让你 `sudo rm -rf` 什么目录时，先停下来确认三遍。
:::

## 4. 进程管理与软件包安装 {#process-pkg}

### 看进程与杀进程：`ps aux`、`top`、`kill -15` vs `kill -9`

- `ps aux`：把当前系统所有进程快照打印出来（`a` 所有用户、`u` 显示用户和 CPU 内存占用、`x` 包含无终端后台进程）。常配合 `ps aux | grep java` 找 Java 进程 PID。
- `top`：动态实时刷新的任务管理器，第一屏看 CPU 和内存总占用，下面列表按 `P` 按 CPU 排序、按 `M` 按内存排序，按 `q` 退出。（macOS 按 `q` 同样退出。）
- 命令行杀进程用 `kill PID`（PID 就是进程号）：
  - **`kill -15 PID`（默认 `kill PID` 就是发 15 号 SIGTERM）**：**礼貌通知**进程「请你准备关机了」。进程收到信号后有机会执行清理代码：关闭数据库连接、把内存里没写完的数据刷到磁盘、释放锁，然后自己体面退出。**线上停服务首选这个**。
  - **`kill -9 PID`（SIGKILL）**：**直接拔电源强杀**。内核直接把进程从内存抹掉，进程自己连一句遗言都来不及说——没写完的文件可能损坏、锁没释放、子进程变孤儿。**只有 `kill -15` 等了几秒进程还赖着不死时，才用 `kill -9` 兜底**。

### 后台运行与端口占用排查

- 前台运行一个程序后，终端就被它占住了，关窗口它也就停了。想让它在后台跑：
  - 命令末尾加 `&`：`python3 -m http.server 9000 &`（放后台运行）。
  - `nohup`：`nohup java -jar app.jar > app.log 2>&1 &`——`nohup` 让你退出 SSH 终端后程序也不会收到挂断信号而退出，`> app.log` 把标准输出写进日志，`2>&1` 把标准错误（文件描述符 2）也合并到标准输出（1）指向的同一个文件里，最后 `&` 放后台。
  - `jobs`：查看当前终端会话里挂着哪些后台任务（显示 `[1] Running ...`）；`fg %1` 把 1 号任务拉回前台；`bg %1` 让暂停的后台任务继续在后台跑。
- **`lsof -i :8080` 查谁占用了 8080 端口**（前后端联调最常见痛点！）：
  `lsof` = list open files（Linux 里一切皆文件，网络连接也是文件）。执行 `sudo lsof -i :8080` 会列出哪条命令（`COMMAND`）、哪个 PID（`PID`）正在监听 TCP 的 `8080` 端口，确认是自己的残留进程后 `kill PID` 即可。Ubuntu 最小化安装若提示找不到 `lsof`，执行 `sudo apt install lsof` 安装，或者用 `ss -tlnp | grep 8080` 代替。

### 软件包管理：Ubuntu 的 `apt` 与 CentOS 的 `yum/dnf`

Linux 装软件不像 Windows 去网页下载 `.exe` 安装包，而是直接用包管理器从官方仓库一条命令下载安装好（自动处理依赖）：

```bash
# Ubuntu / Debian（最常见）：
sudo apt update                # 先更新软件包列表索引（不是升级所有软件！）
sudo apt install -y vim git curl lsof   # -y 自动回答 yes；同时装多个包用空格隔开
sudo apt remove vim            # 卸载软件

# CentOS 7 用 yum；CentOS Stream / Rocky / RHEL 8+ 用 dnf（yum 是 dnf 的兼容别名）：
sudo dnf check-update
sudo dnf install -y git vim lsof
```

## 5. Shell 脚本小实战：写一个自动打包备份脚本 `backup.sh` {#shell-script}

Shell 脚本就是把一连串你平时手敲的命令写进一个文件，让机器自动按顺序执行。下面我们写一个实用小脚本：接收一个目录路径作为参数，把它打包压缩成带当天日期的 `.tar.gz` 文件。

新建文件 `nano backup.sh`（或 `vim backup.sh`），粘贴以下内容：

```bash
#!/bin/bash
# ^ 这一行叫 Shebang（释伴），告诉操作系统用 /bin/bash 来解释执行本脚本

set -euo pipefail
# set 后面跟三个选项，是生产级 Shell 脚本的“安全带”：
# -e (errexit): 任何一条命令执行失败（返回非 0 退出码），脚本立即中止退出，绝不带着错误继续往下跑！
# -u (nounset): 引用了未定义的变量（如拼错变量名）直接报错退出，而不是默默当成空字符串。
# pipefail: 管道命令（如 cmd1 | cmd2）中只要有一个环节失败，整条管道就算失败（默认只看最后一个命令的退出码）。

# 变量赋值：等号两边绝对不能有空格！（有空格 Bash 会以为你在运行一个叫 DIR 的命令）
# $1 代表运行脚本时传入的第 1 个命令行参数，${1:?...} 在参数为空时报错并退出，配合 set -u 更安全
TARGET_DIR="${1:?用法: ./backup.sh <要备份的目录路径>}"

# 检查目标目录是否存在，不存在就打印错误到标准错误（>&2）并以退出码 1 退出
if [ ! -d "$TARGET_DIR" ]; then
  echo "错误：目录 '$TARGET_DIR' 不存在！" >&2
  exit 1
fi

# $(...) 表示执行括号里的命令并把输出结果赋值给变量；$(date +%Y%m%d_%H%M%S) 生成 20261230_153000 格式时间戳
BACKUP_NAME="backup_$(basename "$TARGET_DIR")_$(date +%Y%m%d_%H%M%S).tar.gz"
# $HOME 是环境变量，指向当前用户家目录（如 /home/zhangsan）
DEST_DIR="$HOME/backups"
mkdir -p "$DEST_DIR"

echo "开始备份目录: $TARGET_DIR ..."
# tar 打包压缩：-c 创建归档(create)，-z 用 gzip 压缩，-f 指定输出文件名(file)
# -C "$TARGET_DIR" 表示先切换进目标目录再打包，这样压缩包里存的是目录里的内容而不是一长串绝对路径
tar -czf "$DEST_DIR/$BACKUP_NAME" -C "$TARGET_DIR" .

echo "备份完成！文件保存在: $DEST_DIR/$BACKUP_NAME"
ls -lh "$DEST_DIR/$BACKUP_NAME"
```

保存后回到终端，按顺序执行下面命令跑通它：

```bash
chmod +x backup.sh                 # 给脚本加上可执行权限（x）
mkdir -p ~/test-backup             # 造一个测试目录
echo "important data" > ~/test-backup/readme.txt

./backup.sh ~/test-backup          # ./ 表示运行当前目录下的脚本（因为当前目录默认不在 PATH 搜索路径里）
# 也可以验证脚本的安全保护：故意传一个存在的空变量或不存在的路径看它是否报错退出
./backup.sh /non-existent-dir || echo "脚本安全退出了，没有继续误执行！"
```

你会看到脚本先打包好文件到 `~/backups/` 下，最后 `ls -lh` 显示压缩包大小；而传不存在目录时，`if` 判断拦截并退出，不会生成一个空备份。

## 6. Git 从零到协作：四个区、分支与解冲突 {#git-basic}

### 先搞懂四个区：代码在仓库里的旅行路线

新手对 Git 混乱，90% 是因为不知道 `git add` 和 `git commit` 到底干了什么。记住代码要过四道门：

```text
┌───────────────────┐  git add    ┌───────────────────┐  git commit  ┌───────────────────┐  git push   ┌───────────────────┐
│   工作区           │ ─────────→ │   暂存区           │ ──────────→ │   本地仓库         │ ─────────→ │   远程仓库         │
│ Working Directory │            │ Stage / Index     │             │ Local Repository  │            │ Remote (GitHub/   │
│ （你编辑器里改的   │            │ （购物车：本次准备 │             │ （正式打包成一次   │            │  Gitee 上的仓库）  │
│   文件实际内容）   │            │   要提交的改动清单）│             │   提交 commit）    │            │                   │
└───────────────────┘            └───────────────────┘             └───────────────────┘            └───────────────────┘
        ▲                                                                                                        │
        └──────────────────────────────  git pull（拉取远程最新提交并合并到本地） ←───────────────────────────────┘
```

为什么中间多一个「暂存区」？比如你工作区改了 5 个文件，其中只有 3 个属于「修复登录 bug」，另外 2 个是你顺手改的「页面颜色」。有了暂存区，你可以只 `git add` 那 3 个文件进购物车，然后 `git commit` 只提交这 3 个，提交粒度干干净净。另外 Git 仓库里所有提交都存在项目的 `.git/` 隐藏目录下——删掉 `.git` 目录，本地 Git 历史就没了。

### 第一次使用：配置身份、初始化或克隆

```bash
# 每台新电脑只需要配置一次（--global 写入用户目录 ~/.gitconfig，commit 会署名它）
git config --global user.name "Your Name"
git config --global user.email "you@example.com"

# 检查配置是否生效
git config --list

# 方式 A：从零新建一个本地仓库
mkdir git-demo && cd git-demo
git init                      # 当前目录下生成隐藏 .git 目录，默认主分支通常是 main

# 方式 B：从远程克隆别人已有的仓库（自带完整历史，自动关联远程）
# git clone https://github.com/你的用户名/仓库名.git
```

### `.gitignore`：哪些文件不该进 Git？

在项目根目录建一个名为 `.gitignore` 的文件，把不想被 Git 跟踪的文件名/规则写进去：

```gitignore
node_modules/    # 前端依赖目录（可能几百 MB，每个人都能用 package.json 重装，提交上去纯属灾难）
target/          # Java Maven 编译输出目录
dist/            # 前端打包构建产物
*.log            # 所有以 .log 结尾的日志文件（每次运行都会变，容易引发冲突）
.idea/           # IntelliJ IDEA 个人本地配置（每个人的 JDK 路径、窗口布局不同）
.vscode/         # VS Code 个人配置
*.class          # Java 编译后的字节码文件
```

**为什么要忽略编译产物和依赖？** 因为 Git 的职责是追踪**源代码**的变更历史。`target/`、`dist/`、`*.class` 随时都能由源码重新编译生成，提交它们只会让仓库体积膨胀、每次编译后全是没意义的冲突。

### 分支 Branch：指向提交的一枚书签

Git 里的每次提交（commit）是一个节点，像链条一样串成历史线。**分支本质上只是一个指向某个 commit 对象的轻量指针（书签）**！`git switch`（或 `git checkout`）切分支，就是让 HEAD 这枚「当前书签」跳到另一个分支指针上，并据此恢复工作区文件——不像 SVN 那样要把整个目录复制一遍，所以 Git 切分支快如闪电。

### 完整实操：建分支开发 → 合并 → 制造并解决冲突

下面这套命令按顺序复制到终端执行（在 Linux/macOS Bash、Windows Git Bash 或 PowerShell 中均可运行，PowerShell 中用 `Set-Content` 或直接用 `echo` 也行，以下用跨平台兼容写法）：

```bash
# 1. 初始化练习仓库，把主分支命名为 main，并关联一个初始提交
cd ~/linux-lab
mkdir git-practice && cd git-practice
git init -b main

# 2. 写第一个文件并提交到 main
echo "hello world" > app.txt
git add app.txt
git commit -m "init: 添加初始文件"

# 3. 创建并切换到 feature-login 分支开发（等价于 git branch feature-login 再 git switch feature-login）
git switch -c feature-login

# 4. 在分支上修改 app.txt 并提交
echo "hello from feature-login" > app.txt
git add app.txt
git commit -m "feat: 登录功能修改文案"

# 5. 切回 main 分支（此时 app.txt 自动恢复成 main 分支上的 "hello world"）
git switch main
cat app.txt

# 6. 在 main 上也改同一行，制造一个必然冲突的场景
echo "hello from main" > app.txt
git add app.txt
git commit -m "fix: main 分支独立修改文案"

# 7. 把 feature-login 合并进 main → 因为两边改了同一行，Git 无法自动判断听谁的，产生冲突
git merge feature-login
```

执行第 7 步后，运行 `cat app.txt`，你会看到冲突标记：

```text
<<<<<<< HEAD
hello from main
=======
hello from feature-login
>>>>>>> feature-login
```

三个标记的含义：
- `<<<<<<< HEAD` 到 `=======` 之间：**当前所在分支（HEAD，即 main）**的内容。
- `=======` 到 `>>>>>>> feature-login` 之间：**被合并进来的分支（feature-login）**的内容。

**手动解决冲突的标准四步**：
1. 用编辑器打开 `app.txt`，删掉 `<<<<<<<`、`=======`、`>>>>>>>` 这三行标记符号，并决定最终保留什么内容。比如两行都想保留，就改成：
   ```text
   hello from main
   hello from feature-login
   ```
2. 保存文件后执行 `git add app.txt`（告诉 Git：这个文件的冲突我解决好了）。
3. 执行 `git commit -m "merge: 合并 feature-login 并解决冲突"`（合并冲突时 Git 已准备好合并信息，也可直接敲 `git commit` 用默认信息）。
4. 运行 `git status` 确认显示 `nothing to commit, working tree clean`。

### 推送远程与 Pull Request（PR）协作流

想把代码放到 GitHub 或 Gitee 上和别人协作，先建一个空远程仓库（建的时候**不要勾选初始化 README**，避免远程多出一个本地没有的提交），然后关联并推送：

```bash
# 关联远程仓库地址（origin 是给这个远程地址起的别名，约定俗成叫 origin）
git remote add origin https://github.com/你的用户名/git-practice.git

# 第一次推送本地 main 分支，-u 绑定上游分支（以后直接敲 git push 就行）
git push -u origin main

# 推送特性分支到远程
git push origin feature-login
```

公司团队协作一般不直接 push 到 `main`（防止把线上搞崩），标准 **PR（Pull Request，GitLab 叫 MR）流程**是：
1. 从最新 `main` 切出特性分支（`git switch -c feature-pay`）开发、commit。
2. `git push -u origin feature-pay` 推到远程。
3. 去 GitHub / Gitee 网页上点「New Pull Request / 新建合并请求」：源分支选 `feature-pay`，目标分支选 `main`。
4. 填清楚这次改了什么，指定同事 Review 代码 → 同事点「Approve 批准」→ 点「Merge 合并」，代码才正式进入 `main`。本地随后执行 `git switch main && git pull` 同步最新代码。

## 7. Git 后悔药专题：改错了怎么救？ {#git-undo}

新手最怕「我不小心把东西弄坏了」，按**错误发生在哪个区**对症下药：

| 场景 | 命令 | 会发生什么与注意点 |
| --- | --- | --- |
| 刚 commit，**提交说明（message）写错字了** | `git commit --amend -m "正确的新提交信息"` | 修改最后一次 commit 的信息（甚至可以把漏 `git add` 的文件加进来一起 amend 进上一个提交）。注意它会生成一个**新哈希值**替换旧 commit，未 push 前随便用 |
| **暂存区加错了文件**（`git add` 多了，commit 还没做） | `git restore --staged 文件名` | 把文件从暂存区退回工作区（取消 add），**工作区里你写的代码原封不动保留**，非常安全 |
| **工作区文件改乱了，想丢弃未 add 的修改** | `git restore 文件名` | 用暂存区/HEAD 里的版本覆盖工作区文件。⚠️ **危险不可逆！未 add 过的修改会直接永久丢失**，执行前请三思 |
| **commit 提交了，但还没 push，想撤回最后一次 commit** | `git reset --soft HEAD~1` 或 `git reset --mixed HEAD~1` | 把 HEAD 书签退回上一个提交：`--soft` 撤回 commit 但改动**还留在暂存区**（方便换个信息重新 commit）；`--mixed`（默认）撤回 commit 且清空暂存区，但改动**留在工作区**。别加 `--hard`（`--hard` 连工作区代码一起删光） |

查看分支历史图的神器（比 `git log` 刷屏清爽得多）：

```bash
git log --oneline --graph --all
# --oneline 每个 commit 压缩成一行（短哈希 + 说明）
# --graph   画出分支分叉与合并的 ASCII 星号线
# --all     显示所有分支而不只是当前分支
```

输出类似：

```text
*   a1b2c3d (HEAD -> main) merge: 合并 feature-login 并解决冲突
|\
| * 9f8e7d6 feature 文案修改 (feature-login)
* | 1234abc fix: main 分支独立修改文案
|/
* 000aaaa init: 添加初始文件
```

### 已经 push 到公共分支的代码出错了，怎么办？—— 只用 `git revert`

**黄金铁律：已经 push 到公共远程分支（尤其多人共用的 `main`、`develop`）的提交，绝对优先用 `git revert <commit>`（行内代码示例：`git revert a1b2c3d`），绝对不要 `git reset` 后 `git push -f`！**

- **`git revert <commit>` 的原理**：它不改历史！而是**新生成一个「反向补丁」提交**——比如上一个 commit 是把 `price` 从 10 改成 20，`revert` 就新提交一个把 `price` 从 20 改回 10 的 commit，然后正常 `git push` 上去。
- **为什么不能用 `reset` + `push -f`？** 假设你在本地用 `git reset --hard HEAD~1` 抹掉了远程最新的提交，再 `git push --force` 强行覆盖远程历史：你的同事刚才已经 `git pull` 拿到了那个提交、甚至在它基础上写了新功能——你一强推，**同事本地与远程历史分叉，下次一 pull 整个分支历史乱成一锅粥，同事的新代码还可能被你覆盖丢失**。公共分支安全靠大家维护，`revert` 保留完整历史记录、可追溯、对同事零伤害（除非你在自己的私有玩具分支，确认没人拉过才考虑强推）。

## 8. Docker 容器入门：把「运行环境」一起打包的集装箱 {#docker-intro}

### 为什么「在我电脑上明明能跑」？

你电脑装着 Node 22、Java 17、Redis 7，代码跑得好好的；部署到客户服务器上，对方装的是 Java 11，环境变量没配，一跑就崩。**Docker 的思路就是集装箱类比**：远洋货轮不管箱子里装的是衣服还是机器，集装箱的标准尺寸都一样。Docker 把你的**应用程序 + 它依赖的运行时（JRE/Node）+ 系统库配置**一起打包成一个标准化的**镜像（Image）**，搬到任何装了 Docker 的机器上，跑出来的环境都 100% 一致。

- **镜像（Image）**：只读的模板/安装包（比如 `nginx:alpine` 就是打包好的 Nginx 镜像）。名字后面 `:alpine` 叫标签（Tag），代表版本，alpine 版基于超轻量 Linux 只有几 MB~几十 MB。
- **容器（Container）**：镜像运行起来后的一个**隔离进程实例**。同一个镜像可以同时启动 10 个容器（就像一张图纸盖 10 栋独立的房子），容器有隔离的文件系统、网络和进程空间，但共享宿主机操作系统内核（所以比虚拟机快得多、省资源得多）。

**安装简述**：Windows 用户下载安装 **Docker Desktop**，安装时勾选「Use WSL 2 instead of Hyper-V（推荐）」即启用 WSL2 后端（如果之前已按第 1 节装好 WSL2 Ubuntu，在 Docker Desktop 设置 → Resources → WSL Integration 里打开 Ubuntu 开关，就能在 Ubuntu 终端里直接用 `docker` 命令）。macOS 下载对应芯片（Apple Silicon / Intel）的 Docker Desktop 即可。装好后在终端执行 `docker --version` 验证。

### 五大命令跑通 Nginx（边敲边看现象）

确保 Docker Desktop 已在运行，按顺序执行：

```bash
# 1. 运行容器：-d 后台运行(detached)，--name 给容器起名 web，-p 端口映射 宿主机端口:容器端口
# 首次执行会自动从 Docker Hub 下载 nginx:alpine 镜像
docker run -d --name web -p 8080:80 nginx:alpine

# 2. 查看正在运行的容器（看到 web 且 STATUS 是 Up 就成功了；看全部容器加 -a）
docker ps

# 3. 打开浏览器访问 http://localhost:8080 ，你会看到 “Welcome to nginx!” 欢迎页！

# 4. 实时查看容器内部日志（按 Ctrl+C 只退出日志查看，不会关掉容器）
docker logs -f web
# 另开一个终端多刷新几次 http://localhost:8080 ，回来看日志里会刷出 200 访问记录！

# 5. 进入正在运行的容器内部（-i 保持交互输入，-t 分配一个伪终端；sh 是 alpine 精简版的命令解释器）
docker exec -it web sh
# 进去后提示符变成 / # ，你已经是容器里的 Linux 系统了！执行下面命令看看：
ls /usr/share/nginx/html     # Nginx 默认网页目录就在这里！
cat /usr/share/nginx/html/index.html
exit                         # 退出容器内部终端，回到宿主机

# 6. 用完清理：先停止容器，再删除容器（-f 强删运行中的容器也可以一步 rm -f web）
docker stop web
docker rm web
```

### `-p 8080:80` 端口映射到底是什么原理？

容器是一个隔离的小房间：Nginx 在**容器内部**监听的是它自己的 `80` 端口（标准 HTTP 端口），默认情况下你在宿主机浏览器访问 `http://localhost:80` 是访问不到的，因为容器有自己的网络命名空间（虚拟网卡、独立 IP）。

`-p 8080:80` 的意思是：**「把宿主机（你的电脑）的 8080 端口收到的流量，转发给 web 这个容器的 80 端口」**。格式永远是 `-p 宿主机端口:容器端口`。

- 左边 `8080` 是你自己挑的、方便记忆的宿主机端口（如果你电脑 8080 被占了，就改成 `-p 9090:80`，然后浏览器访问 `localhost:9090`）。
- 右边 `80` 由镜像里的服务决定（Nginx 默认在容器里听 80，改不了右边的 80 除非改 Nginx 配置）。

## 9. 亲手写 Dockerfile：多阶段构建部署前端静态站 {#dockerfile-practice}

### 为什么要多阶段构建？

如果我们把打包过程也放在最终镜像里，最终镜像就得装着几百 MB 的 Node.js、pnpm 和 `node_modules`——而真正运行静态网站只需要 Nginx 和一个几 MB 的 `dist` 目录。

**多阶段构建（Multi-stage Build）**：Dockerfile 里写两个 `FROM`，第一个阶段用 Node 镜像当「生产车间」把源码编译打包出 `dist`，第二个阶段换干净的 Nginx 镜像当「交付集装箱」，用 `COPY --from=build` 只把第一阶段产出的 `dist` 拷过来，生产车间的 Node 环境直接丢弃！最终镜像从近 1GB 瘦身到 **20~30MB**。

### 准备项目和 `Dockerfile`

找一个你本地的 Vite + Vue/React 静态前端项目（目录里要有 `package.json`、`pnpm-lock.yaml`、`vite.config.js`，且 `pnpm build` 能生成 `dist` 目录）。在项目**根目录**新建一个文件名为 `Dockerfile`（**没有后缀名**）的文件：

```dockerfile
# 第一阶段：编译打包阶段，给这个阶段起个别名 AS build（以后引用这个名字）
# node:22-alpine 自带 Node 22 运行环境，且内置 corepack（可用来启用 pnpm）
FROM node:22-alpine AS build

# 在容器内创建 /app 目录并设为后续命令的工作目录（类似 cd /app）
WORKDIR /app

# 启用 corepack 并激活 pnpm（Node 22 官方推荐方式）
RUN corepack enable

# 只先复制 package.json 和 lock 文件（而不是先复制全部源码！原因见下方「分层缓存」）
COPY package.json pnpm-lock.yaml ./

# 根据 lock 文件严格安装依赖
RUN pnpm install --frozen-lockfile

# 再复制剩下的所有项目源代码
COPY . .

# 执行打包命令，产出 /app/dist 目录（如果你的项目是 npm，就改成 npm ci && npm run build）
RUN pnpm build

# 第二阶段：正式运行阶段，从一个全新的超轻量 Nginx 镜像重新开始
FROM nginx:alpine

# 把第一阶段（名叫 build 的阶段）里 /app/dist 的产物，复制到 Nginx 默认静态网站根目录
COPY --from=build /app/dist /usr/share/nginx/html

# 声明容器将监听 80 端口（文档说明作用，实际映射仍靠运行时 -p）
EXPOSE 80

# 容器启动时执行的命令（nginx 官方默认已有这条，写出来方便理解；daemon off 保持前台运行）
CMD ["nginx", "-g", "daemon off;"]
```

在 Dockerfile 同级目录建一个 `.dockerignore` 文件（作用类似 `.gitignore`，告诉 Docker 打包上传构建上下文时别传无关大目录）：

```text
node_modules
dist
.git
.idea
```

### 分层缓存：为什么「先 COPY package.json 再 COPY . .」能省一半构建时间？

Docker 构建镜像是**一层一层叠积木**的，每条 `RUN`、`COPY` 指令生成一个只读层。只要某一层和它上面的父层没变，Docker 就直接复用上一次构建好的缓存层，**跳过执行**！

如果你一上来写 `COPY . .` 再 `RUN pnpm install`：那你哪怕只改了一个页面的一个标点符号，`COPY . .` 这一层就失效了，导致后面的 `pnpm install` 也被迫重新联网下载全部依赖（慢则 3~5 分钟）！

而按我们上面的写法：
1. `COPY package.json pnpm-lock.yaml ./` + `RUN pnpm install` 放在前面——**只要你不改依赖，这两层永远命中缓存，秒过！**
2. `COPY . .` 和 `RUN pnpm build` 放在后面——只改业务代码时，Docker 只重新执行最后两步，几十秒就能出镜像。

### 构建与运行命令

```bash
# -t 给镜像起名并打标签 my-site:latest，末尾的点 . 表示「以当前目录作为构建上下文（把代码发给 Docker 引擎）」
docker build -t my-site .

# 用刚构建好的镜像启动容器，把宿主机 8080 映射到容器 80
docker run -d --name my-site-web -p 8080:80 my-site

# 浏览器打开 http://localhost:8080 就能看到你的前端页面了！
# 看完后可以顺手查看镜像体积对比：
docker images my-site

# 清理测试容器：
docker stop my-site-web && docker rm my-site-web
```

## 10. `compose.yaml`：一键拉起「网站 + 数据库」组合 {#compose}

真实项目不可能只有一个 Nginx——后端应用通常还要连一个数据库。如果每个服务都手动敲一长串 `docker run -e ... -v ...` 又难记又容易漏，Docker Compose 允许你用**一个 YAML 文件声明所有服务**，然后一条命令全部拉起来。

以「前端 Nginx + MySQL 8 数据库」为例，在项目根目录新建 `compose.yaml`（新版 Docker Compose 推荐文件名，与旧的 `docker-compose.yml` 等价，推荐优先用 `compose.yaml`）：

```yaml
# Compose 文件版本规范已由 Docker 官方废弃 version 字段，直接写 services 即可

services:
  # 服务 1：我们的前端静态网站（服务名自定义为 web）
  web:
    build: .                         # 直接根据当前目录的 Dockerfile 自动构建镜像（不用先手动 docker build）
    container_name: demo-web         # 指定容器名字
    ports:
      - "8080:80"                    # 宿主机 8080 → 容器 80（YAML 里端口映射建议加引号防止冒号歧义）
    depends_on:
      - db                          # 启动顺序：先启动 db 服务，再启动 web
    restart: unless-stopped          # 机器重启后自动拉起容器，除非手动 stop 过

  # 服务 2：MySQL 8 数据库（服务名自定义为 db，这个名字在网络里能直接当域名用！）
  db:
    image: mysql:8.4                 # 直接用现成的官方 MySQL 镜像，不用写 Dockerfile
    container_name: demo-mysql
    environment:                     # 通过环境变量初始化数据库配置
      MYSQL_ROOT_PASSWORD: root123456
      MYSQL_DATABASE: shopdb         # 首次启动自动建一个名为 shopdb 的数据库
    ports:
      - "3307:3306"                  # 故意把宿主机映射到 3307，避免和你本机已装的 MySQL 3306 冲突！
                                     # 本机 Navicat/命令行连 127.0.0.1:3307 就能连上这个容器数据库
    volumes:
      - mysql-data:/var/lib/mysql    # 数据持久化：把容器里存数据的目录挂载到 Docker 命名卷 mysql-data
                                     # 这样就算 docker compose down 删了容器，数据库里的数据也不会丢！
    healthcheck:                     # 健康检查：MySQL 启动要十几秒，给个探针确认它真起来了
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost", "-proot123456"]
      interval: 5s
      timeout: 3s
      retries: 10

# 顶级 volumes 声明上面用到的命名数据卷（由 Docker 自动管理存放位置）
volumes:
  mysql-data:
```

**重点理解网络互访与持久化**：
- **`networks`（Compose 默认自动创建）**：同一个 Compose 文件里的所有服务，会自动加入同一个内部虚拟局域网。`web` 容器里访问数据库时，连接地址**不要写 `localhost`**（容器里的 `localhost` 指容器自己，不是旁边的数据库！），而要写**服务名 `db`**——例如数据库连接串 `jdbc:mysql://db:3306/shopdb`（注意容器内部互访走的是容器内部端口 `3306`，不是映射到宿主机的 `3307`！Docker 内置 DNS 会把服务名 `db` 自动解析成 `db` 容器的内部 IP）。同理，如果后端 Java 服务加进来作为第三个服务 `app`，前端或后端互调也直接写 `http://app:8080`。
- **`volumes`（数据卷）**：容器本身是「用完即弃」的，容器一删里面文件系统的改动全没了。把数据库的数据目录 `/var/lib/mysql` 挂载到 `volumes` 里的 `mysql-data` 上，数据就存在了独立于容器生命周期之外的卷里——`docker compose down` 后再 `docker compose up -d`，之前插入的数据还在。

### 一键启动与销毁

```bash
docker compose up -d        # 自动构建 web 镜像、拉取 mysql 镜像，按依赖顺序后台启动两个服务（-d 后台）
docker compose ps           # 查看 compose 管理的这两个服务状态（healthy / running）
docker compose logs -f db   # 只看数据库服务的实时日志

# 用完了，一键停止并移除所有容器和默认网络（注意：因为声明了 volumes，数据库数据卷默认保留不删）
docker compose down
# 如果哪天想连数据库数据一起清空重来，才加上 -v：
# docker compose down -v
```

## 11. Linux + Git + Docker 一条龙实战作业 {#final-project}

把这一课学的东西串起来完成一个小项目，写完后你就拥有了超越大多数纯背八股新手的实操能力：

1. **用 Git 管理代码**：在 GitHub 或 Gitee 创建一个新仓库 `linux-docker-demo`，本地 `git clone` 下来，写 `README.md` 初始提交并 push 到 `main`。
2. **用 Shell 脚本自动造数据**：写 `gen_log.sh` 脚本（`chmod +x` 赋予执行权限），用 `for` 循环往 `app.log` 里追加 100 行日志（其中随机混入 10 行 `ERROR` 关键字），然后用一条管道命令统计 ERROR 行数。
3. **跑一个容器并查看日志**：用 `docker run` 起一个 Nginx 容器，映射宿主机 `8888` 端口，在容器内部用 `sh` 修改 `/usr/share/nginx/html/index.html` 的内容为「我的第一个 Docker 网站」，再用浏览器访问验证。
4. **提交分支并发 PR 合并**：切出 `feat/docker-nginx` 分支，把步骤 2、3 用到的脚本和 Dockerfile（跑一个自定义静态页的 Nginx）提交 commit，push 分支并在网页上提 PR 合并到 `main`。

<details><summary>展开实战提示（卡住了再点开）</summary>

- **步骤 2 提示**：生成 100 行可用：
  ```bash
  #!/bin/bash
  set -euo pipefail
  rm -f app.log
  for i in $(seq 1 100); do
    if [ $((i % 10)) -eq 0 ]; then   # $((...)) 是 Bash 算术运算，每第 10 行造一个 ERROR
      echo "$(date '+%F %T') ERROR simulated failure id=$i" >> app.log
    else
      echo "$(date '+%F %T') INFO  normal request id=$i" >> app.log
    fi
  done
  echo "总 ERROR 行数：$(grep -c 'ERROR' app.log)"
  ```
  跑之前确认脚本所在目录里没有重要的 `app.log` 文件会被 `rm -f` 删掉（在专门的实验空目录里运行最稳妥）。
- **步骤 3 改网页提示**：进容器 `docker exec -it 容器名 sh` 后，Alpine 镜像默认没有 vim，最简单的改法是直接执行：
  `echo '我的第一个 Docker 网站' > /usr/share/nginx/html/index.html`
  执行完敲 `exit` 退出容器，浏览器刷新 `http://localhost:8888` 即可看到新文字（浏览器若显示旧内容按 `Ctrl+F5` 强制刷新绕过缓存）。注意这个改动只存在容器里，容器删掉后还原——想想为什么？（因为没挂载 volume，也没用 Dockerfile 把文件 COPY 进镜像固化下来。）
- **步骤 4 自定义静态页提示**：不用前端构建工具也能写一个 Dockerfile：`FROM nginx:alpine`，加一行 `COPY index.html /usr/share/nginx/html/index.html`，构建后网页就固化在镜像里了。

</details>

## 下一步去哪学 {#next-steps}

- 查看面试与原理速查版：[Linux、Git 与容器部署基本功](/cs-basics/os-network#linux-git) · [Docker 与 Nginx 部署](/cs-basics/os-network#docker-nginx)（含 Nginx 反向代理与负载均衡配置）
- 进阶 Linux 性能排查：[操作系统深入与 Linux 性能调优（性能排障篇）](/cs-basics/os-linux-deep#perf-troubleshooting)
