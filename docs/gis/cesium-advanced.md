---
title: 3D GIS 进阶：3D Tiles 规范、轻量化与大规模场景优化
updated: '2026-12-29'
description: 3D Tiles 规范与 1.0/1.1 差异、LOD 与 SSE 屏幕空间误差公式、倾斜摄影三维重建、OSGB/OBJ/PLY/LAS 格式、模型与地理坐标转换、模型轻量化与压缩、预加载、离线部署与大规模场景优化。
---

# 3D GIS 进阶：3D Tiles 规范、轻量化与大规模场景优化

本篇聚焦大规模三维场景的规范与工程落地：3D Tiles 1.0/1.1 与 SSE、倾斜摄影建模与轻量化压缩、局部坐标矩阵变换、缓存与离线部署。高斯泼溅、BIM 元数据与 3D Tiles 2.0 见 [新型三维空间数据](/gis/spatial-3d-formats) 和 [BIM/CAD 数字孪生与 3D Tiles 2.0](/gis/bim-digital-twin-frontier)，CPU/GPU 定量定位见 [性能工程](/gis/web-spatial-perf)。

## 3D Tiles 规范与 1.0 和 1.1 的差异 {#lod-sse}

### 为什么需要 3D Tiles？（规范诞生的背景）

一个城市级的倾斜摄影模型或 BIM 模型可能有几百 GB、几十亿个三角面。浏览器内存只有 2～4GB 上限，GPU 显存也有限，网络带宽更不可能一次下载完。
3D Tiles（由 Cesium 团队提出并捐赠给 OGC 成为国际标准 **OGC 3D Tiles**）解决的正是这个问题的核心设计：**「空间索引树 + 多级细节模型（LOD） + 流式按需加载 + 属性挂接」**。

### 3D Tiles 核心数据结构：tileset.json 与空间树

一个 3D Tiles 数据集入口永远是一个 `tileset.json` 文件，它的核心结构是一棵**空间细分树（Tree of Tiles）**：
- 根节点 `root` 代表整个模型区域的**粗精度概览**（LOD0，几何误差最大但面数最少，体积最小，能最先让你一眼看到全城大概轮廓）。
- 每个节点下包含四个核心属性字段：
  1. `boundingVolume`：**包围体（Bounding Volume）**，规定这个瓦片在空间占据的范围（可以是 `region` 地理范围 `[west, south, east, north, minHeight, maxHeight]`（弧度与米），也可以是 `box`（局部坐标系下的中心点 + 三个方向半轴向量组成的 3×4 数组）或 `sphere` 包围球）。父节点的 `boundingVolume` 必须完全包含所有子节点的 `boundingVolume`。
  2. `geometricError`：**几何误差（单位：米）**。含义是：如果只用**当前节点（粗模型）**来替代其子树（精细模型）进行渲染，屏幕上会产生的最大空间几何偏差有多大（比如LOD 网格与真实网格的误差距离）。**父节点的 `geometricError` 必须大于子节点**（根节点误差几百米 → 子节点几十米 → 叶子节点误差 0 或接近 0），这是LOD 调度的数学依据！
  3. `refine`：**细化策略（Refinement）**：
     - `REPLACE`（替换，最常见）：当子瓦片加载完成达到显示精度后，把当前父瓦片隐藏卸掉只显示子瓦片（城市建筑、倾斜摄影主流）。
     - `ADD`（追加）：保留父瓦片继续显示，同时把子瓦片叠加上去（点云数据 LAS 切片常用 ADD 策略，粗节点放稀疏点、子节点叠加更密点的层次，加着加着点越来越密）。
  4. `content`（1.0）或 `contents`（1.1）：指向实际瓦片数据文件 URI（如 `tile.b3dm`），以及 `children` 子节点数组。树的叶子节点没有 `children`（或者 `children` 为空），对应最高精度。
  5. `transform`：4×4 列主序变换矩阵（`Float64Array` 的 16 个数字），应用于该瓦片及其子树的局部坐标转换。很多 3D Tiles 数据集的根节点带一个 `transform` 把以原点局部坐标建的模型旋转平移到真实地球经纬度位置上，如果转换软件没有正确写根节点 `transform`，模型就会出现在地球外太空或者位置纬度 0° 经度 0° 的几内亚湾！

### 3D Tiles 1.0 与 1.1 核心差异（新版面试必考）

3D Tiles 1.0 于 2018/2019 年左右成为 OGC 标准，3D Tiles **1.1** 于 2022 年正式发布为 OGC 标准，Cesium 新版本已全面支持。主要升级点：

