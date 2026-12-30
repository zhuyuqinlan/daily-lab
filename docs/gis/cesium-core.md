---
title: Cesium 核心架构与渲染交互
updated: '2026-12-29'
description: Cesium 整体架构与 Viewer/Scene/Camera、Entity 与 Primitive 底层区别、DataSource/ImageryLayer/TerrainProvider、3D Tiles 与 glTF/B3DM、坐标变换、相机控制、拾取交互与材质特效。
---

# Cesium 核心架构与渲染交互

本篇梳理 Cesium 的渲染架构、数据模型（Entity / Primitive / DataSource）、地形影像、3D Tiles 基础以及坐标相机与材质体系。3D Tiles 规范与轻量化进阶见 [3D GIS 进阶](/gis/cesium-advanced)，性能定量排查见 [Web 空间计算与图形底层性能工程](/gis/web-spatial-perf)。

## Cesium 整体架构与核心对象 {#architecture}

### CesiumJS 是什么？

CesiumJS 是一个开源（Apache 2.0 协议）的 JavaScript 三维地球与地理空间可视化库，底层基于 **WebGL**（不依赖插件直接跑在浏览器里）进行硬件加速渲染。它把复杂的三维计算机图形学管线、四叉树瓦片调度、地球椭球几何学封装成了层级清晰的 API。Cesium 的源码是纯 ES Module 结构，早期按 `Source/Widgets`、`Source/Scene`、`Source/Core`、`Source/DataSources`、`Source/Renderer` 等模块组织：

- **`Core`（数学与基础几何层）**：`Cartesian3`（三维笛卡尔向量）、`Cartographic`（经纬高地理坐标）、`Matrix3`/`Matrix4`、`Quaternion`（四元数，用于三维旋转避免欧拉角万向节锁）、`Ellipsoid`（椭球模型，`Ellipsoid.WGS84`）、`Color` 等。
- **`Renderer`（WebGL 渲染封装层）**：把原生 WebGL 的 Shader、Buffer、Texture、DrawCommand 封装为跨平台的渲染对象（`ShaderProgram`、`Texture`、`DrawCommand`）。
- **`Scene`（场景渲染层，Cesium 的心脏）**：负责管理场景中的相机（`Camera`）、光照、影像图层集合（`ImageryLayerCollection`）、图元集合（`PrimitiveCollection`）、地球模型（`Globe`）、地形、3D Tiles 瓦片集、碰撞拾取（Picking）以及每一帧的渲染调度。**Scene 是真正执行 WebGL 绘制循环的地方**。
- **`DataSources`（高级数据模型层）**：把 GeoJSON、KML、Czml 等异构空间数据文件解析成统一的 **`Entity`（实体）** 概念，并支持属性随时间动态变化（时间动态属性 `Property` 体系，例如轨迹随时间移动）。最后由内部的 `DataSourceDisplay` 在每一帧根据当前时间和可视化状态**把 Entity 自动转换成底层 Primitive** 交给 Scene 渲染。
- **`Widgets`（UI 组件层）**：`Viewer` 是对 `Scene` 和一套常用 DOM 小部件的**组合封装**（Facade 门面模式）。

### Viewer、Scene、Camera 三者的关系

用一张包含关系理解：
```text
Viewer (整体应用入口)
 ├── Container (HTML DOM 容器 div)
 ├── CesiumWidget
 │    └── Scene (场景，包含一切三维渲染内容)
 │         ├── Globe (地球椭球模型，由地形 TerrainProvider + 影像层 ImageryLayerCollection 组成)
 │         ├── Camera (相机，控制观察位置 position、朝向 heading/pitch/roll 等)
 │         ├── primitives (PrimitiveCollection，存放所有底层图元和 3D Tiles 模型)
 │         ├── groundPrimitives (GroundPrimitiveCollection，贴地/贴模型的图元)
 │         └── skyBox / sun / moon / fog 等环境元素
 ├── Entities (EntityCollection，属于 Viewer 的高级数据管理器，Viewer 内部默认挂了一个 DataSourceDisplay 来渲染它)
 └── 默认 UI 控件（BaseLayerPicker 图层切换器、Animation 动画控件、Timeline 时间轴、Geocoder 地名搜索框、HomeButton、SceneModePicker、NavigationHelpButton、FullscreenButton、InfoBox、SelectionIndicator）
```

