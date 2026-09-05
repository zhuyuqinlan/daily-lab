# 交互

## 难度: ★★★☆☆ | 预计时间: 3-4小时

## 背景

three 的交互三件套：Raycaster（射线拾取——与 18-07 颜色拾取对照）、OrbitControls（轨道相机）、指针事件统一。本任务构建展馆的完整交互：选中/悬停/相机/触控。

## 目标
完成本任务后，你将能够：
- 用 Raycaster 实现拾取（鼠标/触控/跨 DPR）
- 用 OrbitControls 快速获得专业相机控制
- 实现悬停反馈与选中联动（复用 DOM 信息面板）
- 治理交互性能（拾取节流/层级过滤）

## 功能需求
1. **Raycaster 拾取（labs/raycast-lab.ts）**
   - pointer 事件→NDC 坐标→raycaster.setFromCamera→intersectObjects（递归+层级过滤——只拾展品层）
   - DPR/rect 换算复用 18-07 纪律；与颜色拾取的方案对照表（更新 18-07）
2. **OrbitControls 集成**
   - 参数配置（阻尼/限制/目标点）；与自写轨道相机（18-07）的对照——阻尼的体验差异
3. **交互组合（interaction-design.md）**
   - hover 高亮（材质 emissive/缩放）+点击选中→DOM 面板（复用 18-07）+选中态样式
   - 拾取节流（pointermove 高频的节流——复用 01-08）；触控支持（复用 18-07）
4. **实验记录（interaction-lab.md）**

## 输入
- 05/06 加载的模型与 DOM 面板经验

## 输出
- 交互体系、对照记录

## 约束
1. 拾取层级过滤（只测展品组——性能与正确性）
2. pointermove 拾取节流（高频防护——证据）
3. DPR 换算与触控支持（复用纪律）

## 性能要求
- 拾取响应 ≤1 帧；pointermove 节流后 CPU 占用可控

## 异常情况
- 递归拾取的深层误命中（拾到装饰子网格）与层级过滤
- OrbitControls 与自定义拾取的事件冲突（拖拽旋转 vs 点击选中——移动阈值区分）
- 阴影/透明物体被误拾的讨论（raycast 过滤）

## 验收标准
1. Raycaster 拾取正确（DPR 换算准）
2. OrbitControls 集成且与手写对照结论清晰
3. hover/选中/DOM 联动全链路
4. 拾取节流与层级过滤落地
5. 交互设计文档完整

## 测试要求
1. 拾取命中验证（多物体/DPR）
2. 节流数据
3. 交互链路演示

## 交付要求
1. raycast-lab.ts + OrbitControls 集成
2. `interaction-lab.md`、`interaction-design.md`
3. 对照更新（18-07）

## 提示
- Raycaster 是"从相机射出一根看不见的针"：NDC 坐标→射线→与谁相交——数学上就是射线-三角相交，three 全帮你算
- 拾取的性能纪律：只对"展品层"raycast（layers/分组过滤）+pointermove 节流——全场景递归拾取每帧一次就是性能税
- OrbitControls 的阻尼（damping）是"手感"的来源：惯性滑动让相机像有质量——自写版（18-07）加惯性即可对齐
- 拖拽旋转与点击选出的冲突解法：按下与抬起的位置距离阈值——移动了算拖拽、没动算点击
