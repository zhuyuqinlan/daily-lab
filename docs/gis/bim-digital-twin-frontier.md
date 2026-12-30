---
title: BIM/CAD 数字孪生与 3D Tiles 2.0 前沿工程
updated: '2026-12-30'
description: Revit/IFC/CAD 转 3D Tiles 与 EXT_structural_metadata、CesiumJS 1.148 featureLayers 实践、构件拾取过滤、模型版本对比与精确捕捉、单体化四种方案对比、可视域天际线日照阴影空间分析引擎、3D Tiles 2.0 与非地球椭球/RTC_CENTER 精度问题。
---

# BIM/CAD 数字孪生与 3D Tiles 2.0 前沿工程

前置阅读：[3D Tiles 1.0/1.1 与 LOD](/gis/cesium-advanced#lod-sse)、[模型与地理坐标转换](/gis/cesium-advanced#model-transform)、[3D Tiles、glTF 与 B3DM](/gis/cesium-core#3dtiles-gltf)、[坐标变换、相机控制与拾取](/gis/cesium-core#coord-camera-pick)。

## BIM / CAD 生产级工作流转 3D Tiles {#bim-cad-pipeline}

2026 年 11 月 Cesium 推出面向生产的 **BIM/CAD 工作流**，核心不再是「把 BIM 导成 OBJ 再转成不带属性的白模」，而是端到端保留**构件层级结构、业务属性与工程精度**。

### Revit / IFC / Navisworks / AutoCAD 转换链路

| 数据源 | 核心语义内容 | 推荐转换路径 | 容易丢失的信息 |
| --- | --- | --- | --- |
| **IFC**（Industry Foundation Classes，ISO 16739 开放 BIM 标准） | 实体树 `IfcProject -> IfcSite -> IfcBuilding -> IfcStorey -> IfcWall/IfcColumn/IfcBeam`、材质、工程量属性集 `Pset_*`、类型引用 | **IfcOpenShell**（Python/C++ 开源库）解析 → glTF 2.0（带 `EXT_structural_metadata` 或 `_EXT_` 属性）→ Cesium ion / 自研 3D Tiles 1.1 打包工具 | 不恰当网格合并导致整层墙被合并成一个 Mesh 实例，无法单构件选中 |
| **Autodesk Revit**（`.rvt`） | 族实例（FamilyInstance）、标高（Level）、工作集（Workset）、分类编码、房间空间 | Cesium ion 原生支持上传 `.rvt` 或经 Autodesk Design Automation / Revit 插件导出 glTF/IFC；2026-11 后生产工作流对结构层级与元数据保留更完整 | 直接导 DWG 或 FBX 容易只剩块引用且无业务参数 |
| **Navisworks**（`.nwd` / `.nwf`） | 多专业模型聚合场景树、碰撞审查分组、设备树路径 | 保留 Scene Graph 节点层级导出 glTF/FBX → 转换 3D Tiles 时把节点名称与自定义属性写入元数据表 | 层级扁平化后丢失「给排水专业 / 地下一层」归属路径 |
| **AutoCAD / Civil 3D**（`.dwg`） | 图层（Layer）、块参照（Block）、多段线、DGN 线型 | CAD 图层 → glTF 材质/分组命名 → 3D Tiles；或 CAD 图元 → PostGIS → 参数化建模 | 线宽（Lineweight）与三维挤出厚度需按真实工程尺寸补建，不能只剩零宽度线段 |

### 单体化几何合并的黄金法则

BIM 模型原始 IFC 常包含 **几十万到上百万个构件节点**（一个螺丝钉、一段管道弯头都是独立 `IfcElement`）。若一构件一 draw call，Web 端帧率必掉到 1 FPS；但若全模型合并成一个大 Mesh，又无法点击单根梁。

**标准折中：按「空间瓦片（如 50m×50m 或按楼层分区）× 材质类型」合并顶点缓冲，构件归属信息写入 `EXT_structural_metadata` 属性表**。
- 相同材质（如「C30 混凝土」「玻璃幕墙」）的三角面在一个瓦片内合并成少量 Primitive，Draw Call 从 20 万降到几百。
- 合并后的每个顶点都携带一个 **`_BATCHID`（glTF 1.0/2.0 批次 ID）或 Feature ID（`EXT_mesh_features`）属性**，指向元数据属性表中的行索引，渲染仍只用一个 draw call，拾取时通过 `featureId` 精确定位到构件行。

## EXT_structural_metadata 元数据机制详解 {#ext-structural-metadata}

在 3D Tiles 1.0 时代，属性存在 b3dm 的 `batchTable` JSON 里，几十万构件的属性表就是几 MB 的 JSON 字符串，反序列化慢且内存膨胀。3D Tiles 1.1 用 glTF 官方扩展 **`EXT_structural_metadata`**（配合 **`EXT_mesh_features`** 在顶点/图元上挂 Feature ID）将元数据重构为**列式 Property Table（属性表）**。

```text
属性组织结构（类比关系型数据库表）：
tileset.json.extensions.EXT_structural_metadata
 └── schema: { classes: { Wall: { properties: { Mark: {type:'STRING'}, FireRating: ... } } } }
 └── propertyTables[0]:
      ├── name: "建筑构件表"
      ├── count: 150000                     <- 15 万行构件属性，但只有元数据描述在 JSON
      ├── properties:
      │    ├── Mark:       { values: bufferView_12, offsets: bufferView_13 } <- 字符串偏移表存二进制
      │    ├── FireRating: { values: bufferView_14 }                        <- 纯 int 枚举数组
      │    └── Area:       { values: bufferView_15 }                        <- float32 连续内存数组
      └── 引用 class: "Wall"
```
关键设计优势：
1. **二进制列存储**：数值型字段直接是 `Float32Array`/`Int32Array` 视图，不需要逐行 `JSON.parse`，内存占用降低 50%～80%，可按属性列快速扫描过滤。
2. **实例共享**：一千根相同的窗户只需要一条 `class` 属性记录，一万个 glTF 实例通过各自的 Feature ID 指向同一行（Instance Features）。

### 构件拾取与读取元数据代码（CesiumJS）

CesiumJS 1.107+ 已将旧的 `Cesium3DTileFeature` 与新元数据体系统一封装为 **`Cesium3DTileFeature`** 接口（内部对 3D Tiles 1.1 映射到 feature table/property table）：

```javascript
import * as Cesium from 'cesium'

// 开启拾取并读取构件全部属性
function setupComponentPicking(viewer) {
  const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  let lastPicked = null

  handler.setInputAction((movement) => {
    // 清除上一次高亮颜色（保存原始颜色或用默认白色重置）
    if (Cesium.defined(lastPicked) && lastPicked instanceof Cesium.Cesium3DTileFeature) {
      lastPicked.color = Cesium.Color.WHITE
    }

    // pick 返回 Cesium3DTileFeature（3D Tiles 元数据要素）或 Model 的 Primitive 部件
    const picked = viewer.scene.pick(movement.position)
    if (!Cesium.defined(picked) || !(picked instanceof Cesium.Cesium3DTileFeature)) {
      lastPicked = null
      return
    }

    // getPropertyIds() 返回该构件属性表中的所有字段名（getPropertyNames 已在旧版废弃移除）
    const ids = picked.getPropertyIds()
    const props = {}
    for (const key of ids) {
      props[key] = picked.getProperty(key)
    }
    console.log('构件 ID / 属性：', props)

    // 构件级高亮（修改 color 通过着色器 uniform/样式生效，不重新编译瓦片）
    picked.color = Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.95)
    lastPicked = picked

    // 业务联动：拿构件上的 revit_guid 或 globalId 去后端查设备台账
    const businessId = props.GlobalId || props.Mark || props.elementId
    if (businessId) fetchAssetDetailFromJavaBackend(businessId)
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
}
```

**踩坑提醒**：
- 若对 BIM 模型做「全量楼体透明 + 被点击构件恢复不透明」，用 `Cesium3DTileStyle` 的 `color` 条件设置 `rgba(1,1,1,0.2)` 会把高亮状态冲掉。正确做法二选一：① 样式 `color` 里用 `'${elementId} === 123'` 条件分支写死选中 ID；② 用 **CustomShader** 传入 uniform 选中 ID 数组，在片元中比较 Feature ID 控制颜色/透明度，彻底避免全局 style 重算。
- 注意官方提示 **`customShader` 与 `style` 同时挂在同一个 tileset 上可能产生渲染冲突（行为未定义）**。若已用 CustomShader 做高亮或透明控制，不要再叠加 `tileset.style`；同理，瓦片被 LRU 缓存卸载（`tileUnload`）后重新加载（`tileVisible`），单独修改的 `feature.color` 会随瓦片内容重建而丢失，需在事件中重新应用。

## CesiumJS 1.148 新特性 featureLayers 实践 {#feature-layers-1148}

CesiumJS 1.148 新增了实验性的 **`featureLayers`（要素图层）** 体系，用于**按命名要素集（named feature collections）控制显隐**。`FeatureLayer` 是一个由源数据定义的命名要素集合（成员只有 `name` 和 `show`），图层归属 `FeatureLayerCollection` 管理。

三个核心入口（API 签名已对照 1.148/1.148.1 官方文档核实）：

| 入口 | 图层来源与映射规则 | 特性细节 |
| --- | --- | --- |
| `Cesium3DTileset.featureLayers` | 基于 **3D Tiles 1.1 `groups`（瓦片分组）**；图层名取 group 的 `NAME` 语义属性、`name` 属性或 `undefined` | 隐藏图层后，属于该图层的瓦片**不再请求和渲染**（`Tiles with multiple contents` 暂不受影响） |
| `MVTDataProvider.featureLayers` | 矢量切片源中**每个 MVT 源图层对应一个 FeatureLayer**（如 `roads`、`water`） | 图层在第一个包含它的瓦片加载后才出现；因 MVT 瓦片打包所有图层，隐藏某图层时瓦片仍会请求，只是该图层要素不渲染 |
| `GeoJsonFeatureLayerProvider` | 一个 GeoJSON 文档对应**一个** FeatureLayer（不是按属性拆成多个！） | 必须用静态工厂方法 `fromGeoJson` 或 `fromUrl` 创建（不能直接 `new`） |

查找图层统一用 `provider.featureLayers.get(index)`（按索引）或 **`provider.featureLayers.getByName(name)`（按名称返回匹配图层数组）**，控制 `layer.show = true/false` 开关显隐。图层本身不直接负责样式绘制，若要给 `featureLayer` 自定义符号化样式，配合 `VectorStyle.compile(featureLayer)` 编译出 `VectorPrimitiveGroup` 并 `viewer.scene.primitives.add(...)`。

### 使用代码示例（按官方文档签名编写）

```javascript
import * as Cesium from 'cesium'

// 1. 基于 3D Tiles 1.1 groups 的 featureLayers：按 BIM 专业开关显隐（暖通、给排水、电气）
async function controlByFeatureLayers(viewer, tilesetUrl) {
  const tileset = await Cesium.Cesium3DTileset.fromUrl(tilesetUrl)
  viewer.scene.primitives.add(tileset)

  const layers = tileset.featureLayers // FeatureLayerCollection（只读集合）
  // 按名称查找（返回数组，可能有同名 group）
  const hvacLayers = layers.getByName('HVAC')
  for (const layer of hvacLayers) {
    layer.show = false // 关闭暖通专业图层，对应瓦片不请求不渲染
  }

  // 遍历全部命名图层打印名称
  for (let i = 0; i < layers.length; i++) {
    console.log('图层:', layers.get(i).name)
  }
  return tileset
}

// 2. GeoJSON 图层控制：一个 GeoJSON 对应一个 FeatureLayer
async function setupGeoJsonFeatureLayer(viewer) {
  const provider = await Cesium.GeoJsonFeatureLayerProvider.fromUrl(
    '/data/roads.geojson',
    { name: 'Roads' }
  )
  // provider.featureLayers 始终只包含一个图层，取第 0 个
  provider.featureLayers.get(0).show = false
  return provider
}

// 3. MVT 矢量切片数据源：按源图层名（如 roads / water）分别开关
async function setupMvtFeatureLayers(viewer) {
  const mvtProvider = await Cesium.MVTDataProvider.fromUrl(
    'https://your-server.com/tiles/{z}/{x}/{y}.pbf'
  )
  // mvtProvider 内部生成 3D Tiles 加入场景（或通过 mvtProvider.tileset 添加）
  if (mvtProvider.tileset) viewer.scene.primitives.add(mvtProvider.tileset)

  // 图层随瓦片加载异步出现，可稍后或在加载事件后按名称获取
  const waterLayers = mvtProvider.featureLayers.getByName('water')
  for (const l of waterLayers) l.show = false
}
```
> 注：`featureLayers` 在 CesiumJS 1.148 中标记为 **实验性（Experimental）API**，后续小版本可能调整命名或签名。生产代码务必封装一层自己的 `LayerManager` 适配类，升级版本时只改适配层。

## 模型版本对比（Diff）与精确捕捉（Snapping） {#version-diff-snapping}

### BIM 版本对比 Diff：变了哪几根梁？

数字孪生工地常见需求：V1 与 V2 两版 BIM 模型对比，标红「新增构件」、标黄「修改构件」、标蓝幽灵轮廓「已删除构件」。**千万不要在前端对百万顶点几何逐个做顶点级 diff**，标准工程做法是后端离线预计算：

1. **构件唯一键匹配**：以 Revit `ElementId` + `UniqueId`（或 IFC `GlobalId`）为主键（注意复制粘贴构件会导致 `ElementId` 变化，跨专业重新建模需辅以「空间包围盒 IoU + 构件类型 + 尺寸签名哈希」做二次模糊匹配）。
2. **变更判定**：
   - **新增（Added）**：V2 的 GlobalId 集合 - V1 集合。
   - **删除（Removed）**：V1 - V2，前端单独加载一个「已删除构件幽灵图层」（淡蓝色半透明 Mesh）放在原位置显示。
   - **几何/属性变更（Modified）**：对比构件包围盒尺寸签名、三角面顶点数与哈希摘要、以及元数据属性哈希（如混凝土标号从 C30 改为 C35 几何没变但属性哈希变了）。
3. **结果落盘**：后端生成一份 `{ addedIds: [...], modifiedIds: [...], removedIds: [...] }` 返回给前端。前端把 `modifiedIds` 写入元数据过滤条件或 CustomShader 高亮数组，把 `removedIds` 指向删除构件专用 tileset。

### 精确捕捉（Snapping）实现原理

在模型上画管线、测距、放置设备时，要求鼠标准确吸附到模型的**端点、边中点、交点或表面法线垂直点**，而不是只吸附到三角网格的某个随机三角形内部。

实现分级：
- **模型表面捕捉**：Cesium 用 `scene.pickPosition(position)`（从深度缓冲反算精确三维坐标，比 `globe.pick` 精确得多，支持打在 BIM 墙面上）或 `scene.clampToHeight`（多射线向下投射吸附到模型表面最高点）。
- **顶点/端点/中点捕捉（需要几何数据）**：
  - 拾取命中后拿到射线方向与 `Ray` 以及瓦片 Primitive 的几何数据（或在后端预生成构件的**特征点/特征边空间索引表**：用 PostGIS `geometry(PointZ)` 存所有顶点、边中点、面中心点，并建 GiST 3D 索引）。
  - 鼠标移动时把屏幕像素坐标周围 `±8px` 生成一个屏幕包围盒，查询该屏幕范围内距离光标最近的「特征点投影屏幕坐标」，若距离 `< 8px` 则显示吸附标记（小方块代表端点、小三角代表中点）并把绘制点强制设为该特征点的精确三维坐标。
  - 避免每帧解析百万顶点：特征点表用 **空间哈希网格（Spatial Hash Grid）** 缓存在 Web Worker 中，只计算当前视野内可见构件的特征点。

## 模型单体化四种方案横向对比 {#monomerization-methods}

倾斜摄影模型是「一整块连在一起的皮」（一栋楼和地面、树、相邻楼连成一片三角网），业务却要求「点击一栋楼高亮它并查它的产权信息」。单体化有四种截然不同的技术路线：

| 方案 | 核心原理 | 效果精度 | 性能与显存开销 | 适用场景 |
| --- | --- | --- | --- | --- |
| **1. 矢量裁剪（Clipping / 反选高亮）** | 用建筑基底多边形生成多边形裁剪体（`ClippingPlaneCollection` 对裁剪平面有局限，复杂多边形需 CustomShader 距离场判断）把目标楼抠出或把非选中区域压暗 | 外观真实，楼体表面纹理不变 | 无额外几何数据，Shader 计算多边形包含关系开销随边数增加 | 需要快速框选区域、压暗背景突出重点片区 |
| **2. 语义单体化（建模时切分单体瓦片）** | 在 3D Tiles 构建阶段就按建筑单体切分网格/分组（b3dm 按建筑分包或 glTF node 独立 + Feature ID） | **最高**：每栋楼是独立瓦片或独立 Feature，可单独 `show=false`（拆除/剖切）、独立变色、独立飞行定位 | 瓦片数量增多，加载请求变碎；若整栋楼太大未做 LOD 拆分首屏重 | 城市 CIM 平台核心标准做法，楼体独立交互、拆迁模拟 |
| **3. ID 属性筛选（`Cesium3DTileFeature.color` / Style）** | 模型转换时把每个建筑对应的三角面分配相同 `BatchId` / Feature ID，前端按 ID 改颜色或显隐 | 高（要求转换时建筑几何被正确分离赋予同一 Feature ID；若转换器整片合并则失效） | 无额外网络请求，样式切换极快 | 已有标准带 BatchTable 的倾斜摄影或 BIM 瓦片，做按栋高亮与业务着色 |
| **4. 独立三维矢量模型叠加（单体化套壳）** | 在倾斜摄影「皮」上方，根据建筑轮廓拉伸生成白色半透明棱柱体（Extruded Polygon），把倾斜摄影压暗作为背景，棱柱体代表每栋业务楼宇 | 视觉干净、数据驱动（高度来自楼层数），**但失去了真实立面照片纹理** | 棱柱体用 Primitive/Entity 合并极快，可十万栋楼 | 城市规划指标分析（容积率、限高对比）、宏观业务热力与楼块管理 |

**避坑经验**：很多项目失败在「拿倾斜摄影 `tileset.root` 直接去切，发现点击整片区域一起变色」——因为 `refine: REPLACE` 的倾斜摄影瓦片是按空间四叉树机械切块的，**一个瓦片里装了半栋楼加半条马路**，给瓦片改色会污染马路。必须在转换切片工具中开启「按建筑矢量底面（Footprint）拆分网格」或者使用独立矢量模型叠加方案 4。

## Cesium 空间分析引擎：可视域、天际线、通视与日照阴影 {#spatial-analysis-engine}

Cesium 自带 `ViewShed3D` 类分析模块属于商业/定制插件范畴，开源 CesiumJS 需要通过内置 API 与着色器自行组合实现。核心思路分为**「纯 GPU 视觉分析（快，视觉直观）」**与**「后端精确几何分析（慢，数值严格）」**两条路线。

### 1. 可视域分析（ViewShed）与通视分析（LineOfSight）

**GPU 深度纹理投影法（浏览器实时毫秒级实现）**：
```text
观察点 P (x,y,z)，视距 R，视场角 FOV
   │ ① 在观察点位置放一个不可见相机 camera，朝目标方向对准，视角设为观察视锥角
   ▼
用与 P 相同参数的透视投影矩阵 P_view × V_view 渲染场景深度到 Framebuffer
（只开启深度写入，不写颜色，分辨率如 512×512）
   │ ② 全屏后处理 Shader（PostProcessStage）遍历主相机屏幕每个像素
   │    - 取主场景当前像素深度 -> 还原世界坐标 worldPos
   │    - 把 worldPos 变换到「观察点相机」的裁剪空间（投影坐标 uv_obs, depth_obs）
   │    - 若 uv_obs 超出 [0,1] 或距离 > 视距 R -> 不可见，染红色（盲区）
   │    - 若该像素在观察点相机的深度图中 depth_obs > texture(深度图, uv_obs).r + 容差
   │      -> 说明观察点看过来时有更近的物体挡住了它 -> 不可见（红）
   │    - 否则 -> 可见（绿）
   ▼
输出叠加在地球表面的可视/盲区颜色遮罩
```
这种「双相机深度比较」本质上和**阴影贴图（Shadow Mapping）原理完全一致**，10 万面场景也能在 5ms 内完成一次视域计算。
- **通视线（点对点）**：更简单，从观察点向目标点发射一条射线 `Ray`，用 `scene.pickFromRay` 或 `scene.drillPickFromRay` 检查是否命中地形/3D Tiles 障碍物；若命中点距离观察点小于到目标点的距离则不通视，画红实线连到遮挡点，未遮挡段画绿线。

### 2. 天际线分析（Skyline）

从指定观察点 P 环视 360°（方位角 0°～360°，按 0.5° 步长取 720 条射线），计算每个方位角上可见的最高仰角 `maxElevationAngle`：

```javascript
import * as Cesium from 'cesium'

// 判断在给定方位角(弧度)与仰角(弧度)方向上，maxDistance 内是否被 3D Tiles 遮挡
function isOccludedAlongDirection(viewer, origin, localEnuMatrix, azRad, elRad, maxDistance) {
  // ENU 局部坐标：x=东，y=北，z=天顶
  const localDir = new Cesium.Cartesian3(
    Math.sin(azRad) * Math.cos(elRad),
    Math.cos(azRad) * Math.cos(elRad),
    Math.sin(elRad)
  )
  // 将局部 ENU 方向旋转变换到 ECEF 世界方向（用 Matrix4.multiplyByPointAsVector 只旋转不平移）
  const worldDir = Cesium.Matrix4.multiplyByPointAsVector(localEnuMatrix, localDir, new Cesium.Cartesian3())
  Cesium.Cartesian3.normalize(worldDir, worldDir)

  // 起点略微抬高 0.5m 避免贴地自遮挡
  const rayOrigin = Cesium.Cartesian3.add(
    origin,
    Cesium.Cartesian3.multiplyByScalar(worldDir, 0.5, new Cesium.Cartesian3()),
    new Cesium.Cartesian3()
  )
  // 只检测 3D Tiles 与模型（避免 pick 地球本身）；distance 参数限定最大检测距离
  // pickFromRay 返回 { position, object, primitive } 或 undefined；第 4 参指定最大拾取距离
  const hit = viewer.scene.pickFromRay(rayOrigin, worldDir, undefined, maxDistance)
  return Cesium.defined(hit)
}

// 二分搜索某方位角上的最大可见仰角（14 次迭代精度可达 60/2^14 ≈ 0.0037°）
function computeSkyline(viewer, observerPosition, maxDistance = 5000, stepDegrees = 1) {
  const results = []
  const localEnuMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(observerPosition)
  const maxElRad = Cesium.Math.toRadians(60)

  for (let az = 0; az < 360; az += stepDegrees) {
    const azRad = Cesium.Math.toRadians(az)
    let low = 0, high = maxElRad
    // 若最顶角都不遮挡，最大仰角记为 60°（天空开阔）
    if (!isOccludedAlongDirection(viewer, observerPosition, localEnuMatrix, azRad, maxElRad, maxDistance)) {
      results.push({ azimuth: az, elevationAngleDeg: 60 })
      continue
    }
    for (let i = 0; i < 14; i++) {
      const mid = (low + high) / 2
      if (isOccludedAlongDirection(viewer, observerPosition, localEnuMatrix, azRad, mid, maxDistance)) {
        high = mid // mid 仰角已碰到楼体，真实轮廓在更低处
      } else {
        low = mid  // mid 仰角未被遮挡，还能往上探
      }
    }
    results.push({ azimuth: az, elevationAngleDeg: Cesium.Math.toDegrees(low) })
  }
  return results
}
```
工程实现要点：采样前先过滤不可见/未加载完成的瓦片，或对固定 LOD 层级的瓦片做静态快照（`scene.pickFromRay` 要求目标图元带 `allowPicking: true`）；结果把 `(azimuth, maxElevation)` 映射到 2D 饼图/极坐标画布画出真实天际轮廓线。若对大量观测点批量做天际线分析，建议放到 Web Worker 或后端离线预计算。

### 3. 日照阴影分析（Sunlight & Shadow Analysis）

Cesium 内置了天文级太阳位置计算（基于儒略日计算太阳赤纬与赤纬时角）和阴影贴图（`viewer.shadows = true`）。

- **开启实时阴影**：`viewer.shadows = true`，`tileset.shadows = Cesium.ShadowMode.ENABLED`，拖动时间轴 `viewer.clock.currentTime` 即可看到楼宇阴影随时间移动（适合直观演示冬至/夏至日照）。
- **定量日照时长统计（做日照间距分析、光伏测算）**：
  - **纯 Cesium 粗算**：固定时间步长（如每 15 分钟采样一次，一天 96 个时刻），对每个待测建筑窗台/采样点，调用 `scene.computeSunDirection` 获取太阳方向向量，发射射线 `Ray(samplePoint, sunDirection)` 判断在视距内是否被其他楼栋遮挡。若遮挡记为「阴影分钟数」累加。缺点：3D Tiles 射线拾取在 JS 端频繁调用 CPU 开销大，建议把采样点放到 Web Worker + 后端空间索引计算。
  - **GPU 阴影累积纹理法（高精度快算）**：在屋顶/立面正上方架设平行光相机，在日照时间段内每隔固定时刻渲染一次阴影遮罩到 `FrameBuffer`，用 GPU 混合（Additive Blend）累加各时刻被照亮像元的值（每次累加 `1/N`），最后读取纹理即可得到**每个地面网格一整天的累计日照时长热力图**，与专业 Ecotect/斯维尔日照分析原理一致。

**性能瓶颈总结**：空间分析卡顿 80% 来源于**在主线程同步高频调用 `scene.pickFromRay` / `scene.pickPosition` 触发 GPU 同步读回（glReadPixels 阻塞管线）**。大量采样点分析务必改为 GPU Shader 批处理或后端离线算好栅格结果（GeoTIFF）再用 ImageryLayer 贴图叠加。

## 3D Tiles 2.0 与非地球椭球 / 高精度坐标 {#3dtiles-20-non-earth}

### 3D Tiles 2.0 进展（截至 2026 年 12 月）

- **状态**：官网发布的 **3D Tiles 2.0（基于 glTF 2.1）** 目前在 Cesium ion Tilers 中处于 **Tech Preview（技术预览）**；CesiumJS、Cesium for Unreal、Cesium for Unity 已支持加载 2.0 数据集。其中 **CesiumJS 1.148.1** 起 `Cesium3DTileset.fromUrl` 已支持直接加载 3D Tiles 2.0 tileset，并实验性支持 `3DTILES_shape_ellipsoid_region` 和 `3DTILES_tileset_vectors` 扩展。官方计划**待 OGC（开放地理空间信息联盟）批准后于 2027 年 1 月正式 GA（正式发布）**。
- **2.0 核心方向与新扩展**：

| 新方向 / 扩展 | 解决的问题 | 技术要点 |
| --- | --- | --- |
| **矢量瓦片 `3DTILES_tileset_vectors`** | 3D Tiles 1.x 里矢量/线条/点符号缺乏一等公民支持，业务矢量叠在三维地球上只能靠 GeoJSON 实体画 | 在 tileset 树中直接组织矢量数据（面边界、线、点）并带属性元数据，支持按空间树流式加载矢量图层 |
| **非地球椭球 `3DTILES_shape_ellipsoid_region`** | 1.x `region` 包围体硬编码绑定 WGS84 地球椭球，火星、月球、小行星或自定义局部椭球天体场景无法准确包围 | 包围体形状支持声明自定义椭球体（半长轴/半短轴等参数）与区域，使 3D Tiles 从「地球专用」变成「任意天体/异形空间通用」 |
| **时间动态 3D Tiles** | 施工进度、灾害演化等 4D 场景需要按时间调度瓦片 | 瓦片或元数据关联时间区间与动态状态（见 [时间动态数据](/gis/spatial-3d-formats#temporal-dynamic-3d)） |
| **高斯泼溅原生支持** | 3DGS 在 1.x 中需借用 glTF 扩展变通承载 | 2.0 + glTF 2.1 生态将高斯泼溅、点云与 Mesh 更统一地纳入空间流式规范 |

### 非地球椭球（Moon / Mars）在 CesiumJS 中的配置

若做月球/火星项目，CesiumJS 通过 `Ellipsoid` 自定义参数配合自定义地形与影像 Provider 实现：
- 月球平均半径约 **1737400 m**，火星赤道半径约 **3396190 m**（扁率椭球可传 `new Cesium.Ellipsoid(rx, ry, rz)`）。
- 构造 `Cesium.Viewer` 时通过 `terrainProvider` 传入自定义天体高程源，`ellipsoid` 相关计算（`Cartesian3.fromDegrees` 第三个可选参数传自定义 `Ellipsoid`）和瓦片 `region` 换算都要显式指定目标天体椭球，不能默认用地球 `Ellipsoid.WGS84` 转经纬度，否则高度与曲率全部错位。

### 双精度抖动（Jitter）与 RTC_CENTER / 原点偏移原理

**为什么三维引擎靠近地面时模型会「抽搐、颤抖、边缘裂缝」？**

核心原因是 GPU 顶点着色器的矩阵运算精度：
1. Cesium 在 JS（CPU）端全部用 **64 位双精度浮点（Float64）** 计算 ECEF 地心坐标（地心半径约 **6,378,137 米**）。Float64 有 53 位尾数，在 6378137 量级下精度可达亚毫米级。
2. 但 WebGL 传统顶点属性上传给 GPU 后，在默认 `highp` 为 32 位浮点（Float32）下，Float32 只有 **24 位有效尾数**。在数值 `6,378,137` 处，相邻两个可表示浮点数之间的间隔（ULP，精度步长）为：

   ```text
   ULP ≈ 2^ceil(log2(6378137)) × 2^(-23) = 2^23 × 2^(-23) = 1.0 米 量级（约 0.5～1 米）
   ```
3. 也就是说，两个相距 **0.3 米** 的相邻顶点转成 Float32 世界坐标后，会被舍入成**完全相同的坐标**！当模型在视野中移动或旋转，顶点舍入位置跳变，模型就像筛糠一样以 0.5～1 米步长抖动；相邻瓦片各自的矩阵舍入误差不同，接缝处就裂开 1 米宽的缝。

**解决方案：RTC_CENTER（Relative To Center，相对中心）与原点偏移**：
```text
世界坐标绝对值：P_world = (6378137.12, 4123456.78, 2987654.32)   <- 传给 GPU 变 Float32 精度崩坏

原点偏移（把局部原点 O_local 放在模型附近）：
O_local = (6378130.0, 4123450.0, 2987650.0)  // 模型中心的 ECEF 坐标，精度在 CPU Float64 下计算
顶点偏移：P_rel = P_world - O_local = (7.12, 6.78, 4.32)          <- 数值只在 ±几百米之间！
P_rel 转成 Float32 后的精度 = 2^10 × 2^(-23) ≈ 0.00012 米（0.12 毫米）！

最终顶点变换由 ModelViewMatrix 统一吸收原点偏移：
MVP = ProjectionMatrix × ViewMatrix × Translate(O_local) × LocalModelMatrix
```
- **3D Tiles 中的体现**：3D Tiles 瓦片变换（`tile.transform` 或 `gltfUpAxis` 配合根节点 `transform`）通常把瓦片包围球中心放到局部原点附近，1.1 glTF 网格顶点直接存「相对瓦片原点的局部坐标」（数值在 ±几百米内），渲染时由 `modelMatrix` 负责平移到真实 ECEF 位置。模型矩阵 `modelMatrix` 在 CPU 用 Float64 与视图矩阵 `viewMatrix` 相乘后再传 GPU，把「减去相机位置」的大数相消放到 CPU 高精度阶段完成。
- **手撸 Primitive / Custom Buffer 时的实践**：自己写顶点 Buffer 时**绝对不要直接把 `Cartesian3.toArray` 得到的 600 万米级 ECEF 坐标原样写进 `Float32Array`**；必须先求所有顶点的中心 `center`，每个顶点存 `p - center`，再把 `center` 通过 `modelMatrix`（`Matrix4.fromTranslation(center)`）传给 Primitive。

相关题目见题库挂载页 [三维前沿数据、3DGS 与 BIM 工程](/interview/gis-cesium/gis-3d-frontier)。
