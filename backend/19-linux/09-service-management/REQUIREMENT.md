# 服务管理

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

生产服务需要"开机自启、崩溃自拉、日志归集、依赖管理"——systemd 是现代 Linux 的事实标准。unit 文件（service/timer/socket）、Restart 策略、依赖与启动顺序、journalctl 查询是部署自研服务的基本功。

本任务把自研 Java 服务与定时任务全面 systemd 化。

## 目标

完成本任务后，你将能够：
- 编写规范的 .service unit（安全加固项齐全）
- 掌握 daemon-reload/enable/start/stop/status 生命周期
- 用 systemd timer 替代 cron
- 排查服务启动失败与日志定位

## 功能需求

1. **服务 unit 化（myapp.service）**
   - 自研 Java 服务（或 python http 服务）打包为 systemd 服务
   - unit 完整性：Type（simple/forking/notify 选择并说明）、Restart=on-failure、RestartSec、User=专用账号、WorkingDirectory、Environment
   - 安全加固：NoNewPrivileges、ProtectSystem=strict、PrivateTmp（记录生效验证）
2. **生命周期实验（systemd-lab.md）**
   - start/stop/restart/status/enable --now 全流程
   - kill -9 主进程后自动拉起（Restart 生效时间线）
   - systemctl mask/unmask 的防护语义
3. **依赖与顺序**
   - After=/Requires=/Wants= 的差异实验（被依赖服务 stop 时本服务行为）
   - 多实例服务（@.service 模板）部署两个端口实例
4. **定时任务（myjob.timer）**
   - systemd timer 实现每日凌晨任务，OnCalendar 语法；对比 cron 的差异笔记（日志/依赖/随机延迟 RandomizedDelaySec）
5. **故障排查**
   - 构造三类失败：启动即崩（exit code 观察）、依赖失败、权限不足（ProtectSystem 拦截写）
   - journalctl -u/-p err 定位与 systemctl cat/edit 的使用

## 输入

- 自研服务（任意可运行程序 + 状态文件写入）
- 虚拟机或 systemd 完整容器

## 输出

- unit/timer 文件、实验记录、排查案例

## 约束

1. 使用系统 systemd（虚拟机推荐）；容器需确认 systemd 可用
2. 服务以非 root 专用用户运行
3. 实验后 uninstall/mask 清理清单完整

## 性能要求

- 无特殊性能要求，重点在于配置规范

## 异常情况

- Type=forking 与无 pidfile 程序的配合失败案例记录
- Restart 与 OOM（oom-killer）的交互观察

## 验收标准

1. unit 文件通过 systemd-analyze verify 无错误
2. 崩溃自拉与开机自启（enable）验证成功
3. 依赖三选项行为差异实验完整
4. timer 触发证据（journal 时间戳）齐全
5. 三类失败均可定位到具体原因

## 测试要求

1. systemd-analyze blame/security 的加固评分前后对比
2. 服务状态文件在 ProtectSystem=strict 下的失败与 ReadWritePaths 修复
3. timer 与系统睡眠/关机错过触发的补偿（Persistent=true）验证

## 交付要求

1. `myapp.service`、`myapp@.service`、`myjob.service/timer`
2. `systemd-lab.md`
3. 清理清单与脚本

## 提示

- Restart=always 与 Restart=on-failure 的选择：常驻服务前者更省心，但要配合 StartLimitIntervalSec 防风暴
- ProtectSystem=strict 把 / 全只读，业务写路径用 ReadWritePaths 白名单
- Type=notify 需要 sd_notify 支持，Java 需要额外库——一般 simple 足够
- journalctl -u myapp -S "10 min ago" 是排障第一命令
