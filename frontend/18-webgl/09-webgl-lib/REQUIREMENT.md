# WebGL 库

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

手写 WebGL 理解了原理，生产则用库扛工程复杂度：three.js（全功能 3D 引擎）、regl（函数式声明式 WebGL）、twgl（工具垫片）。本任务用 three.js 重写前序场景，对比手写与库的取舍。

## 目标
完成本任务后，你将能够：
- 用 three.js 复刻手写场景（立方体/光照/纹理/交互）
- 理解 three.js 的抽象映射（Scene/Mesh/Camera↔手写概念）
- 评估手写 vs 库的取舍（学习/控制/效率）
- 掌握 three.js 的调试与性能入口

## 功能需求
1. **场景复刻（three-lab/）**
   - 立方体+Phong 光照+纹理+轨道交互（OrbitControls）——与手写版同效果对照
   - 概念映射表：手写的每个概念在 three 里的对应（ShaderMaterial/VBO↔BufferGeometry）
2. **自定义着色器接入**
   - three 的 ShaderMaterial：把 02 的片元着色器搬进 three（uniform 更新方式差异）
3. **性能入口（three-lab.md）**
   - three 的统计（renderer.info：draw call/三角形）；InstancedMesh（对照 08-08）；renderTarget 概念（拾取的 three 式——复用颜色编码）
4. **架构对比（three-vs-vanilla.md）**
   - 代码量/抽象层级/可控性/学习成本四维对比；"什么时候手写/什么时候用库"的结论
5. **调试工具**
   - Spector.js 或 three 的 inspector 思想一例；常见坑（颜色空间/灯光单位——版本差异记录）

## 输入
- 01~08 手写成果（作为对照）

## 输出
- three.js 复刻场景、对比文档

## 约束
1. 复刻场景与手写版功能对齐（对照清单逐项）
2. 自定义着色器必须迁移一例（验证抽象穿透）
3. three 版本固定（r160+）并记录颜色空间等版本敏感项

## 性能要求
- three 版场景帧率与手写版同量级（对照数据）
- InstancedMesh 千实例 60fps（对照 08）

## 异常情况
- 颜色空间（sRGB/Linear）导致的颜色差异记录（r152+ 的变更）
- OrbitControls 的导入路径版本差异
- info 渲染统计的手动渲染模式下不准确问题

## 验收标准
1. 复刻场景功能对齐（对照清单）
2. 自定义着色器迁移成功
3. 性能入口与统计使用正确
4. 四维对比文档有结论
5. 调试工具与版本坑记录

## 测试要求
1. 对照清单核对
2. 着色器迁移验证截图
3. instanced 数据

## 交付要求
1. three-lab/ 场景
2. `three-vs-vanilla.md`、`three-lab.md`
3. 版本与坑记录

## 提示
- three.js 的抽象映射是理解钥匙：Scene≈世界、Mesh≈几何+材质、Camera≈视图投影——手写过的每个概念都能对号入座
- 用 three 复刻手写场景的真正目的："知道库替你做了什么"——matrixAutoUpdate、光源管理、几何合并全是隐形工程师
- 颜色空间是 three.js 新版的著名坑（r152+ 默认 sRGB 输出）：颜色"不对了"先查色彩管理
- 手写与库不是对立：手写懂原理、库扛工程——两者的知识是叠加不是替代
