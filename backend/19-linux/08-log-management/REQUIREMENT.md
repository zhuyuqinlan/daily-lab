# 日志管理

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

日志是排障的黑匣子：rsyslog/journald 管系统日志，logrotate 管轮转，grep/awk/jq 管检索。磁盘被日志写爆、日志丢上下文、结构化程度低是三大常见痛点。

本任务完成系统日志体系配置与一份日志分析工具集。

## 目标

完成本任务后，你将能够：
- 说明 journald 与 rsyslog 的分工与查询方式
- 配置 logrotate 完成按大小/时间轮转与压缩
- 用 grep/awk/sed 完成日志统计与提取
- 处理 JSON 日志的检索（jq）

## 功能需求

1. **系统日志观察（syslog-lab.md）**
   - journalctl 常用姿势：-u 服务、-f 跟随、-S/-U 时间段、--disk-usage
   - rsyslog 的 /var/log/messages、secure 分发规则解读（facility.priority）
   - 用 logger 命令写自定义日志并在两端观察
2. **logrotate 实验（logrotate-lab.md）**
   - 为模拟应用日志配置轮转：按 10MB 或按天，保留 7 份，压缩
   - 手动强制轮转验证：rotate/copytruncate 两种模式差异（应用持续写句柄的场景）
3. **文本分析工具集（log-tools/）**
   - 01-top-ips.sh：从 access.log 统计 Top10 IP（awk+sort+uniq）
   - 02-error-rate.sh：按小时统计 5xx 比例
   - 03-extract.sh：sed/awk 提取指定时间段与字段输出 CSV
4. **JSON 日志（json-lab.md）**
   - jq 完成字段过滤、聚合计数、嵌套取值三个查询
   - 与 grep 方案的健壮性对比（字段缺失/顺序变化）
5. **磁盘防护**
   - journald 限额（SystemMaxUse）配置与验证

## 输入

- 日志生成器（nginx 风格 access.log 100 万行 + JSON 应用日志 10 万行）
- rsyslog/journald 环境（容器或虚拟机）

## 输出

- 配置文件、三个分析脚本、各实验记录

## 约束

1. 分析脚本必须可在 1 秒内处理 100 万行（或记录实际耗时）
2. logrotate 实验后清理配置避免影响宿主（容器内做）
3. 脚本遵循 05 的规范（set -euo pipefail、shellcheck 通过）

## 性能要求

- Top10 IP 脚本处理 100 万行 ≤5 秒

## 异常情况

- copytruncate 的丢日志窗口问题说明与替代（信号重开文件）
- journald 重启后日志持久化（Storage=persistent）验证

## 验收标准

1. journalctl/rsyslog 查询姿势齐全且输出真实
2. 两种轮转模式行为差异验证清晰
3. 三个分析脚本结果正确（与手工抽样核对）
4. jq 三查询通过且健壮性对比成立
5. 磁盘限额配置生效

## 测试要求

1. 轮转后应用继续写旧句柄的现象（无 copytruncate 时）复现
2. 脚本对畸形行（空行、乱码）的容错
3. 日志文件权限与轮转后的属主保持（su/suppress 参数）

## 交付要求

1. logrotate 配置与 `logrotate-lab.md`
2. `log-tools/` 三脚本
3. `syslog-lab.md`、`json-lab.md`、日志生成器

## 提示

- journald 二进制索引查询快，rsyslog 落文件好对接 ELK——两者常并存
- copytruncate 简单但有丢行窗口；能改应用就用 USR1 信号重开日志
- awk 的模式-动作对是日志统计的瑞士军刀：'/ERROR/{c++} END{print c}'
- jq 处理 JSON 比正则可靠得多，字段顺序无关