**常见工程代码技巧**：
- 生产系统做自研界面时，一般在初始化 `Viewer` 时传 options 关掉默认控件（`animation: false, timeline: false, baseLayerPicker: false, geocoder: false, fullscreenButton: false, homeButton: false, navigationHelpButton: false, infoBox: false, selectionIndicator: false`），自己用 Vue/React 写现代化面板。特别是 **`animation` 和 `timeline` 两个组件默认依赖旧式 CSS 样式与额外 DOM，用 Vue 界面时务必关闭并自建时间轴**，或者配置 `shouldAnimate: true` 自动控制仿真时钟 `viewer.clock`。
- 注意 Cesium 1.107+ 开始默认影像底图 `Viewer` 构造函数默认使用 `Ion` 提供的 Bing 影像（需要配置 Cesium Ion Token 联网）。**离线或内网项目必须显式指定 `baseLayer: false` 或在初始化时指定自有 `ImageryProvider`（如 `baseLayer: Cesium.ImageryLayer.fromProviderAsync(Cesium.UrlTemplateImageryProvider.fromUrl('http://内网瓦片/{z}/{x}/{y}.png'))`）**，否则启动即去请求外网 Ion 导致失败黑屏（这点在新版 Cesium 离线部署里极其关键）。

```javascript
import * as Cesium from 'cesium'
// 初始化一个干净、不依赖外网 Ion 的 Viewer
const viewer = new Cesium.Viewer('cesiumContainer', {
  baseLayer: Cesium.ImageryLayer.fromProviderAsync(
    Cesium.UrlTemplateImageryProvider.fromUrl('http://your-tile-server/{z}/{x}/{y}.png')
  ),
  terrain: new Cesium.Terrain(
    new Cesium.EllipsoidTerrainProvider() // 使用光滑椭球地形（不请求外网地形服务）
  ),
  animation: false,
  timeline: false,
  baseLayerPicker: false,
  geocoder: false,
  homeButton: false,
  fullscreenButton: false,
  infoBox: false,
  sceneModePicker: false
})

// 拿到核心三对象
const scene = viewer.scene // 三维场景
const camera = viewer.camera // 相机
// 开启帧率显示与调试信息（开发期性能诊断利器）
scene.debugShowFramesPerSecond = true
```

## Entity 与 Primitive 的底层区别 {#entity-primitive}

这是 Cesium 面试出现频率最高、最能区分水平的一题。一定要从**架构层级**和**性能开销**两个维度回答，不能只说「一个高级一个低级」。

### 定义与设计哲学

- **`Entity`（实体）**：面向业务和数据模型的**高层抽象对象**。它代表「现实世界的一个物体」（如一辆正在移动的车、一个行政区域、一根管道）。一个 Entity 可以**同时**拥有多种几何表现形态：`point`、`billboard`（图标广告牌）、`label`（文字标签）、`polyline`（线）、`polygon`（面）、`model`（3D 模型）、`ellipse`（椭圆）、`box` 等。Entity 的数据属性是**时间动态属性（`Property`）**——比如位置可以是一个 `SampledPositionProperty` 包含 1000 个时间采样点，Cesium 会根据当前场景时钟时间自动插值算出当前时刻的位置（航迹回放只需改变 clock，无需自己每帧写定时器改坐标！）。
- **`Primitive`（图元）**：面向 **WebGL 渲染管线** 的低层对象。一个 Primitive 由一组几何实例（`GeometryInstance`）+ 外观材质（`Appearance`）+ 模型矩阵（`modelMatrix`）组成，直接对应一个或少量几个 WebGL 绘制指令（Draw Call）。`Entity` 本身**根本不被 WebGL 绘制**，Viewer 内部有一个隐藏的 `DataSourceDisplay` 组件每帧遍历所有 Entity，把它们翻译/合并成对应的 `Primitive` 再扔进 `scene.primitives` 渲染。

### 核心对比与底层开销来源

| 对比维度 | Entity | Primitive / GeometryInstance |
| --- | --- | --- |
| 层级定位 | 高层业务数据模型（`viewer.entities`） | 底层渲染图元（`scene.primitives` 或 `scene.groundPrimitives`） |
| 时间动态支持 | **原生强支持**（动态轨迹插值、随时间显示/隐藏/变色只需改属性） | 需手动修改 `geometry` 或用 `CallbackProperty` 并理解每帧重算开销 |
| 拾取返回对象 | 拾取返回的结果直接包含原 `Entity`（`picked.id` 就是该 Entity，附带业务 properties 属性） | 拾取返回的是 `Primitive` 或 `GeometryInstance` 的 `id`（需要在构造 `GeometryInstance` 时手动设置业务 `id` 关联回业务数据） |
| 性能开销 | **较高**。为了灵活性，Entity 在属性改变或数据更新时会做 diff、重新生成 Geometry、分桶合并，单个面/线独立 Entity 过多时内存大且 JS 主线程 CPU 占用高 | **极高效率**。可以把**几万个静态点/面几何实例合并到一个 Primitive（通过 `GeometryInstance` 数组）**，WebGL 一次 Draw Call 全部画完 |
| 适用场景 | **小中量级、需要交互选中和动态时间变化**的业务标绘（几十个～几千个对象） | **海量静态图形渲染、极致性能优化、自定义着色器渲染、大规模批量几何** |

