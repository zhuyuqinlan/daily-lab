# CI/CD 基础

> **优先级：P2** | 简历加分项，了解基本概念和操作即可

## 学习目标
- 理解 CI/CD（持续集成/持续部署）的概念和价值
- 用 GitHub Actions 或 Jenkins 搭建自动构建部署流水线
- 实现代码推送后自动编译、测试、打包、部署

## 学习内容
- CI/CD 概念：持续集成、持续交付、持续部署的区别
- GitHub Actions：workflow 语法、Job/Step/Action、触发条件
- 典型流程：push → 编译 → 单元测试 → 打包 Docker 镜像 → 推送镜像 → SSH 部署
- Jenkins 基础（可选）：Pipeline 语法、插件、构建任务
- 实践：为自己的后端项目搭建一条 CI/CD 流水线

## 验收标准
- [ ] 为后端项目配置 GitHub Actions（或 Jenkins），push 后自动编译打包
- [ ] 流水线包含至少一个自动化测试步骤
- [ ] 实现自动构建 Docker 镜像并推送到镜像仓库
- [ ] 能在面试中说清 CI/CD 的基本概念和自己项目中的实践
