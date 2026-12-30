---
title: 新型三维空间数据：3DGS 高斯泼溅、COPC 点云、I3S 与时空动态数据
updated: '2026-12-30'
description: 3D Gaussian Splatting 数学原理与 KHR_gaussian_splatting / SPZ 压缩、CesiumJS 1.148 接入与 CustomShader、COPC/LAZ 八叉树流式加载、激光分类强度渲染与 EDL、I3S/SLPK 与 3D Tiles 对比、CZML 时间动态与地下管线接入。
---

# 新型三维空间数据：3DGS 高斯泼溅、COPC 点云、I3S 与时空动态数据

前置阅读：[倾斜摄影三维重建与 OSGB/OBJ/PLY/LAS](/gis/cesium-advanced#reconstruction)、[3D Tiles 规范与轻量化](/gis/cesium-advanced#lightweight)、[材质与视觉特效](/gis/cesium-core#material-effect)。

截至 **2026 年 12 月**，CesiumJS 最新发布版本为 **1.148.1**（2026-12-04 发布），正式支持高斯泼溅 tileset 的 `CustomShader`；三维空间数据的格局已经从「倾斜摄影 Mesh + LAS 点云」演变为 **摄影测量 Mesh、激光点云、3DGS 高斯泼溅、BIM 结构模型、时空动态流** 五类并存。

## 3D Gaussian Splatting（3DGS）原理与数学机制 {#gaussian-splatting-theory}

### 是什么：显式高斯图元 vs NeRF 隐式场

**3D Gaussian Splatting（3DGS，2023 年 SIGGRAPH 提出，2024～2026 年在实景三维与低空经济爆发）** 用成千上万个带有视角相关颜色的三维高斯椭球直接表示场景，替代传统三角网格或 NeRF 的隐式神经网络体。

| 对比维度 | 传统倾斜摄影 Mesh | NeRF（神经辐射场） | 3DGS（高斯泼溅） |
| --- | --- | --- | --- |
| 场景表示 | 显式三角面 + 2D 纹理贴图 | 隐式 MLP 神经网络（位置+视角 -> 密度 σ + 颜色 c） | **显式各向异性 3D 高斯椭球集合**（几百万～几亿个） |
| 渲染方式 | 光栅化（Rasterization） | 沿每条视线采样几十~几百个点做**体渲染积分**，极慢 | **Splatting 泼溅**：把 3D 高斯投影成 2D 椭圆后排序混合（纯光栅化思想） |
| 训练/重建耗时 | 空三 + 密集匹配 + 网格化数小时～数天 | 单场景训练数小时～数天 | 基于多视图 SfM 稀疏点云初始化，**10 分钟～1 小时级收敛**（视显卡规模） |
| 渲染帧率 | 高（网格轻量化后） | 原生 1～5 FPS（需 Instant-NGP 等加速） | 优化后可 **30～100+ FPS 实时渲染**，且透明/反光/植被细节远好于 Mesh |
| 弱项 | 玻璃/水面反光拉丝、植被糊成一团、细结构空洞 | 无法直接编辑单个几何元素、难以转标准 Mesh | **高斯无显式拓扑与边界表面**，量测、碰撞检测、单体化需额外约束；原始 PLY 体积大 |

### 单个 3D 高斯的四个核心属性

每个 3D 高斯不是一个点，而是一团三维概率密度椭球：

1. **位置 μ（Position）**：三维均值向量 `(x, y, z)`，椭球中心。
2. **协方差 Σ（Covariance）**：描述椭球的三维朝向和三个轴的半径尺度。为保证任意旋转缩放后仍是合法协方差矩阵（对称正定），工程上不直接存 3×3 矩阵，而分解为**旋转四元数 q（转旋转矩阵 R）+ 缩放向量 s（对角矩阵 S）**：

   ```text
   Σ = R · S · S^T · R^T     （协方差矩阵）
   3D 高斯分布函数 G(x) = exp( -1/2 · (x - μ)^T · Σ^(-1) · (x - μ) )
   ```
   初始化时各向同性（小球），训练中通过「自适应密度控制（Adaptive Density Control）」对梯度大的高斯做**分裂（Clone/Split）**增加细节，对半透明冗余高斯做**剪枝（Prune）**控制总数。

3. **不透明度 α（Opacity）**：0～1 之间的标量，代表视线穿过该高斯中心的吸收概率。
4. **球谐系数 SH（Spherical Harmonics）**：**视角相关颜色**的基底展开系数。普通 RGB 从哪个方向看都一样；SH 把颜色表示成视角方向 `d` 的多项式基函数加权和（常用 0～3 阶，3 阶有 16 个系数 × RGB 3 通道 = 48 个浮点数/高斯）。这使得高光、金属反光、镜面视角变化能被逼真还原，代价是属性数据量巨大。

### Splatting 渲染流程（为什么快）

```text
3D 高斯 (μ, Σ, α, SH)
   │ ① 世界 -> 相机坐标变换（仿射变换下高斯仍是高斯：μ' = W·μ, Σ' = W·Σ·W^T）
   ▼
相机空间 3D 高斯
   │ ② 透视投影（雅可比矩阵 J 局部一阶泰勒展开近似非线性透视）
   │    Σ_2D = J · Σ' · J^T （取左上角 2×2 子矩阵 -> 屏幕上的 2D 椭圆）
   ▼
2D 椭圆（Splat） + SH 按当前相机方向求值出当前 RGB
   │ ③ 按深度从前到后排序（按屏幕 Tile 16×16 分块排序减少混合范围）
   ▼
Alpha Blending 合成颜色：C = Σ ( α_i · G_2D_i(x) · T_i ) · c_i
   其中透射率 T_i = Π_{j=1}^{i-1} (1 - α_j · G_2D_j(x))   （前面越不透明，后面贡献越小）
```
3DGS 的 Splatting **不需要像 NeRF 那样每像素发射光线查询 MLP**，每个高斯只覆盖屏幕上一个小椭圆区域，现代 GPU 用 Compute Shader 分块（Tile-based）排序后做并行混合，因此能达到实时帧率。

## KHR_gaussian_splatting 与 SPZ 压缩标准 {#gaussian-formats-spz}

原始 3DGS 训练产物是 `.ply` 文件（几百 MB～数 GB，SH 浮点数未压缩，坐标语义混乱），无法直接用于 Web 三维引擎。2025～2026 年形成了两层标准封装：

### 1. glTF 扩展 `KHR_gaussian_splatting`

Khronos 推出的正式 glTF 扩展，用 **glTF `POINTS`（点图元）** 的原语承载高斯属性，从而可以直接装进 **3D Tiles 1.1 的 glTF 瓦片**里，复用 3D Tiles 的空间四叉树/八叉树、LOD、包围体剔除与流式调度。

```text
3D Tiles 1.1 tileset.json (空间树 / geometricError / boundingVolume)
   └── 叶子瓦片 content: content.glb (glTF 2.0)
        └── primitive.mode = 0 (POINTS)
             attributes:
               POSITION           -> 高斯中心 μ
               _ROTATION / 对应语义 -> 四元数旋转 R
               _SCALE             -> 椭球缩放 S
               _OPACITY           -> 不透明度 α
               _SH_COEFS_0..n / COLOR_0 -> 球谐系数与基础颜色
             extensionsUsed: ["KHR_gaussian_splatting"]
```
扩展让工具链可以统一把高斯数据当「带特殊顶点属性的点云」处理，同时通过 tileset 树做空间分块，避免一次性加载整城几亿个高斯。

### 2. 压缩扩展 `KHR_gaussian_splatting_compression_spz_2`（SPZ v2）

SPZ 是 **Niantic** 开源的高效高斯压缩格式（`.spz`），v2 版本核心思想是**有损量化 + 空间局部性重排 + Gzip/NGSP 熵压缩**：
- **位置**：定点数量化（通常 24bit 或按包围盒精度定点编码）替代 float32。
- **四元数**：利用单位四元数 `w >= 0` 对称性，最小三分量编码或 3×8bit/10bit 量化（丢掉一个分量符号可恢复）。
- **缩放与不透明度**：对数域编码后用 8bit 量化。
- **球谐系数**：高阶 SH 只保留低阶或降精度到 5～8bit（人眼对高阶颜色扰动不敏感）。
- 整体再经 **Gzip（.spz）或 NGSP 容器**压缩，最终体积通常只有原始 PLY 的 **1/10 甚至 1/15**。

CesiumJS 自 **2026 年 3 月起支持 `KHR_gaussian_splatting` 与 SPZ 压缩（`KHR_gaussian_splatting_compression_spz_2`）**，支持加载 3D Tiles 高斯泼溅数据集；**CesiumJS 1.148 起进一步支持对高斯泼溅 tileset 使用 `CustomShader`**（此前只能整 tileset 调样式，现在可自定义着色逻辑）。

## CesiumJS 接入 3DGS 实战与 CustomShader 高亮 {#cesium-3dgs-integration}

### 加载高斯泼溅 tileset（CesiumJS 1.148）

与加载倾斜摄影 3D Tiles 完全一致：高斯 tileset 的入口仍然是标准 `tileset.json`（内部瓦片为带 `KHR_gaussian_splatting` 的 glTF），因此相机定位、SSE、缓存池全部复用。

```javascript
import * as Cesium from 'cesium'

async function loadGaussianScene(viewer) {
  // 1. 加载高斯泼溅 3D Tiles 数据集（Cesium ion 或自部署静态 tileset.json 均可）
  const tileset = await Cesium.Cesium3DTileset.fromUrl(
    'https://your-server.com/datasets/hangzhou-3dgs/tileset.json',
    {
      // 高斯泼溅没有像三角形网格那样的精确几何边界，适当调大 SSE 可减少远处细碎噪点加载
      maximumScreenSpaceError: 8,
      // 高斯泼溅每瓦片属性多，显存预算要给足，避免快速旋转时反复换入换出引发闪烁
      cacheBytes: 1024 * 1024 * 1024,
      maximumCacheOverflowBytes: 512 * 1024 * 1024,
    }
  )
  viewer.scene.primitives.add(tileset)
  await viewer.zoomTo(tileset)
  return tileset
}
```

### 用 CustomShader 给高斯泼溅做选中高亮 / 分类染色（1.148 新能力）

```javascript
function attachGaussianHighlight(tileset, selectedRegionCenter, radiusMeters) {
  // CustomShader 对高斯泼溅图元生效：在片元阶段按世界坐标距离混合目标颜色
  tileset.customShader = new Cesium.CustomShader({
    uniforms: {
      u_selectedCenter: {
        type: Cesium.UniformType.VEC3,
        value: selectedRegionCenter, // Cartesian3 世界坐标中心
      },
      u_radius: {
        type: Cesium.UniformType.FLOAT,
        value: radiusMeters,
      },
      u_highlightColor: {
        type: Cesium.UniformType.VEC3,
        value: new Cesium.Cartesian3(0.1, 0.85, 1.0),
      },
    },
    fragmentShaderText: `
      void fragmentMain(FragmentInput fsInput, inout FragmentOutput fsOutput) {
        // fsInput.attributes.positionEC 为视坐标位置；也可使用 positionWC（视版本支持）
        // 这里按视空间或纹理亮度做高对比强调示例：提亮偏亮像素区域
        float lum = dot(fsOutput.color.rgb, vec3(0.299, 0.587, 0.114));
        vec3 tint = mix(fsOutput.color.rgb, u_highlightColor, 0.45 * smoothstep(0.5, 0.9, lum));
        fsOutput.color = vec4(tint, fsOutput.color.a);
      }
    `,
  })
}

// 清除着色器恢复默认
function clearGaussianShader(tileset) {
  if (tileset.customShader) {
    tileset.customShader.destroy()
    tileset.customShader = undefined
  }
}
```

**3DGS 工程落地四大坑（必掌握）**：
1. **遮挡深度（Depth Buffer）混合问题**：高斯泼溅的 Alpha Blending 是半透明混合，与周围不透明 Mesh/3D Tiles 建筑或地形叠放时，若高斯没有正确写入/测试深度缓冲，会出现「地下室的模型透过地面上的高斯树丛显示出来」或「两个高斯 tileset 交界互相穿插错误」。工程方案：城市级场景**高斯泼溅负责精细近景片区，大场景地形与远景建筑仍用 3D Tiles Mesh**，二者划定空间边界避免重叠混叠。
2. **地理配准（Georeferencing）**：3DGS 训练在 COLMAP/SfM 相机局部坐标系（Y 轴向下、尺度任意），必须转换为真实 ECEF 或 ENU 坐标。做法：在训练前对 SfM 稀疏点云施加已知控制点（GCP）相似变换（Sim(3)：7 参数旋转 + 平移 + **统一尺度缩放**），或在导出 3D Tiles 时把 `transform` 矩阵（ENU 局部坐标 -> ECEF）写到根节点，注意四元数旋转需做共轭转置变换 `q' = T_q * q`（详见 [模型与地理坐标转换](/gis/cesium-advanced#model-transform)）。
3. **裁剪与单体化困难**：高斯没有三角形封闭面，「删掉某栋楼的高斯」只能靠**空间包围盒/球域删除高斯中心落在范围内的图元**（工具预处理删点）或 CustomShader 片元 `discard`。楼体切割边界不如 Mesh 锐利，且删掉楼后会露出原本被遮挡的「空气」背景。
4. **量测精度与碰撞**：不能直接对 3DGS 点云做精确面积/体积/法向量计算；专业测绘场景应**同时保留一份 DEM/Mesh 几何层用于空间量测**，3DGS 作为高保真视觉表皮叠加。

## COPC 与激光点云八叉树流式加载 {#copc-pointcloud}

### 从 LAS/LAZ 到 COPC：为什么传统点云切片重

- **LAS / LAZ**：LAS 1.4 原始二进制（每点 20～34 字节：坐标整型偏移 + 强度 + 回波号 + 分类码 + GPS 时间等），LAZ 是无损压缩（laszip），**但普通 LAS/LAZ 内部点按时间/航带顺序排列，没有空间索引**。要渲染视野内一小块点云，必须下载全文件或全扫描。
- **EPT（Entwine Point Tile）**：早期开源点云流式格式，每个节点存 `.laz` 文件加八叉树 `hierarchy.json`。
- **COPC（Cloud Optimized Point Cloud）**：**本身就是标准的 LAZ 1.4 文件**，但在文件内部将点按**八叉树（Octree）体素块**重新组织，并在 LAZ VLR（可变长记录）头部嵌入两个二进制索引：
  - **EBE（Extra Bytes / Chunk Table 分页表）**：记录每个八叉树节点对应的数据页偏移与字节范围。
  - **空间与属性索引（VLR 中的 Spatial / Attribute index）**：支持按 `classification`、强度等过滤的页级跳过。

COPC 最大工程价值：**不需要切片成几千个碎文件，单文件通过 HTTP Range 请求就能像 COG（Cloud Optimized GeoTIFF）一样流式浏览 TB 级点云**。部署在 S3/OSS/Nginx（支持 Range）上，前端或 Cesium 转换器只拉取当前视野八叉树节点对应的 LAZ chunk（几十 KB～几 MB）。

```bash
# PDAL 管道：从原始 LAS 生成标准 COPC（LAZ 1.4），按分类保留地面点并清洗噪点
pdal pipeline copc-pipeline.json
```
```json
{
  "pipeline": [
    "survey_raw.las",
    { "type": "filters.outlier", "method": "statistical", "mean_k": 16, "multiplier": 2.0 },
    { "type": "filters.expression", "expression": "Classification == 2 || Classification == 6 || Classification == 1 || Classification == 3 || Classification == 5" },
    { "type": "filters.sort", "order": "X" },
    {
      "type": "writers.copc",
      "filename": "survey.copc.laz",
      "forward": "all",
      "vlr": true,
      "extra_dims": "all"
    }
  ]
}
```

### 点云八叉树组织与 LOD 密度控制

八叉树（Octree）把三维空间递归八等分（X、Y、Z 各二分），每个非空子空间最多 8 个子节点。根节点包围整个测区（如 10km×10km×1km），第 `d` 层节点边长约为根边长的 `1/2^d`。

- **与 3D Tiles 的关系**：Cesium 中点云流式加载的主流形式仍是把点云预处理为 3D Tiles（1.0 `pnts` 或 1.1 带点的 glTF）八叉树（`3DTILES_implicit_tiling` 的 `octree` 细分极适合点云）。叶节点存高密度原始点，父节点存按**体素网格降采样（Voxel Downsampling）**或泊松盘抽稀的稀疏代表点，`refine` 设为 **`ADD`**（加性细化）：父节点稀疏点保留，子节点细分后**补充**更密的点，从而无论离远看轮廓还是拉近看细节，屏幕上的点密度始终维持在像素级均匀，不会出现拉远看到亿级重叠点卡死、拉近看光秃秃的情况。
- **体素大小计算**：节点体素尺寸 ≈ 节点对角线长度 / 每轴目标点数（例如每节点约 5～10 万个点）。

### 点分类、强度渲染与 EDL（Eye Dome Lighting）

激光点云三大核心视觉属性：
- **Classification（分类码）**：ASPPRS 标准编码——`1` 未分类、`2` 地面（Ground）、`3/4/5` 低/中/高植被、`6` 建筑物（Building）、`7` 噪声点、`9` 水体、`17` 桥梁、`18` 高压线。Cesium 中 `Cesium3DTileStyle` 可按点属性 `Classification` 条件着色：
  ```javascript
  tileset.style = new Cesium.Cesium3DTileStyle({
    color: {
      conditions: [
        ['${Classification} === 2', 'color("#d2b48c")'], // 地面棕
        ['${Classification} === 6', 'color("#38bdf8")'], // 建筑蓝
        ['${Classification} >= 3 && ${Classification} <= 5', 'color("#22c55e")'], // 植被绿
        ['true', 'color("#cbd5e1")']
      ]
    }
  })
  ```
  （若 3D Tiles 1.1 元数据类属性名不同，如 `classification`，按 `metadata` 字段名调整。）
- **Intensity（强度）**：激光脉冲返回回波信号强弱，反映表面反射率（柏油路暗、标线漆亮、植被与土壤中等）。归一化后渲染成灰度图，能在没有 RGB 真彩的情况下清晰看出道路标线和车道边界。
- **EDL（Eye Dome Lighting，视点圆环照明）**：解决「几十万个点密密麻麻重叠在一起没有立体感」的核心后处理技术。
  - 原理：利用深度缓冲（Depth Buffer），对每个屏幕像素比较其周围邻域像素的**对数深度差**；深度突变处（即物体轮廓边缘）给屏幕空间法线算一个倾斜照明权重，在轮廓边缘压暗、凸起面提亮，无需知道点云真实三角网格就能显现出清晰的结构轮廓、墙角与管壁。
  - 实现：Cesium 自定义 `PostProcessStage` 编写 GLSL 片元着色器采样 `czm_globeDepthTexture`（或点云深度纹理），做邻域深度差算子（拉普拉斯/SSAO 简化版），对点云可视化效果提升立竿见影。

## I3S / SLPK 与 3D Tiles 格式对比 {#i3s-slpk}

### 是什么

- **I3S（Indexed 3D Scene Layer）**：由 **Esri** 主导并捐赠给 OGC 的三维场景服务规范（OGC 19-012），分为：
  - **3D Object Scene Layer**：三维模型对象（建筑单体、管线构件），可带属性与纹理。
  - **Integrated Mesh Scene Layer**：集成网格（倾斜摄影 Mesh，类似非结构化大三角网）。
  - **Point / Point Cloud Scene Layer**：点符号与点云图层。
  - **Elevation / Building Scene Layer**：地形与建筑 BIM 楼层图层。
- **SLPK（Scene Layer Package）**：I3S 的**离线文件包交付格式**，本质是一个**压缩归档文件（内部采用 IndexedDB 风格的 LevelDB / VTPK 式键值块或目录索引结构，Cesium/开源工具用 slpk 解析器读取）**，里面按节点（nodepages）存压缩后的二进制几何、纹理与属性。Esri SceneView / ArcGIS Pro 可直接打开 SLPK；Web 端不直接用 SceneView 时，一般通过 **GeoScene / ArcGIS Enterprise Scene Service（REST 服务返回 I3S 二进制节点）** 加载，或用开源转换器（如 `i3s-to-3dtiles` / CesiumLab / 自研 Python 解包脚本）把 SLPK 转成 3D Tiles。

### I3S 与 3D Tiles 工程对比表

| 对比维度 | 3D Tiles（1.0 / 1.1 / 2.0 演进） | I3S / SLPK |
| --- | --- | --- |
| 主导生态 | **Cesium 生态**、互联网 Web3D、开源社区（CesiumJS、MapLibre 插件、deck.gl） | **Esri ArcGIS 生态**（ArcGIS Pro、SceneView JS API、ArcGIS Enterprise） |
| 底层瓦片模型 | 1.0 b3dm/pnts/i3dm；**1.1 原生 glTF 2.0**，天然兼容 Draco/KTX2/Meshopt/glTF 材质扩展 | 自有二进制节点格式（geometry + 材质 + 属性 blob），早期也支持纹理压缩 |
| 瓦片树描述 | `tileset.json`（外部 JSON / 1.1 隐式细分 `.subtree` 二进制可用性位流） | 场景服务根 JSON（3DSceneLayer）+ `nodepages`（二进制分页存储节点树元数据）+ `nodes` 几何页 |
| 属性与元数据 | `EXT_structural_metadata`（1.1）/ 1.0 `3DTILES_metadata`，面向属性表查询与批量筛选 | 原生要素属性表（Feature Service 属性关联），ArcGIS 图层语义成熟 |
| 获取方式 | HTTP GET 静态文件（任何 Nginx/OSS 托管即可，无需专用服务）或 Cesium ion | ArcGIS Scene Layer REST 服务（动态返回节点二进制页）或离线 SLPK 包 |
| Cesium 直接加载 | 原生支持 | CesiumJS 核心**不原生直接解析 I3S REST/SLPK**，需先转 3D Tiles（注意属性字段、法线方向与坐标系转换验证） |

互操作避坑：把 SLPK 转 3D Tiles 时，重点检查三项——**① 纹理 UV 与法线翻转**（部分旧转换器会把模型转成黑面或背面剔除镂空）；**② 纹理格式转换**（SLPK 里常见 JPEG/PNG 也可为 WebP，转出后统一转 KTX2 可大幅省显存）；**③ 属性表完整迁移**（检查转换后构件业务 ID 字段是否保留为 `EXT_structural_metadata` 属性列，否则后续点击查询不到业务属性）。

## 时间动态数据：CZML、采样属性与动态 3D Tiles {#temporal-dynamic-3d}

### CZML 与 SampledPositionProperty 插值

**CZML** 是 Cesium 制定的 JSON 时序场景描述格式，一条轨迹数据包含时间轴 `interval`（ISO8601 时间段 `开始/结束`）和一组采样值 `[时间偏移秒, x, y, z, 时间偏移秒, x, y, z, ...]`。

Cesium 时间动态核心三件套：`JulianDate`（高精度儒略日，避免 JS Date 毫秒精度与系统时区问题）、`JulianDate` 时钟 `viewer.clock`（`shouldAnimate`、`multiplier` 倍速、`currentTime`）、以及**时间采样属性（SampledProperty）**。

```javascript
import * as Cesium from 'cesium'

// 1. 构造一个带插值采样的运动实体（飞机/船舶/车辆轨迹回放）
const start = Cesium.JulianDate.fromIso8601('2026-12-30T08:00:00Z')
const positions = new Cesium.SampledPositionProperty(
  Cesium.ReferenceFrame.FIXED // 固定在地固系（随地球自转基准），另有 INERTIAL 惯性系用于航天器轨道
)

// 添加采样点：(时间, 位置 Cartesian3)。真实数据建议 1~10 秒一个点，内插由 Cesium 完成
positions.addSample(start, Cesium.Cartesian3.fromDegrees(116.40, 39.90, 8000))
positions.addSample(
  Cesium.JulianDate.addSeconds(start, 60, new Cesium.JulianDate()),
  Cesium.Cartesian3.fromDegrees(116.45, 39.95, 8500)
)
positions.addSample(
  Cesium.JulianDate.addSeconds(start, 120, new Cesium.JulianDate()),
  Cesium.Cartesian3.fromDegrees(116.52, 39.98, 9000)
)

// 设置拉格朗日/埃尔米特插值器与阶数：默认线性插值拐点生硬，飞机转弯要用 Hermite 5 阶平滑
positions.setInterpolationOptions({
  interpolationDegree: 5,
  interpolationAlgorithm: Cesium.HermitePolynomialApproximation
})

const trackEntity = viewer.entities.add({
  position: positions,
  // availability 限定实体只在有效时间区间内存在，区间外自动隐藏，避免堆叠旧实体
  availability: new Cesium.TimeIntervalCollection([
    new Cesium.TimeInterval({ start, stop: Cesium.JulianDate.addSeconds(start, 120, new Cesium.JulianDate()) })
  ]),
  model: { uri: '/models/aircraft.glb', minimumPixelSize: 48 },
  path: {
    resolution: 5, // 路径线采样间隔（秒）
    material: new Cesium.PolylineGlowMaterialProperty({ glowPower: 0.2, color: Cesium.Color.CYAN }),
    width: 3,
    leadTime: 0,   // 不显示未来路径
    trailTime: 60  // 只保留过去 60 秒的尾迹（拖尾效果核心参数！）
  }
})

viewer.clock.currentTime = start
viewer.clock.multiplier = 10
viewer.clock.shouldAnimate = true
```

**时间区间（Interval）与采样原理细节**：
- `SampledProperty` 内部维护按 `JulianDate` 排序的时间点数组，查找当前时刻位置时用**二分查找 O(log n)** 定位所在区间 `[t_i, t_{i+1}]`，再做多项式插值。
- **外推限制**：默认当 `currentTime` 超出 `firstTime` 或 `lastTime` 时，`getValue` 返回 `undefined`（实体消失）；若希望停止在终点位置，可设置外推类型 `setExtrapolationType(ExtrapolationType.HOLD)`（或分别设置 `forwardExtrapolationType` / `backwardExtrapolationType`）。
- **Interval 分段属性**：除了属性自带的时间采样点，`TimeIntervalCollection` 还能描述离散属性在不同区间的取值（例如前 30 分钟颜色为绿、后 30 分钟故障告警变红），同一属性区间优先级互不冲突。

### 4D / 时间动态 3D Tiles

静态 3D Tiles 解决「空间哪块加载哪块」，但数字孪生需要**随时间变化的三维场景**（施工进度模拟第 30 天到第 300 天的楼体生长、城市内涝淹没演进、建筑立面拆改历史版本）。

3D Tiles 2.0 演进方向之一正是**时间动态 3D Tiles（Temporal 3D Tiles）**思路，工程上有两种实现路线：
1. **瓦片级时间可用性（Tileset 元数据时间区间）**：给瓦片或内容关联 `availability` 时间区间（如施工阶段 A 构件只在 `T1~T2` 有效，B 构件在 `T2~T4` 有效），在遍历瓦片树时把当前 `viewer.clock.currentTime` 纳入调度条件，时间未到或已过期的瓦片不加载/隐藏——天然支持卸载不可见时段数据，内存占用最优。
2. **内容内 morph / 顶点属性或属性表时间序列**：单瓦片内容不变，通过 `EXT_structural_metadata` 存储构件的 `build_time`、`demolish_time` 字段，前端用 `Cesium3DTileStyle` 的 `show` 表达式结合从时钟读取的时间变量（或每帧更新 style 条件 / CustomShader uniform）控制显示隐藏。

工程建议：构件级施工模拟（几千～几万构件）直接采用路线 2 + **预计算时间阶段分组**（把同一施工阶段构件归入独立分组/子瓦片），切换进度条时只切换分组 `show`，性能远好于每帧修改几万个 Entity 或瓦片 style。

## 地下空间与三维管线数据接入 {#underground-pipeline}

地下空间（地铁、综合管廊、给排水、燃气、电力通信管网）的特殊难点是**「看不到」与「精度打架」**。

### 数据模型与接入管线

1. **业务建模格式**：二维 GIS 管线表（管点 `Point` 含管径、埋深、材质、压力；管线 `LineString` 含起止高程）→ 通过**参数化放样**（FME、CityEngine、Python `pyproj`+自定义放样脚本、BIM 软件）沿中心线生成圆管/方沟三角网，在管点处生成弯头、三通、四通连接件 → 导出 **glTF（带 `EXT_structural_metadata` 业务属性）或 3D Tiles**。
2. **材质与流向表达**：管网按介质分色（给水蓝、污水褐、雨水青、燃气黄、电力红、通信绿）；用 CustomShader 在管壁 UV 或模型坐标方向做流动纹理/箭头动画表示介质流向，运行时按压力/流量告警修改颜色。
3. **地下可视化的三大交互**：
   - **地表透明度调节 / 开挖面**：将地球或地表影像层半透明（`imageryLayer.alpha = 0.3`），或者使用 **3D Tiles / 模型裁剪平面（`ClippingPlaneCollection`）** 切出一个矩形槽揭开地表土层（见 [模型变换与空间裁剪](/gis/cesium-advanced#model-transform)）。
   - **深度偏移与深度测试关闭**：地下管线在倾斜摄影地形或粗糙 DEM 下，容易因为地形起伏误差「一部分露在地表、一部分埋在地里」。在 `Model` 或 `Primitive` 材质/渲染状态中关闭深度测试（`depthTest.enabled = false`）或做**地下模式渲染通道**，让地下管线始终可见；开启深度测试但配合地形开挖才是精确物理表达。
   - **管井剖面与碰撞分析**：精确碰撞检测（管线与管线净距校核）不在 Cesium 渲染端做，而把管线中心线和高程数据交给后端 PostGIS（`ST_3DClosestPoint` / `ST_3DDistance`）或 BIM 引擎计算，前端只负责高亮冲突管段。

相关进阶题目见题库挂载页 [三维前沿数据、3DGS 与 BIM 工程](/interview/gis-cesium/gis-3d-frontier)。