### 性能黄金法则：合并批次（Batching）与 CallbackProperty 的坑

为什么 500 个 `Entity` 画折线会卡而合并成一个 `Primitive` 流畅？因为 WebGL 画图的瓶颈很多时候不在显卡画像素，而在 **CPU 向 GPU 提交 Draw Call 的次数与状态切换（绑定不同 Buffer/Shader）**。500 个独立 Entity（没有合并进同一批次时）可能有几百次 draw call 开销；用一个 `Primitive` 传 500 个 `GeometryInstance` 进去（相同 Appearance），Cesium 会把它们打包成一个 `VertexArray`（大顶点缓冲区）**一次 draw call 画完**。

```javascript
// 高性能方式：用 GeometryInstance 批量构建一个 Primitive（举例画 N 个彩色矩形面）
const instances = []
for (let i = 0; i < 10000; i++) {
  const lon = 114 + (Math.random() - 0.5) * 0.2
  const lat = 30 + (Math.random() - 0.5) * 0.2
  instances.push(new Cesium.GeometryInstance({
    geometry: Cesium.RectangleGeometry.fromDegrees({
      rectangle: Cesium.Rectangle.fromDegrees(lon, lat, lon + 0.001, lat + 0.001),
      vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT
    }),
    id: { poiId: i, type: 'cell' }, // 业务自定义 ID 挂在这里，拾取时直接取出！
    attributes: {
      color: Cesium.ColorGeometryInstanceAttribute.fromColor(Cesium.Color.fromRandom({ alpha: 0.8 }))
    }
  }))
}
const primitive = scene.primitives.add(new Cesium.Primitive({
  geometryInstances: instances,
  appearance: new Cesium.PerInstanceColorAppearance({ closed: true }), // 按实例颜色渲染，支持每个格子不同色
  asynchronous: true // 默认异步在 Web Worker 中生成顶点缓冲，不阻塞主线程卡顿
}))
// 拾取时拿到 primitive 里的 id 对象：const picked = scene.pick(movement.position); picked.id.poiId
```

**另一个性能头号杀手：`CallbackProperty` 滥用**。
很多人为了做一个呼吸闪烁或动态线宽效果，给成千上万个 Entity 的 `positions` 写 `new Cesium.CallbackProperty(() => ..., false)`（第二个参数 `isConstant` 传 `false` 表示每帧都要重新计算）。如果回调函数里每帧都返回**全新的 Cartesian3 数组、重新解析 JSON 或重新 new 颜色对象**，Cesium 每帧都会认为几何发生了变化，触发 **CPU 端几何重建和上传到 GPU**，几千个对象足以让帧率从 60 掉到 5。
优化姿势：
1. 几何不变只是颜色/透明度在变：把动态部分放到 **Material / 自定义 Shader 的 uniform** 中或只在属性变化时改颜色属性，避免每帧重建几何顶点数组。
2. 必须动态轨迹移动少量目标时：用 `SampledPositionProperty`（让 Cesium 内部插值）或复用预分配的坐标缓存对象，只在真正移动的对象上开 `CallbackProperty`。

## DataSource、ImageryLayer 与 TerrainProvider {#layers-terrain}

### DataSource 与常用矢量数据加载

`DataSource` 是把外部空间数据文件转换成 Cesium Entity 集合的数据源接口。内置实现：
- `GeoJsonDataSource`：加载 GeoJSON 文件或 GeoJSON 对象。
- `KmlDataSource`：加载 KML/KMZ（谷歌地球格式）。
- `CzmlDataSource`：加载 CZML（Cesium 专为时间动态场景设计的 JSON 数据协议，非常适合卫星轨道、飞行器航迹、传感器波束可视化，天然支持时间轴回放）。