| 特性维度 | 3D Tiles 1.0 | 3D Tiles 1.1 |
| --- | --- | --- |
| 底层模型封装 | 必须封装为专用瓦片二进制格式：**b3dm**（模型）、**i3dm**（实例）、**pnts**（点云）、**cmpt**（复合） | **直接使用原生 glTF 2.0 / GLB 作为瓦片内容格式！** 去掉了 b3dm/i3dm 等中间包装层，模型文件可以直接用标准 glTF 生态工具处理，互操作性大增 |
| 模型实例化方式 | 专有 `i3dm` 格式 | 使用 glTF 官方扩展 `EXT_mesh_gpu_instancing` 或 `EXT_instance_features` |
| 空间细分树定义 | 必须在 JSON 里把所有瓦片节点一层层列出来（`children` 嵌套），城市级 tileset.json 文件可能大几十上百 MB，首次下载解析极慢 | 支持 **`tileset.json` 内联 + 外部子树文件（Subtree）与隐式细分（Implicit Tiling）** 两种模式 |
| 隐式细分（Implicit Tiling） | 无（必须全量枚举节点） | 新增核心规范 `3DTILES_implicit_tiling`：只要指定细分方案（`quadtree` 四叉树 或 `octree` 八叉树）、最大层数 `maximumLevels` 与可用性（Availability 用紧凑 bit 位流存在 `.subtree` 文件中标记哪些瓦片存在），运行时按需计算节点坐标而**不用提前加载海量 JSON 节点** |
| 属性存储 | Feature Table + Batch Table（`batchId` 语义复杂） | 采用 glTF 的 **3D Tiles 1.1 元数据扩展（`EXT_structural_metadata` / `EXT_feature_metadata`）**，结构化的 Schema 元数据语义，直接把属性挂到模型节点/顶点/实例上，淘汰晦涩的 Batch Table |
| 多内容支持 | 靠 `cmpt` 或 `children` 拆分 | 瓦片 `contents` 数组支持一个瓦片同时指向多个内容文件 |

一句话总结：**3D Tiles 1.1 = 直接用标准 glTF + 属性元数据标准化（Metadata）+ 隐式四叉树/八叉树压缩索引（Implicit Tiling）**，让数据组织更轻、工具生态更通用。面试时把这三点讲出来就稳了。

### LOD（Level of Detail）与 SSE（Screen-Space Error，屏幕空间误差）深入原理

**LOD** 就是「远景画低精度粗模型，近景画高精度细模型」。但计算机怎么知道「你现在离得够近，该换更精细的子瓦片了」？靠的就是 **SSE（屏幕空间误差，单位：像素）**。

Cesium 计算某个瓦片的屏幕空间误差核心公式（几何相似三角形推导）：
```text
                 geometricError * screenHeight
SSE (pixels) =  ─────────────────────────────────
                 distance * 2 * tan(fov / 2)
```
各参数含义：
- `geometricError`：该瓦片在 tileset.json 中声明的几何误差（米）——代表该模型与其真实精度的最大偏差。
- `screenHeight`：浏览器渲染画布高度（像素，例如 1080 像素）。
- `distance`：**相机位置到该瓦片包围体（boundingVolume）表面的最近距离**（米）。
- `fov`：相机垂直视场角（弧度，Cesium 透视相机默认视场角约为 **60°**，即 `π/3`）。`2 * distance * tan(fov/2)` 实际上就是相机在距离 `distance` 处看到的**整个屏幕高度所对应的地面真实高度跨度（米）**！

把这个公式理解透彻只需要一个比喻：如果离地面 10000 米看屏幕，一屏幕竖着对应地面 12000 米高，屏幕高 1000 像素，那么 **1 个像素对应地面 12 米**（`12000 / 1000 = 12` 米/像素）。如果一个瓦片的几何误差是 100 米，那画在屏幕上它的误差跨度就是 `100 / 12 ≈ 8.3` 个像素，人眼能明显看出模型锯齿失真；等相机飞到离地 1000 米近处，1 个像素只对应 1.2 米，同样的 100 米误差在屏幕上会放大成 **83 个像素**（模型简直不能看），因此 Cesium 必须立刻去加载子节点更精细的瓦片（几何误差比如 5 米），让误差在屏幕上缩小到可接受阈值以内！

**Cesium 中的触发规则**：
Cesium 每帧判断当前显示的每个瓦片的 `SSE` 是否超过阈值 **`maximumScreenSpaceError`（简称 maxSSE，默认值为 16）**：
- **SSE > maximumScreenSpaceError** → 当前精度不够（误差在屏幕上超过了 16 像素，肉眼觉得糙），**加载子节点瓦片替换它**。
- **SSE <= maximumScreenSpaceError** → 当前精度够用（误差在屏幕上不足 16 像素，肉眼看不出来），**不再往下细分加载子瓦片，停止请求**。

**调参规律（面试必考）**：
- `maximumScreenSpaceError` **调大**（如默认 16 改成 32 或 48）→ 对误差容忍度变大 → **更早停止细分、加载瓦片数变少、内存占用低、帧率上升、带宽请求减少**，代价是近处模型稍微粗糙一点（三角面棱线略微明显）。
- `maximumScreenSpaceError` **调小**（如 16 改成 8 或 4）→ 追求极致精细模型 → 加载瓦片数量呈几何级数增加（四叉树一细分变 4 个、八叉树变 8 个），内存和请求暴涨，极易卡顿！
- 另外相机**视场角 `fov`**、**屏幕高度 `screenHeight`** 和**相机离瓦片距离 `distance`** 都会影响 SSE（离得越远 SSE 越小，所以远景会自动显示粗模型，拉近时自动逐级变精细）。

