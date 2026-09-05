# 相机

## 难度: ★★☆☆☆ | 预计时间: 2-3小时

## 背景

相机决定"看到什么"：PerspectiveCamera（近大远小/人眼）与 OrthographicCamera（无透视/工程图）两类；fov/aspect/near/far 四参数与裁剪面。本任务掌握相机参数与多相机切换。

## 目标
完成本任务后，你将能够：
- 熟练配置透视相机参数（fov/near/far/aspect）并观察效果
- 区分两类相机与适用场景
- 处理 resize（aspect 更新）与多相机切换
- 实现相机动画（视角过渡）

## 功能需求
1. **参数实验（labs/camera-lab.ts）**
   - fov 变化（广角畸变/长焦压缩）；near/far 与裁剪（物体消失在裁剪面——复现）；z-fighting 与 near 过近的关系
2. **正交相机对照**
   - 同场景两类相机渲染对照（工程图感 vs 透视感）；正交的 zoom 与适用场景（UI/2D 混合）
3. **resize 处理**
   - aspect 更新+renderer 尺寸——窗口变化的正确响应（变形 bug 复现与修复）
4. **多相机与动画**
   - 俯视/环绕双相机切换；相机位置动画（复用 18-06 插值——缓动过渡到目标视角）
5. **实验记录（camera-lab.md）**

## 输入
- 02 场景

## 输出
- 相机实验、切换与动画

## 约束
1. resize 处理必须完整（变形 bug 复现修复）
2. near/far 设置有依据（过近 z-fighting/过远精度丢失的说明）
3. 相机动画 elapsed 驱动

## 性能要求
- 无特殊性能要求

## 异常情况
- resize 未更新 aspect 的拉伸变形复现
- near=0 的 z-fighting 灾难实验
- 正交相机的 fov 叫 zoom 的 API 差异

## 验收标准
1. fov/near/far 实验证据齐全
2. 双相机对照清晰
3. resize 修复演示
4. 相机切换与动画可用
5. 实验记录完整

## 测试要求
1. 参数效果截图集
2. 变形修复对照
3. 相机切换演示

## 交付要求
1. labs/camera-lab.ts
2. `camera-lab.md`
3. 演示页

## 提示
- 透视相机的四参数口诀："fov 管视野宽窄、aspect 管屏幕比例、near/far 管裁剪深度"——near 过近是 z-fighting 的头号原因
- resize 的两件事必须一起做：renderer.setSize + camera.aspect 更新——只改一个就是"拉变形"
- 正交相机的用途常被低估：工程视图、2D/UI 叠加、等距游戏——"没有近大远小"正是它的价值
- 相机动画的正确姿势：相机位置/朝向插值（缓动）——"飞到某个展品"的导览体验全靠它