```javascript
// 加载 GeoJSON 并自定义样式（注意 entity.polygon 的属性赋的是 Property 对象或新值）
const ds = await Cesium.GeoJsonDataSource.load(geojsonData, {
  stroke: Cesium.Color.fromCssColorString('#2563eb'),
  fill: Cesium.Color.fromCssColorString('#3b82f6').withAlpha(0.4),
  strokeWidth: 2,
  clampToGround: true // 面要素贴地（clamp 在地面/地形上）
})
viewer.dataSources.add(ds)
// 注意：直接从 dataSources 加入的 ds.entities 与 viewer.entities 是两批集合，遍历交互时可统一从 viewer.entities 查，也可在加载后用 viewer.dataSources.add 并在自定义点击事件里遍历 viewer.dataSources 做精细交互
// 批量调整 GeoJSON 生成的实体样式：
ds.entities.values.forEach(entity => {
  if (entity.polygon) {
    entity.polygon.outline = new Cesium.ConstantProperty(true) // 注意 Cesium 部分布尔属性需要用 ConstantProperty 或直接赋 true 取决于属性包装器
  }
})
// 飞行定位到该数据集范围（带偏移视角）
await viewer.flyTo(ds, { duration: 2.0 })
```
清理提示：切换图层时，如果你只删了 `viewer.entities.removeAll()` 而忘了清掉通过 `viewer.dataSources.add(ds)` 加进去的 GeoJSON 数据源，**旧图层还会留在地图上**！正确清理用 `viewer.dataSources.remove(ds, true)`（第二个参数 `destroy` 是否销毁释放资源），统一清所有数据源用 `viewer.dataSources.removeAll()`。

### ImageryLayer 与影像服务接入（叠加天地图、高德、WMS 图层）

`ImageryLayer` 是叠加在地球椭球或地形表面的一层「壁纸/皮肤」。它可以叠很多层（后加的 `alpha` 透明度层叠在上层），通过 `ImageryProvider` 指定去哪个 URL 规则拿瓦片图片。

常用 `ImageryProvider` 实现类（决定如何拼瓦片 URL）：
- `UrlTemplateImageryProvider`：**最通用**，给定 `http://.../{z}/{x}/{y}.png` 模板，支持自定义 `subdomains`（负载均衡子域如 `['0','1','2']`）、`maximumLevel`/`minimumLevel`（限制最大最小缩放级别，超出不发请求防 404）、`rectangle`（只在一个经纬度矩形范围内请求瓦片，**超小区域影像切片只显示在局部，极其省请求流量和内存**）、`customTags`（如自定义 `{tmsY}` 解决 TMS 翻转）。
- `WebMapServiceImageryProvider`：专门接 OGC WMS 服务（传 `url`、`layers`、`parameters: { transparent: true, format: 'image/png' }`）。注意：**用 WMS 叠加专题图时务必设 `transparent: true` 和 PNG 格式**，否则服务端默认返回不透明 JPEG 会把底下的影像底图全挡住！
- `WebMapTileServiceImageryProvider`：接标准 OGC WMTS 服务（需传 `url`、`layer`、`style`、`tileMatrixSetID`，如接国家天地图标准 WMTS 时用 `tileMatrixSetID: 'w'` 或 `'c'` 对应经纬度矩阵）。
- 离线/本地静态图片图层：`SingleTileImageryProvider` 把单张图片按给定 `rectangle` 拉伸贴合到地面（注意是简单矩形拉伸非精确地理配准，只适合做小范围无地形起伏贴图）。

```javascript
// 示例：叠加一个指定矩形范围的专题 WMS 图层（半透明叠加）
const wmsLayer = new Cesium.ImageryLayer(
  new Cesium.WebMapServiceImageryProvider({
    url: 'http://localhost:8080/geoserver/gis/wms',
    layers: 'gis:landuse',
    parameters: { format: 'image/png', transparent: true },
    tilingScheme: new Cesium.WebMercatorTilingScheme(),
    maximumLevel: 16
  }),
  { alpha: 0.65, brightness: 1.1 } // ImageryLayer 支持 alpha 透明度、brightness 亮度、contrast 对比度、gamma 伽马、hue 色相
)
viewer.imageryLayers.add(wmsLayer)
// 调整图层顺序：viewer.imageryLayers.raiseToTop(wmsLayer) / lower(wmsLayer) / remove(wmsLayer)
```

### TerrainProvider 地形服务

地形模型让地球不再是一个光滑圆球，而是有山川起伏的三维表面（注意：**地形和影像是两件事**！地形管几何高程起伏（Z 轴拔高），影像管贴在地形表面的纹理颜色（皮肤）。如果开了一张卫星影像但地形是平面，山就没有立体凹凸感；如果开地形而关掉影像，看到的是土色起伏的 DEM 地貌）。
- 加载方式（新版异步工厂 API，注意新版本推荐用异步 `fromUrl` 配合 `await`）：
  ```javascript
  // 方式一：直接通过构造 Viewer 时指定 Terrain 对象（推荐新版写法）
  const terrainProvider = await Cesium.CesiumTerrainProvider.fromUrl('http://your-server/terrain', {
    requestVertexNormals: true, // 请求顶点法线（用于山体光照渲染，无光的纯灰地形看起来扁平不真实）
    requestWaterMask: true      // 请求水面掩码（用于水面效果）
  })
  viewer.scene.terrainProvider = terrainProvider

  // 方式二：viewer.terrain 属性包装（Cesium 新版 Terrain 对象）
  viewer.terrain = new Cesium.Terrain(new Cesium.EllipsoidTerrainProvider())
  ```