## 倾斜摄影、无人机三维重建与点云数据 {#reconstruction}

### 无人机倾斜摄影三维重建流程

**倾斜摄影（Oblique Photogrammetry）** 是指无人机从一个正射垂直镜头加前后左右四个倾斜角度镜头（共 5 个相机镜头）同时拍摄地面照片，结合 POS（定位定姿系统，GPS/RTK 经纬度和 IMU 姿态角）数据，通过计算机视觉算法重建出逼真三维模型。

生产全链路五步走（面试梳理项目流程题）：
1. **航线规划与外业飞行**：规划航向重叠率（一般 75%～85%）与旁向重叠率（60%～75%，保证立体像对匹配），根据地面分辨率 GSD（如 3cm/像素）确定飞行高度与焦距。架设有 RTK 差分定位可大幅提高空三坐标精度。
2. **空中三角测量（空三解算 / Bundle Adjustment）**：软件（如 ContextCapture / Smart3D、Pix4D、大疆智图、Photoscan）对几万张照片做特征点匹配（SIFT 等算法），解算出每张照片在拍照瞬间的精确三维空间位置和镜头姿态（外方位元素），并反推出地面密集特征点的初始三维坐标与稀疏点云。
3. **密集点云匹配与三维建模**：基于空三结果对多视角照片像素进行密集匹配生成海量高密度点云（亿级点）→ 对点云进行 **Delaunay 三角剖分构建不规则三角网（TIN）** 形成白模几何网格 → 从原始倾斜照片中挑选最佳视角裁剪映射生成 UV 纹理贴图（Texture Mapping，把照片贴到三角网格表面，这就是模型看起来「逼真跟照片一样」的原因——它的逼真度来自照片贴图，而非手工雕刻的模型细节！）。
4. **模型修饰与整饰（修模）**：倾斜摄影原始模型常出现悬浮物、拉伸变形（建筑立面玻璃反光匹配失败拉成「糖稀/拉丝」状）、破洞、水域平面缺失。使用专业修模软件（如 DPModeler、Geomagic 或内置工具）做结构修整、补洞、压平水面、植被道路优化。
5. **格式转换与轻量化切片**：建模软件导出的原始成果通常是 **OSGB（OpenSceneGraph Binary）** 目录结构（Data 目录下按四叉树分块存储 `Tile_xxx` 子目录与 `.osgb` 文件，外加一个总的 `metadata.xml` 记录模型的空间参考 SRS 和原点偏移坐标）。通过转换工具（如 CesiumLab、3D Tiles 工具包、OsgbLab 等）把 OSGB 目录转换为 **3D Tiles（1.0 的 b3dm 或 1.1 的 glTF）**，同时完成模型抽简、纹理压缩和根节点坐标变换计算。

### OSGB、OBJ、PLY、LAS 四种格式对比 {#formats}

| 格式 | 全称与性质 | 存储内容 | 优缺点与适用场景 |
| --- | --- | --- | --- |
| **OSGB** | OpenSceneGraph Binary，开源三维图形引擎 OSG 的二进制场景图格式 | 树状组织的节点（Node、Geode）+ 几何体 + 纹理贴图（常见 `.osgb` 或 `.jpg` 伴随贴图） | 倾斜摄影建模软件（ContextCapture、大疆智图）**默认导出格式**，目录按四叉树组织。缺点是私有依赖 OpenSceneGraph 库解析，**浏览器不能直接用，必须转成 3D Tiles** |
| **OBJ** | Wavefront OBJ，**纯文本**老牌三维模型格式 | 文本行记录顶点 `v x y z`、纹理坐标 `vt u v`、法线 `vn nx ny nz`、面索引 `f v1/vt1/vn1 ...`，材质通过外部 `.mtl` 文件引用 `.jpg` 贴图 | **极易人工阅读和简单编写**（记事本都能看懂顶点）、跨软件兼容性极好（3ds Max、Blender 都认）。缺点：纯文本体积大（同样几何比二进制大 3～5 倍）、**无原生空间参考（无 CRS，坐标靠建模时约定）**、不存图层拓扑属性。单体建筑、手工建模小模型常见格式，Cesium 端也可先转 glTF 加载 |
| **PLY** | Polygon File Format / Stanford Triangle Format，多边形文件格式 | 文件头（ASCII 文本声明有多少顶点、多少面、每个顶点有哪些属性如 x,y,z、颜色 r,g,b、法线）+ 数据体（**可选 ASCII 文本或 Binary 二进制**） | 三维扫描仪、激光雷达、**点云与三角网格**的标准交换格式之一。支持为每个点存 RGB 颜色（彩色点云），结构比 OBJ 更适合存大规模点云属性。同样需转 3D Tiles `pnts` 或 glTF 后上 Cesium |
| **LAS / LAZ** | ASPRS 制定的机载激光雷达点云标准格式（**.las** 为未压缩二进制，**.laz** 为 LAZ 无损压缩版，体积只有 LAS 的 1/10～1/7） | 每个点包含三维坐标 `(x, y, z)`（按头部缩放因子 scale 和偏移量 offset 还原成地理坐标，如 X = X * scale_x + offset_x），并带有**强度（Intensity，回波强弱）、回波次数（Return Number）、点分类（Classification：地面=2、建筑=6、植被=3/4/5 等标准分类码）、GPS 时间戳** | **激光点云行业标准格式**，测量测绘行业必备。Cesium 中加载海量 LAS/LAZ 点云一般先通过 PDAL（Point Data Abstraction Library，点云界的 GDAL）或转换工具切片转成 **3D Tiles 点云格式**（1.0 为 `pnts`，1.1 为带点的 glTF）再流式加载 |

