# 材质

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

材质决定"表面长什么样"：MeshBasic（无光照）、Lambert/Phong（简单光照）、Standard（PBR 物理渲染——金属度/粗糙度）。PBR 是现代 3D 的材质标准，本任务建立材质选型与 PBR 参数直觉。

## 目标
完成本任务后，你将能够：
- 区分四类材质并按需选型
- 熟练调节 MeshStandardMaterial 的 PBR 参数（metalness/roughness）
- 使用纹理贴图（map/normalMap/roughnessMap）
- 理解环境贴图对 PBR 的必要性

## 功能需求
1. **材质选型实验（labs/material-lab.ts）**
   - 四材质同球对照：Basic/Lambert/Phong/Standard 的视觉差异（光照响应）截图
2. **PBR 参数直觉（metal-roughness）**
   - metalness/roughness 的二维网格（4×4 球阵）：金属到非金属、粗糙到光滑——参数-外观映射表
   - 环境贴图的重要性实验：无环境（死黑金属）vs 有环境（RoomEnvironment）——PBR 金属必须有环境
3. **贴图升级**
   - map（颜色）/normalMap（凹凸细节）/roughnessMap（粗糙分布）三贴图在立方体上的效果
4. **选型记录（material-notes.md）**
   - 性能梯度（Basic 最便宜→Standard 最贵）与视觉需求对照；颜色空间注意（map 的 sRGB 声明——复用 18-09 版本坑）

## 输入
- 02/03 成果；贴图素材（本地生成）

## 输出
- 材质实验、参数直觉、笔记

## 约束
1. PBR 参数实验用网格法（系统性而非乱调）
2. 环境贴图对照实验必做（无环境 PBR 金属是黑的——证据）
3. 贴图的颜色空间声明正确（map 用 sRGB）

## 性能要求
- 无特殊性能要求

## 异常情况
- 无环境贴图的金属球全黑现象（物理正确但反直觉）
- roughnessMap 与 roughness 标量相乘的叠加语义
- normalMap 无切线属性时的切线计算问题

## 验收标准
1. 四材质对照截图与选型结论
2. PBR 参数网格实验完整
3. 环境贴图对照证据
4. 三贴图效果落地
5. 选型笔记含性能梯度

## 测试要求
1. 四材质对照截图
2. 参数网格截图
3. 环境对照证据

## 交付要求
1. labs/material-lab.ts
2. `material-lab.md`、`material-notes.md`
3. 贴图素材说明

## 提示
- PBR 的两个魔法数字："metalness（0 塑料 1 金属）与 roughness（0 镜面 1 磨砂）"——4×4 网格摆一遍，直觉就建立
- PBR 金属没有环境贴图就是死黑：金属的颜色来自"反射环境"——没有环境可反射，物理正确地呈现黑色
- 材质性能梯度：Basic（白送）→Lambert→Phong→Standard（最贵）——移动端大量物体时选型就是帧率
- 贴图的三件套：map 管颜色、normalMap 管凹凸细节、roughnessMap 管粗糙分布——三者叠加才有"真实感"