- 使用地形后的两个连锁影响（实际开发必踩）：
  1. **贴地几何与拾取**：地形有高度起伏后，面/线如果没有设置 `heightReference: Cesium.HeightReference.CLAMP_TO_GROUND` 或 `clampToGround: true`（线贴地形用 `GroundPolylinePrimitive` 或 `CorridorGraphics` 的 clamp 逻辑），地形把线埋进山体里了！
  2. **相机碰撞与深度检测**：开地形后相机可能飞进山里，可设置 `viewer.scene.screenSpaceCameraController.minimumZoomDistance` 适当距离；另外拾取鼠标点在地表的高度时普通 `scene.camera.pickEllipsoid` 返回的是**光滑椭球表面交点**（高度恒为海拔 0 附近的椭球面），**看不到真实山体表面的高度**，要用 `viewer.scene.globe.pick(ray, scene)`（射线与地球表面含地形相交求交点）才能得到山体表面的真实高度！

## 3D Tiles、glTF / GLB 与 B3DM {#3dtiles-gltf}

### 三者的定位关系（面试高频概念串联）

- **glTF（GL Transmission Format，.gltf / .glb）**：被称为「**三维领域的 JPEG**」。是描述**单个三维模型本身**（网格 Mesh、材质 Material、贴图 Texture、骨骼动画 Animation、场景节点树）的标准文件格式。
  - `.gltf` 是一个 JSON 文本文件（里面的 buffer 数据另存为 `.bin` 外部文件、贴图另存 `.png/.jpg` 外部文件，或者用 base64 data URI 内嵌）。
  - **`.glb`** 是 glTF 的**二进制单文件打包格式**（一个文件里包含 JSON 描述头 + 二进制几何/贴图数据块，没有外部散文件丢失问题，网络传输只发一次 HTTP 请求最快，**Web 端加载单个模型首选 GLB**）。
- **B3DM（Batched 3D Model）**：**3D Tiles 规范 1.0 中专门用来批量存储带地理空间位置信息的 glTF 模型的瓦片容器格式**。你可以理解为一个「包装盒」：前面是文件头（magic `b3dm`、版本号、字节长度）+ Feature Table（记录这批次有哪些对象 ID `batchId`）+ Batch Table（存这批模型每栋楼的业务属性，如楼名、高度、业主）+ **内嵌的 glTF/GLB 二进制主体数据**。它在 glTF 之上额外加了两件对地理信息至关重要的东西：**批量 ID（Batch ID，点击三维模型某栋楼时能查出具体是第几栋）和批量属性表（Batch Table，存业务属性挂接）**。
  - 补充 3D Tiles 1.0 的四种瓦片内容格式：`b3dm`（建筑等批量模型）、`i3dm`（Instanced 3D Model，**实例化模型瓦片**，如把同一棵树、同一个路灯模型在几十万个不同坐标位置重复摆放，只存一份模型几何，省内存神器）、`pnts`（点云瓦片）、`cmpt`（Composite，瓦片集合容器，能把多种类型的瓦片打包在一个文件里减少 HTTP 请求数）。
- **3D Tiles**：是 OGC 标准的三维空间数据流式传输与渲染规范（详见下一篇），负责组织海量三维瓦片（内部装的就是 b3dm/glTF 等）的空间树与加载策略。Cesium 中加载入口是 `Cesium3DTileset`（内部继承自 `Primitive`，加入 `scene.primitives` 渲染）。

### Cesium 中加载 3D Tiles 与单体模型 GLB 的区别

加载整个倾斜摄影或城市级三维建筑（由 tileset.json 组织很多瓦片）用 `Cesium3DTileset`：
```javascript
// 加载 3D Tiles 瓦片集（支持 1.0 和 1.1 规范）
const tileset = await Cesium.Cesium3DTileset.fromUrl('http://your-server/3dtiles/tileset.json', {
  maximumScreenSpaceError: 16, // 屏幕空间误差阈值（越小越精细但瓦片加载越多越卡，默认 16，值越大越省性能）
  maximumMemoryUsage: 512,     // 瓦片内存缓存上限（MB，较新版本参数名也可用 cacheBytes / maximumCacheOverflowBytes 控制）
  skipLevelOfDetail: true,     // 是否跳跃层级直接加载足够精度的瓦片（加快首屏出现粗模速度，推荐开启）
  immediatelyLoadDesiredLevelOfDetail: false
})
viewer.scene.primitives.add(tileset)
await viewer.zoomTo(tileset) // 或 viewer.flyTo(tileset)
```