补充 **点云轻量化处理（PDAL 常用操作）**：原始激光点云动则几亿个点，在切片前常需要做**按分类过滤（如只保留地面点和建筑点 `classification==2 || classification==6` 滤掉噪点和高压线）、裁剪范围（Crop 到项目测区多边形内）、降采样抽稀（Decimation 按 1/5 抽稀或 Poisson 泊松盘采样）以及统计去除离群噪点**。转换工具如 PDAL pipeline JSON 或 CloudCompare 开源桌面软件可做这些预处理。

## 模型坐标与地理坐标转换、空间裁剪 {#model-transform}

这是三维 GIS 项目交付现场**出现频率最高的实操难题**：设计单位给了你一个 OBJ 或手工做的 BIM 模型，坐标是局部坐标（比如 X 在 ±500 米，Z 在 0～100 米），怎么把它精准地「放到」经度 114.305、纬度 30.593、海拔 20 米的位置，并且不让它插进地球里或歪着？

### 局部模型矩阵的完整构建逻辑（四步数学分解）

如果 Cesium 中直接 `new Cesium.Matrix4.fromTranslation(position)` 只做平移而不做旋转，由于模型原点局部坐标在地球赤道附近时 Z 轴与北极平行，而在中纬度地区当地地表法线（Up）与地球 Z 轴夹角等于纬度角（如武汉 30.59°），模型就会**往一边倾斜 30 多度插进地下**！

正确的做法是用**局部东-北-天（ENU, East-North-Up）坐标系**作为中间桥梁：
1. 计算目标参考点的 ECEF 笛卡尔坐标：`origin = Cesium.Cartesian3.fromDegrees(lon, lat, height)`。
2. 计算该点处的 ENU 局部坐标系基向量对应的 4×4 旋转平移矩阵：`enuMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(origin)`。它的作用就是把原点移到地球目标点，同时把局部坐标的 +Z 方向对齐当地天空向上方向，+X 对齐东，+Y 对齐北。
3. 处理模型自身的初始姿态和缩放（模型如果本来是 Y 轴向上，或模型本身建模原点不在底部中心，先乘一个模型自身的偏移/旋转修正矩阵 `localAdjustMatrix`）：
   - `scaleMatrix = Cesium.Matrix4.fromUniformScale(scale)`（模型单位若是毫米、厘米要换算成米的比例系数）
   - `headingMatrix = Cesium.Matrix4.fromRotationTranslation(Cesium.Matrix3.fromRotationZ(headingRad))`（绕局部 Z 轴旋转偏航角 `heading`，注意旋转方向正负）
4. 矩阵连乘（顺序很重要，Cesium Matrix4.multiply 是先乘右侧再乘左侧）：
   **`modelMatrix = enuMatrix * headingMatrix * scaleMatrix * localAdjustMatrix`**

```javascript
function computeModelMatrix(lon, lat, height, headingDeg = 0, scale = 1, pitchDeg = 0, rollDeg = 0) {
  const position = Cesium.Cartesian3.fromDegrees(lon, lat, height)
  // 生成目标点的 ENU 参考矩阵（包含 ECEF 平移 + ENU 旋转对齐）
  const enuMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(position)

  // 在局部坐标系下应用偏航(heading)、俯仰(pitch)、翻滚(roll)
  // HPR 三轴旋转矩阵（Heading: 绕 Z，Pitch: 绕 Y，Roll: 绕 X，注意按 Cesium 约定顺序）
  const hpr = new Cesium.HeadingPitchRoll(
    Cesium.Math.toRadians(headingDeg),
    Cesium.Math.toRadians(pitchDeg),
    Cesium.Math.toRadians(rollDeg)
  )
  const rotationMatrix = Cesium.Matrix4.fromRotationTranslation(
    Cesium.Matrix3.fromHeadingPitchRoll(hpr)
  )
  const scaleMatrix = Cesium.Matrix4.fromUniformScale(scale)

  // 结果矩阵：先在局部做缩放 -> 局部姿态旋转 -> 放到地球 ENU 坐标系下
  const local = Cesium.Matrix4.multiply(rotationMatrix, scaleMatrix, new Cesium.Matrix4())
  return Cesium.Matrix4.multiply(enuMatrix, local, new Cesium.Matrix4())
}
// 应用到 Entity 模型或 Model 图元
entity.position = position
entity.orientation = Cesium.Quaternion.fromHeadingPitchRoll(hpr) // 注意 Entity 的 orientation 用 Quaternion 四元数表示旋转！
// 或 Model 对象：model.modelMatrix = computeModelMatrix(...)
```
上面也解答了面试常问细节：**Entity 的模型姿态用什么表示？** Entity 用 `position`（位置）+ `orientation`（**四元数 Quaternion** 表示旋转，而非直接给 4×4 矩阵），而底层 `Model` 或 `Primitive` 用 `modelMatrix`（4×4 矩阵）表示位置和姿态变换。