加载**单个**模型文件（如一架飞机、一台机器设备、一棵树）用 `Model`（注意：Cesium 旧版 `Model.fromGltf` 与新版 `Model.fromGltfAsync` 有 API 演进，Cesium 1.97 之后逐步废弃了静态 `modelMatrix` 简单加载类并统一到新版 `Model.fromGltfAsync`）：
```javascript
const position = Cesium.Cartesian3.fromDegrees(114.305, 30.593, 50) // 经度,纬度,高度(米)
const model = await Cesium.Model.fromGltfAsync({
  url: '/models/drone.glb',
  modelMatrix: Cesium.Transforms.eastNorthUpToFixedFrame(position), // 局部东-北-天(ENU)坐标系变换矩阵
  scale: 10 // 模型放大倍数
})
scene.primitives.add(model)
```

**查询 3D Tiles 模型属性（Batch Table）**：
点击倾斜摄影模型或单体化建筑时，`scene.pick(position)` 返回的是 `Cesium3DTileFeature` 对象：
```javascript
const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
handler.setInputAction((movement) => {
  const picked = viewer.scene.pick(movement.position)
  if (picked instanceof Cesium.Cesium3DTileFeature) {
    // 获取该要素的全部属性 JSON 键值对
    const props = picked.getPropertyIds().reduce((obj, key) => {
      obj[key] = picked.getProperty(key)
      return obj
    }, {})
    console.log('命中的倾斜摄影楼栋属性:', props)
    // 高亮选中该要素（通过 color 属性修改）
    picked.color = Cesium.Color.YELLOW.withAlpha(0.8)
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK)
```
注意：许多倾斜摄影模型（纯 OSGB 转出来的非单体化 3D Tiles）**Batch Table 是空的或只有一个大模型块**，因为它不是按「楼栋单体」切割导出的。做楼栋查询高亮的前提是你的源数据做了**单体化处理**（按每栋楼一个模型实例或每个瓦片内每个 feature 有独立 batchId 的方式导出）。面试时说到「倾斜摄影默认 OSGB 是三角网面片拼合，要实现单体楼栋点击查询需要建模阶段做单体化切分（每个楼栋独立对象）或在矢量轮廓上叠加半透明拉伸体」会让面试官知道你是真做过项目的。

## 坐标变换、相机控制与拾取交互 {#coord-camera-pick}

### Cesium 中三种最常用坐标系（必掌握且能互相转换）

1. **经纬高地理坐标 `Cartographic`（弧度制）**：`lon`（经度弧度）、`lat`（纬度弧度）、`height`（椭球高，米）。与日常用的「度」互转通过 `Cesium.Math.toRadians(deg)` 和 `Cesium.Math.toDegrees(rad)` 完成。
2. **地心地固三维笛卡尔坐标 `Cartesian3`（ECEF，Earth-Centered Earth-Fixed）**：**原点在地球球心** `(0, 0, 0)`！X 轴指向赤道本初子午线交点方向，Y 轴指向赤道东经 90° 方向，Z 轴指向北极方向，单位是**米**。Cesium 内部所有三维顶点、相机位置在 Scene 里默认都是 Cartesian3（ECEF 坐标）。注意：**直接用经纬高 `(lon, lat, h)` 当成 `new Cartesian3(lon, lat, h)` 传给 Cesium 是致命新手错误**！必须转换：`Cesium.Cartesian3.fromDegrees(lon, lat, height)` 或 `Cesium.Cartesian3.fromRadians(radLon, radLat, height)`。
3. **局部坐标系（如 ENU 东-北-天）**：在地球表面某一个参考点（比如你的园区大门）建立一个局部直角坐标系：原点在参考点，X 轴指向东（East），Y 轴指向北（North），Z 轴垂直向上指天（Up）。这个坐标系用来放置附近局部小模型、计算相对距离与矩阵变换最方便。

**坐标系转换公式与工具类速查**：
- 度转 ECEF：`Cesium.Cartesian3.fromDegrees(longitude, latitude, height, ellipsoid)`
- ECEF 转经纬度：
  ```javascript
  const cartographic = Cesium.Cartographic.fromCartesian(cartesian3)
  const lon = Cesium.Math.toDegrees(cartographic.longitude)
  const lat = Cesium.Math.toDegrees(cartographic.latitude)
  const height = cartographic.height // 单位：米（椭球高）
  ```
- 屏幕窗口像素坐标（鼠标点击的 `x, y`）转世界三维坐标（见下面拾取小节，分「射线法」与「深度法」两种）。
- 局部 ENU 矩阵与模型矩阵：
  - `Cesium.Transforms.eastNorthUpToFixedFrame(originCartesian3)`：生成一个 4×4 矩阵 `Matrix4`，把局部 ENU 坐标系原点映射到地球表面的 `originCartesian3` 处，且局部 X 轴对齐当地正东、Y 对齐正北、Z 对齐当地天顶（**这就是为什么 3D 模型不按经纬度直接摆——模型建模时一般 Z 轴向上，在局部小范围 ENU 下竖直方向就是 Z 轴，摆到地球上要跟当地球面法线垂直才立得住**！如果你直接把模型平移到 Cartesian3 不改朝向，在上海是立着的，在澳大利亚模型就横躺插进地球里了！这个比喻面试讲出来超级加分）。

### 相机 Camera：位置、姿态角与视角切换

相机的控制不靠玄学，就是四个核心量：`position`（相机在 ECEF 下的 Cartesian3 位置）、`heading`（偏航角，弧度，水平朝向，0 为正北顺时针增加）、`pitch`（俯仰角，弧度，负值向下看如 `-Math.PI/2` 表示垂直向下俯视地面，`-Math.PI/6` 表示斜向下 30° 三维视角）、`roll`（翻滚角，绕视线轴旋转镜头）。

常用相机 API 对比：
- `camera.setView({ destination, orientation })`：**瞬间跳转**（无动画），适合初始化设置默认视角。
- `camera.flyTo({ destination, orientation, duration, easingFunction })`：**平滑飞行动画**（带高度自动起伏最优路径插值，duration 单位秒），适合页面按钮「定位到某城市」。
- `camera.zoomTo(target, offset)`：飞到某个对象（Entity、DataSource、BoundingSphere、Tileset）包围球范围并保证完整可见（比 flyTo 更适合「聚焦到这个面要素」，不用自己手算相机距离多少米合适）。
- 相机约束限制：`viewer.scene.screenSpaceCameraController` 的 `maximumZoomDistance`（拉最远多少米，避免看到太空星空出戏）、`minimumZoomDistance`（推最近多少米，防止相机钻进模型或地面以下）。

### 拾取与交互：scene.pick、pickPosition 与射线拾取的区别（必考）

鼠标点击事件统一通过 `Cesium.ScreenSpaceEventHandler` 监听（支持 `LEFT_CLICK`、`MOUSE_MOVE`、`LEFT_DOUBLE_CLICK`、`RIGHT_CLICK`、滚轮 `WHEEL`）。注意 MOUSE_MOVE 做高频悬停逻辑要**节流（throttle，如每 30～50ms 执行一次）**，否则 1 秒上百次射线检测 CPU 占用很高。并且双击默认绑定的是「追踪选中实体（trackedEntity）相机锁定飞行」行为，若自定义双击放大需禁用默认双击行为。

三种拾取方式对比（这是 Cesium 开发中最容易搞混的地方）：

| 方法 | 作用原理 | 能不能拾取模型表面三维点 | 深度判断与遮挡 | 性能 |
| --- | --- | --- | --- | --- |
| **`scene.pick(position)`** | 判断鼠标像素位置点下**最上层命中的是哪个可拾取对象**（Entity、Tileset 的 Feature、Primitive） | 返回的对象附带 `.position`（对 Entity）或需要自己求坐标（对 3DTileFeature 需结合 `pickPosition`） | 只返回最上面的一个（带深度遮挡）；`scene.pick` 在关闭深度测试（depthTestAgainstTerrain）时可能被地形遮挡 | 快（依赖 GPU 颜色编码拾取 pass） |
| **`scene.drillPick(position, limit)`** | **穿透拾取**：按从上到下顺序返回该像素位置下的**一串对象列表**（前一个被后一个挡住也能拿到） | 返回数组列表 | 返回从近到远的多个对象 | 比 pick 稍慢（需多渲染几次遮挡层级） |
| **`scene.pickPosition(position)`** | 通过读取该像素的 **WebGL 深度缓冲值（Depth Buffer）** 反推出**鼠标点下像素在三维世界中的精确三维 Cartesian3 坐标**（在哪个物体表面点就出哪个物体表面的坐标） | **能！点在楼顶就返回楼顶 XYZ，点在地面返回地面 XYZ，点在三维模型表面返回模型表面精确点** | 返回视线方向上第一个写进深度缓冲的表面 | 需要开启深度支持；注意半透明对象或某些贴地 primitive 的深度写入行为 |
| **`camera.pickEllipsoid(position)` / `globe.pick(ray, scene)`** | 从相机位置朝鼠标方向发出一条**射线（Ray）**，求射线与光滑地球椭球（`pickEllipsoid`）或与地形表面含高度起伏（`globe.pick`）的几何交点 | **只跟地球地表（椭球/地形）相交，跟三维建筑模型表面不相交！** 如果鼠标点在楼顶，它返回的是楼顶下方穿透建筑后的地面坐标 | 不管楼顶遮挡 | 极快（纯数学射线几何计算，不走 GPU 拾取） |