### 空间裁剪（Clipping）：开挖基坑与地下管线查看

做智慧城市、地下管网、地铁基坑开挖模拟时，经常要做「地面挖开一个洞看地下管线」或「剖开一栋楼看内部结构」的效果。Cesium 原生提供两种不同层级的裁剪方案：
1. **模型级/对象级裁剪 `ClippingPlaneCollection`**：定义若干个半空间平面（`new Cesium.ClippingPlane(normal, distance)` 法向量与平面偏移距离），裁剪掉平面法线反方向的区域。
   - 挂在 **`tileset.clippingPlanes`** 上：只裁切这一个 3D Tiles 数据集（例如只切这一栋楼，其他楼不裁），`tileset.clippingPlanes = new Cesium.ClippingPlaneCollection({ planes: [...], edgeWidth: 1.0, edgeColor: Cesium.Color.WHITE })`（还能显示红色/白色高亮剖面边缘线 `edgeColor`，效果非常直观！）。
   - 挂在 **`globe.clippingPlanes`** 上：裁切地球地表本身（用于「透明地球看内部地质层」或挖洞效果）。
   - 动态开挖：用一个全局变量驱动平面位置（例如沿 X 方向平移裁剪面位置），就能做出实时开挖动画。
2. **瓦片/范围剔除**：给 `tileset.cullRequestsWhileMoving` 或自定义裁剪属性（如 `distanceDisplayCondition` 控制多远距离内才显示），控制大范围非重点区域的显示。

## 三维模型轻量化 {#lightweight}

「模型太重」通常有五种原因，对应五种轻量化手术刀（面试按这个结构化清单回答，比笼统说「减面压缩」专业得多）：

1. **几何顶点冗余与面数过多 → 网格简化（Decimation / LOD 构建）与几何压缩（Draco / Meshopt）**：
   - **减面抽简**：通过边折叠（QEM 二次误差度量算法）或曲面简化减少三角形数量（如手工 BIM 构件中一颗螺丝钉几千个面，缩小精度容差减到几十个面视觉完全无差）。
   - **顶点属性精简**：去掉用不到的法线、切线、多通道 UV 或冗余字段；合并重复顶点。
   - **Draco 压缩**（Google 开源几何压缩库，glTF 扩展 `KHR_draco_mesh_compression`）：压缩顶点位置、法线、纹理 UV 等属性，模型几何体积通常能压缩到原来的 **10%～25%**（4～10 倍压缩比）。代价是客户端浏览器需要用 WebAssembly（`draco_decoder.wasm`）解压（增加少量 CPU 解码时间，需要本地部署 draco 解码器目录并在 Cesium 中配置解码器路径，**离线部署时别忘了一起拷过去**）。
   - **Meshopt（meshoptimizer）**：压缩顶点/索引数据且支持**更高质量的量化后压缩与网格排序局部性优化（缓存友好，减少显存 cache miss）**，与 glTF `EXT_meshopt_compression` 配合也是现代高效方案。
2. **纹理贴图过大 → 纹理压缩与分辨率缩减（KTX2 / Basis Universal）**：
   - 这是很多三维项目卡顿的隐形元凶！一张 4096×4096 的未压缩 PNG 图片在硬盘上可能只有 8MB，但 **GPU 显存中解压后按 RGBA 4 字节/像素计算：4096 × 4096 × 4 = 67MB 显存**！一个场景塞 200 张 4K PNG，显存直接爆掉 13GB，显卡扛不住直接疯狂换页卡死。
   - **KTX2（Basis Universal）超压缩纹理**（glTF 扩展 `KHR_texture_basisu`）：压缩格式（ETC1S 有损高压缩、UASTC 高质量）在显存中**直接保持压缩状态渲染（GPU 原生支持解压格式采样）**！一张 4096×4096 纹理显存占用能从 67MB 降到 5～15MB 左右，**既减小了下载体积又大幅节省 GPU 显存**，这是普通 PNG/JPG 绝对做不到的（普通 JPG 下载很小，到显存里照样膨胀成大块头）。
   - 同时将没必要 4K 的小模型贴图降为 1024 或 512，能合并的纹理合并为**纹理图集（Texture Atlas）** 减少材质切换和 Draw Call。
3. **Draw Call 过多与材质碎片化 → 合批（Batching）与材质合并**：
   - 手工 BIM 导出 OBJ/FBX 时一根柱子一个材质、一根钢筋一个对象，几千个独立小模型合并同材质图元，减少渲染批次。
   - 海量重复构件（路灯、树木、窨井盖）用**实例化渲染（Instancing，`EXT_mesh_gpu_instancing` / Cesium 3D Tiles 1.0 `i3dm`）**，同一几何只传一次到 GPU，画一万次也只算一次模型开销。
4. **瓦片空间组织不合理 → 优化 3D Tiles 空间划分（四叉树/八叉树均衡与瓦片粒度）**：
   - 如果瓦片切得太小（一片只有几 KB 几百个面），在视野里会产生**几千个瓦片 HTTP 请求**（浏览器同一域名并发连接数限制 HTTP/1.1 下只有 6 个，请求排队延迟高），且 Draw Call 爆炸。
   - 如果瓦片切得太大（一片瓦几十 MB 覆盖半个区），会出现「为了看一栋楼，必须把周围两公里的一大块模型全下载下来」的过度加载浪费。
   - **合理策略**：根据模型密度让空间细分树均匀平衡，单个瓦片压缩后大小控制在**几十 KB ～ 几 MB 之间**（经验参考值 200KB～2MB），层级 LOD 合理设置 `geometricError`。
5. **Mipmap 与贴图预生成**：glTF 启用贴图 Mipmap 生成（纹理金字塔），远景模型用低分辨率 mip 纹理避免远处闪烁摩尔纹和纹理采样缓存抖动，提升显卡采样效率。

## 大规模场景优化、预加载与离线部署 {#perf-offline}

### 大规模三维场景优化完整清单（性能八股核心）

当场景中有「全城 500 平方公里倾斜摄影 + 30 万个 POI + 1 万条管网 + 100 路视频/轨迹」时，按下面四个层面系统优化：

**A. 3D Tiles 加载与调度参数调优（不改模型文件，前端调参见效最快）**
- `maximumScreenSpaceError`：根据业务场景调到 16～32（模型精细度允许时调大立刻减少瓦片请求与面数）。
- `cacheBytes` 与 `maximumCacheOverflowBytes`（Cesium 新版本参数，旧版为 `maximumMemoryUsage`）：控制瓦片 GPU/内存缓存池预算大小（例如 `cacheBytes: 512 * 1024 * 1024` 即 512MB，`maximumCacheOverflowBytes: 1024 * 1024 * 1024` 允许临时超预算加载部分瓦片防加载抖动）。内存缓存太小，用户鼠标来回转一圈刚才卸载的瓦片又要重新下载（网络面板满屏重复请求同一个瓦片），调大缓存能显著缓解来回旋转时的反复加载卡顿。
- `skipLevelOfDetail: true`：跳跃 LOD 层级加载。不逐级从 LOD0、LOD1、LOD2...慢慢爬着加载，而是优先计算当前视角最需要的合适精度层级直接加载（牺牲一点点中间过渡但首屏成型快、总请求少）。
- `preferLeaves` / 动态裁剪非视野内资源：Cesium 内置视锥体剔除（Frustum Culling，不在相机视野里的瓦片不会渲染）与地平线遮挡剔除（Occlusion Culling，地球背面或山后面的瓦片不渲染，可开启 `cullWithChildrenBounds` 等选项，默认开启基础包围体剔除）。
- `cullRequestsWhileMoving: true`（相机快速移动/飞行时暂缓发送新瓦片网络请求，等相机停下来再集中加载精确视野瓦片）与 `foveatedScreenSpaceError`（视网膜中央凹渲染思想：视野中心区域用高精度瓦片加载，屏幕边缘余光区域适当放宽 SSE 用低精度瓦片，WebGL 瓦片计算量减少同时用户几乎无感！）。
- **分片与并行请求优化**：瓦片静态资源服务器开启 **HTTP/2**（多路复用一个连接并发传上百个小瓦片，告别浏览器同域名 6 连接排队瓶颈）和 **Gzip/Brotli 压缩传输**（tileset.json、.b3dm 内嵌 JSON、GLB 中未压缩部分经 Gzip 后传输体积大幅减少）以及 **Nginx 开启 `Expires` / `Cache-Control` 浏览器强缓存**（静态瓦片内容不变，设置 `max-age=86400` 让二次访问直接从浏览器本地缓存读不发请求）。

**B. 几何与业务标绘层（Entity/Primitive）优化**
- 前面讲过的：静态海量点线面用合并 `GeometryInstance` 的 `Primitive` 批量渲染，减少 Draw Call。
- 远处不可见的标绘对象设置 `distanceDisplayCondition`（如距离大于 5000 米时隐藏具体门牌标签和小模型，只显示区域聚合图标），既防止 3 公里外密密麻麻的标签重叠成一团看不清，又省掉这几万个标签的渲染计算。
- 海量标签/POI 点在低层级做**聚合（Clustering）**：Cesium 提供 `LabelCollection` 配合 `EntityCluster`（对 `billboard` 和 `label` 设置 `cluster` 参数 `enabled: true, pixelRange: 40, minimumClusterSize: 3` 即可自动把距离小于 40 像素内的多个标绘聚合为一个带数字的圆形聚合点，放大时自动散开，零额外算法代码，极其好用）。