实战选型口诀：
- 点一下「我要这块地皮的经纬度」且在三维地形上 → **`scene.globe.pick(ray, scene)`**（带地形精度，或用 `pickPosition` 在平坦场景也快）。
- 做「空间量测」或「在三维场景表面任意打点划线（吸附在墙面上/楼顶上）」 → **`scene.pickPosition(position)`**（能吸附到模型表面），但如果鼠标点到天空没打到任何物体 `pickPosition` 会返回 `undefined`（必须判空 fallback 到 `globe.pick`）。
- 点模型或标签「查这个楼的属性」 → **`scene.pick`**（查所有重叠图层用 `drillPick` 然后在数组里找非自己画的标签层对象）。

## 材质与视觉特效 {#material-effect}

Cesium 的视觉自定义分三个层级，从易到难：
1. **Entity 内置 Material 材质**：`Color` 纯色、Cesium 预置材质（`GridMaterialProperty` 网格、`StripeMaterialProperty` 条纹、`CheckerboardMaterialProperty` 棋盘格、`ImageMaterialProperty` 贴图、`PolylineGlowMaterialProperty` 发光线、`PolylineDashMaterialProperty` 虚线流动——把 `dashPattern` 或 `PolylineDashMaterialProperty` 的动态参数配合时间变化实现流动感）。流动箭头线常见技巧是用 `PolylineDashMaterialProperty` 并在 `color` 上用 `CallbackProperty` 或通过自定义 GLSL 材质扩展 `Cesium.Material`。
2. **3D Tiles 的样式与自定义着色器（`Cesium3DTileStyle` 与 `CustomShader`）**：
   - `Cesium3DTileStyle`：不改几何只按条件改样式（类似 SQL 条件 JSON，如 `{ color: { conditions: [ ["${Height} > 100", "color('red')"], ["true", "color('white')"] ] } }`，根据高度分级染色），支持条件表达式和内置变量如 `${featureProperty}`。
   - **`CustomShader`（Cesium 扩展 3D Tiles / Model 材质自定义 GLSL 片段着色器的官方接口）**：现代 Cesium 实现「科技蓝全息效果」「高度渐变染色」「光照扫描」「动态闪烁高亮」的利器，无需复杂材质替换：
     ```javascript
     const customShader = new Cesium.CustomShader({
       uniforms: {
         u_time: { type: Cesium.UniformType.FLOAT, value: 0.0 },
         u_color: { type: Cesium.UniformType.VEC3, value: new Cesium.Cartesian3(0.1, 0.6, 1.0) }
       },
       fragmentShaderText: `
         void fragmentMain(FragmentInput fsInput, inout FragmentOutput fsOutput) {
           // fsInput.attributes.positionEC 为眼坐标，fsInput.feature 含 tileset 属性
           float scan = fract(u_time * 0.2);
           float h = clamp(fsInput.positionMC.z / 200.0, 0.0, 1.0); // 模型坐标 z 高度 0~200m 渐变
           fsOutput.color = vec4(mix(vec3(0.1, 0.3, 0.7), u_color, h), 1.0);
         }
       `
     })
     tileset.customShader = customShader
     // 定时更新 uniform 实现动态动画（配合 scene.preRender 事件或 requestAnimationFrame 改 customShader.uniforms.u_time.value）
     ```
     注意写 `CustomShader` GLSL 时要理解 Cesium 内置变量：`positionMC`（模型坐标系 Model Coordinates，局部坐标），`positionEC`（眼坐标 Eye Coordinates），`positionWC`（世界坐标 World Coordinates）。改透明度注意和 tileset 的 `colorBlendMode` 及半透明排序问题配合。
3. **后期处理特效（PostProcessStage）**：场景整体渲染完后再过一道全屏滤镜（GLSL 后处理），用于实现城市模型的**夜景暗化 + 轮廓发光（Bloom 泛光）**、**视域分析可见不可见区域染色**（如光照阴影/视域分析常通过深度纹理比较实现）、全屏抗锯齿 FXAA 开关（`viewer.scene.postProcessStages.fxaa.enabled = true` 开启后能明显柔化建筑边缘锯齿，性能开销很小，实用小技巧）。

Cesium 核心题目精练见 [Cesium、3D Tiles 与性能优化八股](/interview/gis-cesium/cesium-interview)。