**C. 光影、特效与渲染管线减负**
- 关闭不需要的后处理效果、关闭不需要的实时阴影（`shadows` 阴影贴图要额外渲染一遍场景深度，开销大，非强需求不开启全局实时阴影）、降低抗锯齿多重采样参数（MSAA `scene.msaaSamples` 默认 4，降为 2 可换帧率，或关闭 MSAA 用 FXAA）。
- 开启按需渲染（**Request Render Mode，`requestRenderMode: true`**）：如果场景是静态的（没有正在播放的轨迹动画、没有水流/火焰 shader 动画），开启后 Cesium 只在场景数据或相机变化时才渲染帧，静止不动时 CPU/GPU 占用降到接近 0%（风扇狂转问题解决），电池和低端办公电脑体验极佳。注意开了 `requestRenderMode` 后如果手动修改了某些不触发事件的对象属性，需要手动调 `scene.requestRender()` 通知刷新一帧。

**D. 资源预加载策略（首屏与漫游体验优化）**
1. **首屏核心资源预加载**：不要进页面就把 500 平方公里所有瓦片都加载——根据项目默认初始相机 `flyTo` 的位置和角度，先预拉根瓦片和前 2～3 级关键粗模瓦片（可通过在相机初始化定位完成后让场景先静止稳定渲染一两秒完成初始视野瓦片请求，或后端预热）。
2. **闲时预取相邻区域瓦片（预加载用户下一步可能要去的区域）**：监听相机运动结束事件 `camera.moveEnd`，或利用 `requestIdleCallback`（浏览器空闲时段回调）在低优先级预热下一层级或常用跳转区域的几块核心瓦片（例如把该瓦片 URL 放入隐藏 `<link rel="prefetch">` 或用 `fetch` 预下载暖浏览器缓存，这样用户点击跳转时直接从 HTTP 缓存秒出，不占主线程渲染预算）。
3. **按需预加载（沿轨迹预加载）**：做无人机航线漫游时，沿飞行路径前方提前若干秒的位置计算视野 bbox 预拉前方瓦片，避免飞过去才开始下载导致画面白模/卡顿。
4. **合理使用缓存参数**：对于固定范围项目，设置 `loadSiblings: true`（加载当前瓦片时顺带加载它的兄弟瓦片，如果用户平移镜头到旁边兄弟瓦片已就绪避免卡顿，但注意带宽压力大时关掉）。

### 离线部署（内网/涉密环境）完整方案

政务、自然资源、军工、电力等行业项目**严禁外网连接**（生产内网与互联网物理隔离），Cesium 默认配置是跑不通的。一套完整的内网离线方案包含以下五块拼图：

1. **Cesium 前端静态资源本地化**：
   - 从 npm 包 `node_modules/cesium/Build/Cesium` 目录中，完整复制四个子目录：`Assets/`（星空纹理、默认字体、水印图标等）、`Widgets/`（默认控件 CSS 和 SVG 图标）、`Workers/`（解析几何/Draco 解码的 Web Worker JS 文件，**少拷 Workers 会导致模型、地形、解码直接报错且控制台难查**）、`ThirdParty/`（第三方库如部分压缩/视频解码 wasm 依赖）。
   - 配置全局变量 `window.CESIUM_BASE_URL = '/cesium-static/'`（指向你放置上述四个目录的服务器根路径前缀），用 Vite 插件或构建拷贝脚本把这四个目录打进 `dist`。
   - 如果使用 **Draco 或 Meshopt 或 KTX2 压缩模型**，对应 wasm 解码器文件在 `Workers` 或 `ThirdParty` 里需确认齐全（Cesium 现代版本已把大部分解码器放在 Workers/ThirdParty 中）。
2. **关闭一切外网请求（最关键！）**：
   - **关闭默认 Ion 底图与地形**：初始化 `Viewer` 时传 `baseLayer`（自定义离线影像 ImageryProvider）和不使用默认 Cesium World Terrain（传 `EllipsoidTerrainProvider` 或自己内网的地形 url），不用 `Ion.defaultAccessToken` 相关服务。
   - 关闭或本地化内置 UI 依赖外网的服务：`geocoder: false`（默认 Bing 搜索去外网）、`baseLayerPicker: false`（默认底图选择器预览图来自外网）。
   - 自定义版权水印 Logo：`creditDisplay` 或自定义 `Credit` 指向本地图片（Cesium 开源免费使用，Apache 2.0 许可证允许闭源商业使用但需保留版权声明，按要求保留版权信息指向本地静态资源即可）。
3. **离线影像底图（Imagery）**：内网存放预切好的 XYZ/TMS 影像瓦片目录（`{z}/{x}/{y}.png` 或 JPEG），用 **Nginx 直接托管静态目录**（Nginx 发静态图片性能极高，单台机器轻松支撑几百 QPS 瓦片请求），或放到对象存储 MinIO 里内网访问。如果离线切片太大（TB 级全国影像），可存为 **MBTiles（SQLite 数据库文件单文件存储所有瓦片）** 或打包为紧凑目录，用一个轻量服务读取返回图片（减轻海量小文件操作系统 inode 压力和文件查找开销，海量瓦片在 Windows 文件系统下几千万个 `.png` 文件复制和杀毒扫描会慢到怀疑人生，MBTiles 单文件能极大缓解这个工程痛点）。
4. **离线高程地形（Terrain）**：CTB 切好的 quantized-mesh 目录（`layer.json` + 各层级 `.terrain` 文件）由 Nginx 静态托管，配置 `CesiumTerrainProvider.fromUrl('http://内网地址/terrain/')`。注意 Nginx 要为 `.terrain`、`.glb` 等二进制文件设置合适的 gzip 策略（如果 `.terrain` 本身已经 zlib 压缩过，不要重复开 gzip 导致 Content-Encoding 冲突）。
5. **离线三维模型（3D Tiles）与字体**：
   - `tileset.json` 和同目录的 `.b3dm` / `.glb` / `.json` / `.subtree` 文件放在 Nginx 同一虚拟主机下，注意 Nginx 设置跨域头（如果和前端不同端口）以及正确的 MIME 类型（`.json` → `application/json`，`.wasm` → `application/wasm`）。**`application/wasm` MIME 类型必须配置正确**，否则现代浏览器用 `WebAssembly.instantiateStreaming` 流式编译 Draco 解码器时因 MIME 不对报错退回慢速 ArrayBuffer 编译或直接失败。
   - 确保所有业务数据（GeoJSON 边界、气象数据、POI 属性、地图注记字体）都存在内网自己的服务器上，连字体文件、图标库都不引用公网 CDN。

## 面试回答综合示范：「Cesium 常见性能问题及如何排查？」

按「**现象 → 定位工具与指标 → 根因 → 对应解决方案**」四步结构化排查，四类典型问题对照如下（更底层的定量分析方法见 [CPU 与 GPU 瓶颈定量分析](/gis/web-spatial-perf#cpu-vs-gpu-profiling)）：

1. **首屏加载慢、白屏十几秒** → 打开浏览器 F12 Network 面板看瓦片请求瀑布图 → 发现首屏一次性请求了上千个瓦片或某个 `.b3dm` 瓦片单个就 50MB（说明瓦片切太碎或单个瓦片太大）以及 `tileset.json` 文件有 80MB（说明 3D Tiles 1.0 树节点全量枚举 JSON 过大） → 处理：换用 3D Tiles 1.1 隐式瓦片或精简 `tileset.json`（裁剪外部 JSON）、瓦片做 Draco/KTX2 轻量化、前端开启 `skipLevelOfDetail: true`、提高初始层级 `maximumScreenSpaceError`、服务器上 HTTP/2 与 Gzip 和 Nginx 缓存。
2. **转动视角或拉近时帧率掉到个位数（卡顿）** → F12 Performance 面板录制 5 秒看帧耗时、右下角看 Cesium 帧率与渲染统计（或 `scene.debugShowFramesPerSecond = true`） → 区分是 **CPU 瓶颈**（火焰图里大量时间在 `Entity` 更新或 `CallbackProperty` 每帧重建几何、JS 垃圾回收 GC 卡顿）还是 **GPU/显存瓶颈**（Draw Call 次数几千次、贴图尺寸超大导致显存占满触发硬盘交换、三角面片数超过千万） → 处理：如果是 CPU 侧把 Entity 合并为 Primitive 批处理或清理 `CallbackProperty`；如果是 GPU 侧做纹理 KTX2 压缩降分辨率、模型减面、设置 `distanceDisplayCondition` 隐藏远处小对象、调大 `maximumScreenSpaceError` 减少加载精细瓦片。
3. **鼠标来回平移缩放时模型反复消失又出现/网络请求重复刷同一批瓦片** → 看 Network 里同一个 URL 重复请求多次 → 根因是瓦片缓存池上限设得太小，瓦片刚离开视野就被销毁淘汰了，回来又得重新加载 → 处理：调大 `cacheBytes` 和 `maximumCacheOverflowBytes` 内存缓存预算 + 开启 Nginx 静态资源浏览器 HTTP 强缓存（避免重复走服务器下载）。
4. **点位或模型位置偏移、高度悬浮或钻地** → 检查坐标系定义：数据是经纬度（EPSG:4326）被当成了投影米制或局部偏移，还是模型本身的建模原点在几何中心（导致模型一半埋进地下）以及没有给模型底部加地形起伏跟随或贴地处理（模型放在山地，周围地高它低被地形掩埋，需要抬高 `height` 或用 `HeightReference` / `clampToGround` 贴合地表）。

相关题目精练见 [Cesium、3D Tiles 与性能优化八股](/interview/gis-cesium/cesium-interview)。
