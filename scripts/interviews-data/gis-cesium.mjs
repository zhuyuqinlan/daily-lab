/**
 * GIS / Cesium 面试八股源数据（手工精编）
 * 通过 `node scripts/sync-interviews.mjs` 生成 docs/.vitepress/data/interviews/*.json
 */

const cesiumDocs = {
  basics: { text: 'GIS 基础：坐标系、数据模型与 OGC', link: '/gis/fundamentals' },
  tools: { text: 'GIS 工具链：QGIS、GDAL、GeoServer 与 PostGIS', link: '/gis/tools-data' },
  core: { text: 'Cesium 核心架构与渲染交互', link: '/gis/cesium-core' },
  advanced: { text: '3D GIS 进阶：3D Tiles、轻量化与性能优化', link: '/gis/cesium-advanced' }
}

const gisBasicsQuestions = [
  {
    id: 'gis-basics-01',
    question: '什么是 GIS？地理坐标系和投影坐标系有什么区别？WGS84、CGCS2000 和 Web Mercator（EPSG:3857）分别是什么关系？',
    tags: ['GIS基础', '坐标系', '投影'],
    difficulty: '高频',
    relatedPointIds: ['gis-concepts', 'gis-coordinate-projection'],
    relatedDocs: [{ text: '阅读：GIS 基础 - 坐标系与投影', link: '/gis/fundamentals#projection' }],
    answer: `### 参考答案

**GIS（地理信息系统）** 是对地理空间数据进行采集、存储、管理、分析、表达与发布的系统。与普通信息系统最大的不同在于：每个地理对象同时包含**空间位置（几何图形）**、**属性信息**（业务字段）和**空间参考**（坐标系/投影信息）。

**地理坐标系与投影坐标系的区别**：
- **地理坐标系（GCS）**：描述点在地球椭球面上的角度位置，坐标是**经纬度（经度 λ，纬度 φ）**，单位是**度**。例如 WGS84（EPSG:4326）、CGCS2000（EPSG:4490）。
- **投影坐标系（PCS）**：通过数学投影方法把椭球面经纬度映射到二维平面上，坐标是平面直角坐标 **(X, Y)**，单位是**米**。例如 Web Mercator（EPSG:3857）、高斯-克吕格分带坐标系。
- 核心差异：平面距离、面积量算应该在合适的投影坐标系（米制）中进行；直接在经纬度上算勾股定理得到的是“度”差，不同纬度下 1° 经度的实际距离不同（赤道约 111.32 km，纬度 60° 处只有约一半）。

**三者关系**：
- **WGS84（EPSG:4326）**：美国 GPS 采用的全球地心大地坐标系，椭球长半轴 6378137 m。
- **CGCS2000（EPSG:4490）**：中国 2008 年启用的 2000 国家大地坐标系，也是地心坐标系，与 WGS84 椭球参数极其接近（长半轴同为 6378137 m，扁率仅第 9 位小数有微小差异）。民用精度（厘米～分米级）下两者经纬度差异极小，一般可视化叠加可直接混用，但高精度测绘要考虑大地基准和板块运动历元差异。
- **Web Mercator（EPSG:3857）**：**它不是地理坐标系，而是投影坐标系！** 它把 WGS84 经纬度投影到平面（把地球近似为正球体半径 R=6378137 m，按墨卡托公式展开），单位为米。它是互联网地图（瓦片金字塔）的事实标准。

### 原理剖析

为什么需要投影？因为地球是一个近似的旋转椭球体（不可展曲面），要在平面地图或电脑屏幕上显示就必须做投影变换。任何把球面映射到平面的投影都不可避免地产生**角度、面积或距离上的变形**，不可能三者都完全不变形。

Web Mercator 采用正球面墨卡托投影（圆柱切赤道展开），公式为：
- \`x = R · λ\`（λ 为弧度经度）
- \`y = R · ln(tan(π/4 + φ/2))\`（纬度越高 y 增长越快，两极趋向无穷，因此截断在 ±85.0511°）

它的优点是**等角（局部形状和方向不失真）**、经纬线正交平行、赤道处是正方形非常适合切成 \`2^z × 2^z\` 的方形瓦片。代价是**非等积**：纬度 φ 处面积放大倍数为 \`1 / cos²(φ)\`，所以格陵兰岛在 3857 底图上看着跟非洲差不多大（实际只有非洲约 1/14 面积）。在高纬度地区直接拿 3857 坐标算距离会明显偏大。

另外要注意 EPSG 编码（如 4326、3857、4490）是 EPSG 组织给空间参考系分配的唯一数字 ID（SRID），用于在数据库、GeoTIFF、GeoServer、Cesium 之间无歧义地标识坐标系。

### 代码示例

\`\`\`javascript
// 1. Web Mercator 3857 <-> WGS84 4326 常用精确换算（JS 实现）
const R = 6378137.0;

// 经纬度转 Web Mercator 平面米坐标
function lonLatToMercator(lon, lat) {
  const x = R * (lon * Math.PI / 180);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const y = R * Math.log(Math.tan(Math.PI / 4 + (clampedLat * Math.PI / 180) / 2));
  return [x, y];
}

// Web Mercator 平面米坐标转经纬度
function mercatorToLonLat(x, y) {
  const lon = (x / R) * 180 / Math.PI;
  const lat = (2 * Math.atan(Math.exp(y / R)) - Math.PI / 2) * 180 / Math.PI;
  return [lon, lat];
}

console.log(lonLatToMercator(114.305, 30.593)); // 约 [12725130.5, 3543456.2]
console.log(mercatorToLonLat(12725130.5, 3543456.2)); // 约 [114.305, 30.593]

// 2. 验证为什么不能在经纬度上直接算欧氏距离：经度1度在赤道和60度纬线的差距
console.log('赤道经度1度距离约 km:', (Math.PI * 6371 / 180).toFixed(2)); // 111.19
console.log('北纬60度经度1度距离约 km:', (Math.PI * 6371 * Math.cos(Math.PI / 3) / 180).toFixed(2)); // 55.60
\`\`\`
`
  },
  {
    id: 'gis-basics-02',
    question: '什么是 EPSG 编码？经纬度和平面坐标如何转换（如高斯克吕格分带、四参数/七参数与重投影）？实际开发中坐标转换用什么工具？',
    tags: ['EPSG', '坐标转换', '高斯克吕格', 'PROJ'],
    difficulty: '高频',
    relatedPointIds: ['gis-coord-transform', 'gis-coordinate-projection'],
    relatedDocs: [{ text: '阅读：经纬度与平面坐标转换实战', link: '/gis/fundamentals#coord-convert' }],
    answer: `### 参考答案

**EPSG 编码**：EPSG（European Petroleum Survey Group）组织为全球空间参考系统（大地基准、椭球、投影方式、单位、轴顺序等）建立的标准编码库（如 EPSG:4326 代表 WGS84 经纬度，EPSG:4490 代表 CGCS2000，EPSG:4547 代表 CGCS2000 3 度带 38 带中央经线 114°E）。一个 EPSG 编码唯一确定了一套坐标解释规则。

**经纬度与平面坐标转换的两类场景**：
1. **重投影（Reprojection）**：坐标数值从源坐标系按数学公式换算到目标坐标系（如 WGS84 经纬度转 Web Mercator 3857，或转高斯-克吕格投影米制坐标）。只需知道源和目标 CRS 定义即可精确计算。
2. **基准转换（Datum Transformation）**：不同椭球/基准之间的转换（如西安 80、北京 54 老数据转 CGCS2000）。由于两个椭球原点、朝向不同，需要**七参数模型（3 平移 + 3 旋转 + 1 尺度缩放）**或局部小区域的**四参数模型（2 平移 + 旋转角 + 尺度因子，类似平面相似变换）**先转换基准，再重投影。

**高斯克吕格分带**：把地球按经度差切成窄带投影（常见 6 度带用于中小比例尺地形图，3 度带用于城市工程测量），减小投影边缘长度变形。国内坐标常见 X（东）带 50 万假东偏移（有时前面还带两位带号，如 20 位坐标），Y（北）是距赤道的米数。

**常用工具**：前端 JS 用 **proj4js**；Python 用 **pyproj**（底层封装 C 库 PROJ）；批处理 GDAL 命令行 \`ogr2ogr -t_srs\` / \`gdalwarp -t_srs\`；数据库内 PostGIS 用 \`ST_Transform(geom, srid)\`。

### 原理剖析

为什么“改 .prj 文件”解决不了坐标偏移？
- 投影文件（.prj）只是**声明**“这些坐标数字本来是什么坐标系”，不会修改坐标数字本身。
- 正确流程是：源数据本来是什么坐标系，就用源 CRS 去读（\`-s_srs\`）→ 根据源 CRS 和目标 CRS 的参数解算新坐标值 → 写入目标 CRS 元数据（\`-t_srs\`）。如果 .prj 标错了，第一步坐标解释就错了，重投影结果也会跟着错。

四参数（局部相似变换）公式为二维平面小范围仿射变换：
\`X' = a·X - b·Y + Tx\`，\`Y' = b·X + a·Y + Ty\`（其中 \`a = k·cosθ, b = k·sinθ\`，k 为尺度因子，θ 为旋转角，Tx/Ty 为平移量），需要至少 2 组已知公共点对（最好 3 组以上用最小二乘法平差）求解参数，适合把城市独立坐标系（独立施工平面网）转到 CGCS2000。

PROJ 6+ 库和 GDAL 3+ 默认遵循 EPSG 官方坐标轴顺序（例如 EPSG:4326 在官方定义里轴顺序是 **纬度在前，经度在后**），而 Web 开发和 GeoJSON 习惯是经度在前（lon, lat）。因此写代码必须显式开启传统 XY 顺序（如 \`always_xy=True\`），否则 x、y 颠倒导致坐标飞到完全错误的位置。

### 代码示例

\`\`\`bash
# 1. 命令行 GDAL 重投影与基准转换（OSGeo4W Shell 或 Linux 下执行）
# 查看源数据坐标系信息
ogrinfo -so -al parcels.shp

# 将源数据 EPSG:4490 重投影到 CGCS2000 三度带 38 带 EPSG:4547
ogr2ogr -f GeoJSON -s_srs EPSG:4490 -t_srs EPSG:4547 parcels_4547.geojson parcels.shp

# 若源数据 .prj 丢失但已知它是 Web Mercator 3857，则用 -s_srs 声明源坐标系再转换
ogr2ogr -f "ESRI Shapefile" -s_srs EPSG:3857 -t_srs EPSG:4326 out_4326.shp input_missing_prj.shp
\`\`\`

\`\`\`python
# 2. Python pyproj 转换经纬度到 Web Mercator 与高斯克吕格投影
from pyproj import Transformer

# always_xy=True 强制输入为 (经度lon, 纬度lat)，避免 PROJ 轴顺序陷阱
to_3857 = Transformer.from_crs("EPSG:4326", "EPSG:3857", always_xy=True)
x, y = to_3857.transform(114.305, 30.593)
print(f"3857 坐标: x={x:.2f}, y={y:.2f}")

# 转高斯克吕格 3 度带（中央经线 114 度，假东 500km，EPSG:4547）
to_gk = Transformer.from_crs("EPSG:4326", "EPSG:4547", always_xy=True)
gx, gy = to_gk.transform(114.305, 30.593)
print(f"4547 高斯平面坐标: 东坐标X={gx:.2f}, 北坐标Y={gy:.2f}")
\`\`\`
`
  },
  {
    id: 'gis-basics-03',
    question: 'GeoJSON 的数据结构是什么？Point、LineString、Polygon 的坐标数组怎么组织？MultiPolygon 或带洞多边形长什么样？',
    tags: ['GeoJSON', '数据格式', 'RFC7946'],
    difficulty: '基础',
    relatedPointIds: ['gis-vector-raster', 'gis-concepts'],
    relatedDocs: [{ text: '阅读：GeoJSON 规范细节', link: '/gis/fundamentals#data-models' }],
    answer: `### 参考答案

**GeoJSON** 是基于 JSON 格式存储地理空间数据和属性的开放标准（RFC 7946）。核心结构有两种：
- **Feature（要素）**：包含 \`"type": "Feature"\`、\`geometry\`（几何对象，描述“在哪”）和 \`properties\`（键值对属性对象，描述“是什么/业务属性”）三要素，以及可选的 \`id\`。
- **FeatureCollection（要素集合）**：包含 \`"type": "FeatureCollection"\` 和一个 \`features\` 数组，每个元素是一个 Feature，用来打包一批地理要素。

**几何类型与坐标数组嵌套规则**（坐标顺序统一为 **[经度, 纬度]**，即 \`[lng, lat]\`，不是纬度在前）：
- \`Point\`：一维数组 \`[lng, lat]\`（可带第三维高程 \`[lng, lat, h]\`）
- \`LineString\`：二维数组，元素是点坐标 \`[[lng1, lat1], [lng2, lat2], ...]\`
- \`Polygon\`：三维数组（数组里是**环 rings**）：
  - **第 0 个元素是外环（外边界）**，后续元素是**内环（多边形内部的洞）**；
  - **每个环必须闭合**：环的第一个点和最后一个点的坐标必须完全相同；
  - 外环推荐逆时针，内环推荐顺时针（右手定则）。
- **MultiPoint / MultiLineString / MultiPolygon**：分别是在对应单几何基础上再包一层数组。MultiPolygon 是四层数组（多边形集合 → 单个多边形 → 环列表 → 坐标点）。

### 原理剖析

为什么面试喜欢考 GeoJSON 的坐标嵌套？因为前端 GIS 开发遇到“后端给的 GeoJSON 前端画不出来/渲染成奇怪三角形”90% 是坐标层级或环闭合出了问题。记住口诀：**“点是一串数，线是点串，面是环串（首环外、后环洞、环要首尾同），多多就是再套一层”**。

另外要清楚 GeoJSON 的坐标参考与性能边界：
- RFC 7946 规定 GeoJSON 默认且唯一支持的坐标系是 **WGS84 地理坐标系（经纬度度数）**，旧版里的 \`"crs"\` 字段已被废弃（在标准 GeoJSON 里写 \`"crs": {"type":"name","properties":{"name":"EPSG:3857"}}\` 并不是标准推荐做法，最好先把坐标转成经纬度再输出）。如果你把投影坐标米值（如 \`12725000\`）直接塞进 GeoJSON 经纬度位置而不先转 4326，Cesium/OpenLayers 读出来会认为经度是一千二百万度，直接飞到太空或丢弃渲染。
- 生产限制：GeoJSON 文本冗长，10 万条复杂多边形 JSON 体积几十 MB，解析与渲染都慢。大数据量场景改用**矢量切片 MVT（PBF 二进制格式）**，小中量业务交互（几千个图斑内）用 GeoJSON 最方便。

### 代码示例

\`\`\`json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "id": "poi_001",
      "properties": { "name": "光谷广场", "category": "商圈" },
      "geometry": {
        "type": "Point",
        "coordinates": [114.397428, 30.509347]
      }
    },
    {
      "type": "Feature",
      "id": "poly_hole_01",
      "properties": { "name": "带内湖的公园面" },
      "geometry": {
        "type": "Polygon",
        "coordinates": [
          [
            [114.30, 30.50],
            [114.34, 30.50],
            [114.34, 30.53],
            [114.30, 30.53],
            [114.30, 30.50]
          ],
          [
            [114.31, 30.51],
            [114.32, 30.51],
            [114.32, 30.52],
            [114.31, 30.52],
            [114.31, 30.51]
          ]
        ]
      }
    }
  ]
}
\`\`\`

\`\`\`javascript
// 用代码快速检查 Polygon 是否闭合（排错工具函数）
function isRingClosed(ring) {
  if (!Array.isArray(ring) || ring.length < 4) return false;
  const first = ring[0], last = ring[ring.length - 1];
  return first[0] === last[0] && first[1] === last[1];
}
// 检查一个 FeatureCollection 中所有 Polygon 的外环闭合情况
function validateGeoJSON(fc) {
  const issues = [];
  fc.features.forEach((f, idx) => {
    if (f.geometry?.type === 'Polygon' && !isRingClosed(f.geometry.coordinates[0])) {
      issues.push(\`第 \${idx} 个要素外环未闭合\`);
    }
  });
  return issues;
}
\`\`\`
`
  },
  {
    id: 'gis-basics-04',
    question: 'WMS、WFS、WMTS、XYZ、TMS 有什么区别？在实际项目中该如何选择？TMS 和 XYZ 瓦片的 Y 坐标有什么不同？',
    tags: ['OGC', 'WMS', 'WFS', 'WMTS', '瓦片'],
    difficulty: '高频',
    relatedPointIds: ['gis-ogc-services'],
    relatedDocs: [{ text: '阅读：OGC 五大服务与瓦片协议详解', link: '/gis/fundamentals#ogc' }],
    answer: `### 参考答案

一句话记忆：**WFS 给矢量数据，WMS 给服务端现画的大图，WMTS/XYZ/TMS 给预切（或缓存）的小瓦片**。

| 服务 | 返回内容 | 核心参数 / 形式 | 特点与交互能力 |
| --- | --- | --- | --- |
| **WMS**（Web Map Service） | 服务端动态渲染的**地图图片**（PNG/JPG） | \`GetMap\`：\`BBOX\`（当前视野范围）、\`WIDTH\`、\`HEIGHT\`、\`LAYERS\`、\`FORMAT\` | 样式服务端定，改样式方便；缓存难命中；支持 \`GetFeatureInfo\` 点查属性；不支持前端改单个要素样式 |
| **WFS**（Web Feature Service） | **矢量要素数据**（默认 GML，也可输出 GeoJSON） | \`GetFeature\`：\`typeName\`、\`CQL_FILTER\`、\`maxFeatures\` | 返回原始几何坐标和属性，**样式完全由前端控制**，支持前端编辑（WFS-T 支持增删改）；大数据量传输慢 |
| **WMTS**（Web Map Tile Service） | 标准金字塔**瓦片图片** | 按固定矩阵集 TileMatrixSet 请求 \`{TileMatrix}/{TileCol}/{TileRow}\` | OGC 正式瓦片标准，支持预生成缓存，出图快、并发高 |
| **XYZ**（Slippy Tiles） | 金字塔瓦片图片（事实互联网标准） | URL \`/{z}/{x}/{y}.png\` | 最简单通用，静态 HTTP 就能发布，**原点在左上角，Y 向下递增** |
| **TMS**（Tile Map Service） | 金字塔瓦片图片（OSGeo 规范） | URL \`/{z}/{x}/{y}.png\` + \`tilemapresource.xml\` | **原点在左下角，Y 向上递增**（和 XYZ 上下相反） |

**场景选择**：只看底图或专题图展示 → WMTS / XYZ；要在前端悬停高亮某条道路、自定义配色、编辑几何 → WFS（或海量场景用 MVT 矢量瓦片）；需要在不同系统间快速共享同风格的动态专题图（不想要前端写样式）→ WMS（注意加 \`transparent=true&format=image/png\` 透明背景叠加）。

**TMS 与 XYZ 换算**：同一级别 z 下，\`y_TMS = 2^z - 1 - y_XYZ\`。这是最常见的“瓦片上下颠倒/加载位置错误”的原因。

### 原理剖析

WMS 和 WMTS 的本质差异在**渲染发生在什么时候、以什么粒度渲染**：
- WMS 是“按请求实时制图”：每个客户端窗口尺寸、比例尺、中心点都可能不同，服务端收到 BBOX 后去数据库查询该范围内的矢量要素、按 SLD 样式渲染成一张 Width×Height 的图片返回。如果 100 个人在不同位置拖动地图，会产生 100 张不同的图，缓存命中率低，GeoServer 服务器 CPU 压力很大。
- WMTS / XYZ 是“金字塔预切片”：提前把全球按固定级别 z（0 到 22）切成固定像素大小（256×256）的标准格子。客户端只需要算出自己视野覆盖了哪几个格子 \`(x, y)\`，直接去 CDN 或静态服务器拿这几块小图片拼起来显示。**把动态制图 CPU 计算转化为了静态文件 IO 和网络分发**，因此能轻松应对高并发，也便于做纯离线内网部署。
- WFS 则是纯数据接口（类似 REST API），把几何和属性 JSON 交给客户端后，前端通过 WebGL/Canvas 自己绘制，因此可以做平滑的选中高亮、过滤和动态交互，代价是网络传输坐标文本量大、复杂几何绘制消耗浏览器性能。

WMTS 还有专门的 \`GetCapabilities\` 请求返回一份 XML 元数据文档，告诉客户端这个服务有哪些图层、瓦片矩阵集范围（左上角经纬度或投影范围、矩阵宽高、分辨率列表）与瓦片 URL 模板，客户端解析 XML 后自动拼接请求。Cesium/OpenLayers 都支持用 WMTS Capabilities 初始化图层。

### 代码示例

\`\`\`javascript
// Cesium 中加载 XYZ 瓦片与 TMS 瓦片（处理 Y 轴颠倒问题）对比
import * as Cesium from 'cesium';

// 1. 标准 XYZ 瓦片源（例如 OSM 或离线切好的 xyz 目录）
const xyzProvider = new Cesium.UrlTemplateImageryProvider({
  url: 'http://localhost:8081/tiles/{z}/{x}/{y}.png',
  maximumLevel: 18
});
viewer.imageryLayers.addImageryProvider(xyzProvider);

// 2. 如果瓦片目录是用默认 gdal2tiles.py 切出来的 TMS 规则（左下角为原点，Y 向上递增），
// 直接用上面 XYZ 模板会上下颠倒，两种修正办法：
// 方法一：TMS 模板标签 {y} 替换为自定义 tmsY 标签转换
const tmsUrlProvider = new Cesium.UrlTemplateImageryProvider({
  url: 'http://localhost:8081/tms/{z}/{x}/{tmsY}.png',
  customTags: {
    tmsY: (provider, x, y, level) => Math.pow(2, level) - y - 1
  }
});

// 3. 拼接 WMS 动态透明叠加图层
const wmsProvider = new Cesium.WebMapServiceImageryProvider({
  url: 'http://localhost:8080/geoserver/ydc/wms',
  layers: 'ydc:roads',
  parameters: {
    service: 'WMS',
    version: '1.1.1',
    request: 'GetMap',
    format: 'image/png',
    transparent: true // 必须开启透明背景，否则不透明图片挡住底下影像
  }
});
viewer.imageryLayers.add(new Cesium.ImageryLayer(wmsProvider, { alpha: 0.8 }));
\`\`\`
`
  },
  {
    id: 'gis-basics-05',
    question: '栅格数据和矢量数据有什么区别？GeoTIFF 和 Shapefile 的内部结构是什么？坐标系标错或经纬度顺序反了会出现什么现象？',
    tags: ['矢量数据', '栅格数据', 'GeoTIFF', 'Shapefile'],
    difficulty: '基础',
    relatedPointIds: ['gis-vector-raster'],
    relatedDocs: [{ text: '阅读：矢量与栅格数据模型', link: '/gis/fundamentals#data-models' }],
    answer: `### 参考答案

**栅格数据（Raster）与矢量数据（Vector）的区别**：
- **表达方式**：矢量用几何坐标（点、线、面）表达**离散地物**；栅格用规则的**像元矩阵（行列网格值）**表达连续空间分布。
- **典型数据**：矢量如行政区划面、道路中心线、POI 点位；栅格如卫星影像、航空正射影像（DOM）、数字高程模型（DEM）、遥感地表分类图。
- **特性对比**：矢量缩放边界清晰不失真、数据量较小、擅长拓扑与空间关系查询（相交/包含/缓冲区）；栅格放大会看到马赛克、数据量大（需切片压缩）、擅长连续场计算（坡度坡向、高程分析）与遥感图像处理。

**GeoTIFF 结构**：在标准 TIFF 图像格式基础上，通过 TIFF Tags 嵌入地理空间元数据：
- **地理变换参数（GeoTransform / ModelTransformation）**：通常是 6 个参数 \`(originX, pixelWidth, 旋转X, originY, 旋转Y, pixelHeight)\`，决定第几行第几列像元对应地图上哪个地理坐标（注意第 6 个参数 \`pixelHeight\` 通常是负数，因为图像行号从上往下递增而地理 Y 坐标从下往上递增）；
- **坐标系定义**（投影 WKT / EPSG 编码）、**波段信息**（如 RGB 三波段或单波段高程 DEM）与 **NoData 空值标记**。

**Shapefile 结构**：一组同名不同后缀文件组成的格式集合，缺一不可的核心三件套：
- \`.shp\`：存储几何形状坐标；
- \`.shx\`：存储几何记录的偏移索引（决定几何位置快速查找）；
- \`.dbf\`：dBase 数据库表存储属性字段（字段名最多 10 字符易截断中文、老版本编码不友好易乱码）；
- \`.prj\`：坐标系投影定义（WKT 字符串）。

### 原理剖析

GeoTIFF 的仿射变换六参数如何把行列号 \`(col, row)\` 换算成平面坐标 \`(X, Y)\`：
\`X = GT[0] + col * GT[1] + row * GT[2]\`
\`Y = GT[3] + col * GT[4] + row * GT[5]\`
如果影像没有旋转，\`GT[2] = 0\`、\`GT[4] = 0\`，公式就退化成简单的原点偏移加步长（\`X = 左上角X + col * 像元宽\`，\`Y = 左上角Y - row * 像元高绝对值\`）。理解这个公式后，做栅格像素坐标到经纬度的转换、提取 DEM 某点高程就非常清晰。

Shapefile 常见的四个工程坑：
1. 只发一个 \`.shp\` 给别人 → 打不开或属性全丢；
2. 中文属性值或列名乱码 → \`.dbf\` 默认编码与系统区域设置冲突（常需 \`.cpg\` 文件指定 \`UTF-8\`，或改存储为 GeoPackage / GeoJSON）；
3. 列名被截断 → dBase 规范字段名长度上限是 10 个字节/字符，超过部分会被强行截断，多个前缀相同的字段名会撞名；
4. 图层整体位置偏移几十米～上千米 → 数据本身是中国火星坐标（GCJ-02）或西安 80 参心坐标系，被当成 WGS84/CGCS2000 直接加载了。

### 代码示例

\`\`\`bash
# 1. 查看 GeoTIFF 元数据与 Shapefile 元数据（含仿射变换参数 Origin/Pixel Size）
gdalinfo dem.tif | head -40
# 输出示例关注：
# Origin = (114000000.000, 33000000.000)  <- GT[0], GT[3]
# Pixel Size = (30.000, -30.000)          <- GT[1], GT[5] (30米分辨率)

ogrinfo -so -al roads.shp
# 查看 Layer SRS WKT、Feature Count、Extent、字段类型
\`\`\`

\`\`\`javascript
// 2. GeoJSON 数据正确加载前检查：判断坐标数值到底是经纬度还是投影米坐标
function guessCrsByCoordinateRange(x, y) {
  // 经度范围 [-180, 180]，纬度范围 [-90, 90]（反向则 x 在 [-90,90], y 在 [-180,180] 说明经纬写反了）
  if (Math.abs(x) <= 180 && Math.abs(y) <= 90) {
    return '可能是 EPSG:4326 经纬度 (lon, lat)，顺序合理';
  }
  if (Math.abs(y) <= 180 && Math.abs(x) <= 90) {
    return '坐标疑似颠倒（纬度在前经度在后），需要交换 x/y 顺序！';
  }
  if (Math.abs(x) < 20037508.34 && Math.abs(y) < 20037508.34) {
    return '数值范围符合 Web Mercator EPSG:3857（米），不能直接当经纬度塞进 GeoJSON！需先转 EPSG:4326';
  }
  return '可能是高斯克吕格地方投影坐标（X 含带号或假东偏移），需确认带号与中央经线';
}
console.log(guessCrsByCoordinateRange(39000000, 3350000)); // 3度带东坐标（带38前缀等）
\`\`\`
`
  },
  {
    id: 'gis-basics-06',
    question: 'PostGIS 空间查询的原理是什么？geometry 和 geography 有什么区别？为什么做了 ST_Intersects 有时还是很慢？',
    tags: ['PostGIS', '空间查询', 'GiST', 'geometry'],
    difficulty: '进阶',
    relatedPointIds: ['gis-postgis', 'postgresql-basics'],
    relatedDocs: [{ text: '阅读：PostGIS 空间查询与索引优化', link: '/gis/tools-data#postgis' }],
    answer: `### 参考答案

PostGIS 是 PostgreSQL 的空间扩展，它的空间查询核心是**两阶段过滤（粗筛 + 精筛）+ R-Tree（GiST 索引）**：
1. **第一阶段：外包矩形粗筛（MBR Filter）**。每个几何对象都有最小外接矩形（MBR）。空间索引（PostGIS 用 GiST 索引组织 R 树）只存这些矩形框的层次包围关系。查询时先用 \`&&\` 操作符（判断两个外包矩形是否重叠）通过空间索引快速排除 99% 肯定不相交的无关数据，得到少量候选几何体。
2. **第二阶段：精确几何判断（Exact Geometry Check）**。只对粗筛出来的候选几何体执行精确的空间关系算法（如精确判断点是否真的在多边形边界内，考虑凹多边形、内环洞等复杂形状）。

**\`geometry\` 与 \`geography\` 类型区别**：
- \`geometry\` 基于**笛卡尔平面坐标系**计算，支持的空间函数最多、速度快；距离和面积的单位取决于该 SRID 的单位——在 \`geometry(Point, 4326)\` 上直接 \`ST_Distance\` 算出的单位是**度（°）**而不是米！
- \`geography\` 基于**地球椭球面（固定 SRID=4326）**计算，\`ST_Distance\` 返回单位固定为**米（m）**，面积返回平方米（自动考虑地球曲率），适合全球/大范围精确测距，但支持的空间函数相对 geometry 少一些。

**为什么 ST_Intersects 有时很慢（面试加分回答）**：
1. 表上**没建 GiST 空间索引**；
2. 查询条件里对几何列**套了坐标转换或函数**（如 \`ST_Intersects(ST_Transform(geom, 3857), ...)\`），导致原生 \`geom\` 列的 GiST 索引无法匹配（需要对转换后的列建函数索引，或先用原 SRID 的外包框 \`&&\` 条件预筛）；
3. 查询范围太大返回了表中大部分数据（比如全国范围查全国数据），优化器估算回表成本太高主动选择了全表顺序扫描 Seq Scan；
4. SRID 不一致导致隐式转换报错或全量转换比较；表统计信息过期未 ANALYZE。

### 原理剖析

**为什么不能直接用普通 B+ 树索引给经纬度建索引来查空间范围？**
普通 B+ 树是一维线性排序。给经度建一个索引、纬度建一个索引后，执行 \`lon BETWEEN x1 AND x2 AND lat BETWEEN y1 AND y2\`，PostgreSQL 最多只能高效利用一个索引过滤出一个经度长条带，然后在条带内逐行检查纬度。如果经度条带包含全国经度的 1%（约 10 万条），还是要过滤 10 万次。而 **R-Tree（通过 GiST 通用搜索树接口实现）** 在每个内部节点里存的是一组**二维最小外接矩形（MBR）**，搜索一个点时只沿着“包含该点的少数矩形分支”向下走，二维剪枝能力强得多。

**GiST 索引回表与 Recheck（复核）**：在 PostgreSQL 中 GiST 查询常出现在执行计划里 \`Bitmap Heap Scan -> Recheck Cond: (geom && envelope)\`。因为 PostgreSQL 的 Bitmap Index Scan 为了性能优先批量按页号抓取数据（减少随机磁盘 IO），抓出候选页后在 Heap 节点做一次 Recheck 条件精确检查。如果粗筛用了 \`&&\`，候选集已经很小，Recheck 成本非常低。

另外 PostGIS 提供了 \`ST_DWithin\` 做距离内检索（比 \`ST_Buffer\` + \`ST_Intersects\` 快得多），因为 \`ST_DWithin\` 内部就是自动用给定距离膨胀外包框后走 GiST 索引粗筛，再对候选对象算精确距离，不需要真的去构造多边形缓冲区。

### 代码示例

\`\`\`sql
-- 1. 建表（明确指定几何类型与 SRID 约束）与空间索引
CREATE TABLE buildings (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    geom geometry(Polygon, 4326) NOT NULL
);
CREATE INDEX idx_buildings_gist ON buildings USING GIST (geom);

-- 2. 查询某矩形范围内的建筑（显式 && 粗筛 + ST_Intersects 精筛，保证走索引）
EXPLAIN ANALYZE
SELECT id, name FROM buildings
WHERE geom && ST_MakeEnvelope(114.20, 30.45, 114.40, 30.65, 4326)
  AND ST_Intersects(geom, ST_MakeEnvelope(114.20, 30.45, 114.40, 30.65, 4326));
-- 期望看到执行计划包含：Bitmap Index Scan on idx_buildings_gist

-- 3. 查询某坐标 3000 米范围内的建筑并按米距离排序
-- 用 geography 确保距离单位是米；如需更充分利用原 GiST 索引，可配合一个略大的度数外框先用 && 过滤
WITH center AS (
    SELECT ST_SetSRID(ST_MakePoint(114.305, 30.593), 4326) AS pt
)
SELECT b.id, b.name,
       ST_Distance(b.geom::geography, c.pt::geography) AS dist_m
FROM buildings b, center c
WHERE ST_DWithin(b.geom::geography, c.pt::geography, 3000)
  AND b.geom && ST_Buffer(c.pt, 0.05)  -- 0.05度约5公里余量，先用 geometry GiST 框住候选集
ORDER BY dist_m ASC
LIMIT 50;

-- 4. 注意：geometry 4326 下直接 ST_Distance 单位是“度”而不是米！
SELECT ST_Distance(ST_MakePoint(114, 30), ST_MakePoint(115, 30)); -- 结果是 1.0（1度），不是111公里
SELECT ST_Distance(ST_MakePoint(114, 30)::geography, ST_MakePoint(115, 30)::geography); -- 约 96488 米
\`\`\`
`
  },
  {
    id: 'gis-basics-07',
    question: '空间索引有哪些（R-Tree、Geohash、四叉树）？各自原理与适用场景是什么？',
    tags: ['空间索引', 'R-Tree', 'Geohash'],
    difficulty: '进阶',
    relatedPointIds: ['gis-spatial-index-analysis'],
    relatedDocs: [{ text: '阅读：空间索引与空间分析', link: '/gis/fundamentals#spatial-analysis' }],
    answer: `### 参考答案

空间索引的本质是**用空间位置相近性组织数据，快速缩小候选集，避免全表扫描**。主流有三类：

1. **R-Tree（及其变体 R*-Tree）**：
   - 原理：树形结构，叶子节点存空间对象（或其几何），非叶子节点存其子节点几何的**最小外接矩形（MBR）** 的并集包围框，父矩形包围子矩形。
   - 优点：适合任意形状的点线面几何、矩形区域查询（相交/包含）效率极高，且支持动态插入删除。PostGIS 的 GiST、GeoPackage/SQLite 的 RTree 模块都用它。
   - 缺点：对于**点数据**大量密集重叠时索引效率可能下降；对非矩形查询（如圆形范围）仍需外包矩形框先粗筛。

2. **Geohash（地理哈希）**：
   - 原理：对经度和纬度区间**反复交替二分**，把每次二分落在左半记 0 右半记 1，把二进制串按位交错穿插后转成 **Base32** 字符串（如 \`wx4g0e\`）。
   - 优点：**把二维坐标编码成了一维字符串**，字符串前缀越长代表共同祖先网格越深、位置越近（前缀匹配！）。可以直接用普通数据库字符串 B 树索引做范围查询，非常容易实现分布式缓存和“附近的人”搜索。
   - 缺点：网格边缘效应——两个点地理上很近（只差 1 米）但刚好在相邻格子的两侧边界上时，它们的 Geohash 前缀完全不同。解决办法是查询目标格时同时查询**周围相邻的 8 个格子**。

3. **四叉树（Quadtree）/ 八叉树（Octree）**：
   - 原理：把二维平面四等分，如果某个格子内要素数超过容量阈值就把该格继续四等分细分（空格子不细分，自适应密度）。三维对应八叉树。
   - 适用：非均匀分布的点云、游戏对象碰撞检测、3D Tiles 的空间细分索引、矢量瓦片切割。

### 原理剖析

**R-Tree 查询过程（找与查询框相交的所有多边形）**：
从根节点开始递归：当前节点的子项列表中，凡是 MBR 与查询框**相交**的子项才继续向下递归访问；MBR 不相交的子树整棵直接跳过（这就是空间剪枝）。直到到达叶子节点拿到真实几何，再对几何本身做一次精确相交判断（精判是因为 MBR 相交不代表凹多边形本身相交）。因此 R-Tree 性能高度依赖**MBR 之间重叠度尽量小**：如果节点矩形互相重叠太多，一次查询会走进多条分支（需要好的分裂算法，如 Greene's / R*-Tree 优化分裂最小化矩形重叠面积和周长）。

**Geohash 精度与网格尺寸对照（常用记忆）**：Geohash 字符串前几位对应的网格边长近似——6 位（如 \`wx4g0e\`）网格大小约 **±0.61km（约 1.2km×0.6km）**，7 位约 ±153 米，8 位约 ±38 米（一个街区/几栋楼的范围），9 位约 ±4.7 米，12 位约厘米级。做“附近 3 公里 POI”时，根据半径选择对应位数的 Geohash 中心格加周边 8 邻格去查字符串前缀（\`LIKE 'wx4g0e%'\`），就能直接命中 B 树索引，实现简单。

在三维空间（Cesium 3D Tiles、点云）里，四叉树扩展成八叉树（Octree，每次把立方体切成 8 个子立方体），比四叉树多了高度 Z 维度的细分，这样高空稀疏点云和地面密集建筑模型都能合理分层。

### 代码示例

\`\`\`javascript
// Geohash 编码核心实现（理解二分与交错拼接原理）
const BASE32 = '0123456789bcdefghjkmnpqrstuvwxyz';

function encodeGeohash(lng, lat, precision = 9) {
  let idx = 0, bit = 0, evenBit = true;
  let latMin = -90, latMax = 90, lonMin = -180, lonMax = 180;
  let geohash = '';

  while (geohash.length < precision) {
    if (evenBit) { // 偶数位先切经度（lng）
      const mid = (lonMin + lonMax) / 2;
      if (lng >= mid) { idx = (idx << 1) | 1; lonMin = mid; }
      else { idx = idx << 1; lonMax = mid; }
    } else {       // 奇数位切纬度（lat）
      const mid = (latMin + latMax) / 2;
      if (lat >= mid) { idx = (idx << 1) | 1; latMin = mid; }
      else { idx = idx << 1; latMax = mid; }
    }
    evenBit = !evenBit;
    if (++bit === 5) { // 每凑够 5 个二进制位映射一个 Base32 字符
      geohash += BASE32[idx];
      bit = 0; idx = 0;
    }
  }
  return geohash;
}

const hash = encodeGeohash(114.305, 30.593, 8);
console.log('Geohash:', hash); // 类似 wx9q...

// 演示“边界问题”：同一地点附近相差极小的经纬度可能跨越网格边界
// 所以范围查询必须同时查当前网格的相邻 8 邻格（简版提示：前缀截断为 precision-1 或用邻格算法）
\`\`\`
`
  },
  {
    id: 'gis-basics-08',
    question: '用 GeoServer 发布图层有哪些步骤？发布出来后前端加载慢或跨域失败怎么解决？WMS 和 WMTS 在 GeoServer 里有什么区别？',
    tags: ['GeoServer', '服务发布', 'GWC'],
    difficulty: '高频',
    relatedPointIds: ['gis-geoserver'],
    relatedDocs: [{ text: '阅读：GeoServer 服务发布与调优', link: '/gis/tools-data#geoserver' }],
    answer: `### 参考答案

GeoServer 发布图层的标准四步流程：
1. **创建工作区（Workspace）**：起一个逻辑命名空间（如 \`gis\`），对应 URI，隔离不同业务项目的图层。
2. **添加数据存储（Store）**：连接数据源。矢量数据推荐选 **PostGIS**（填数据库主机、端口、库名、账号、schema），小量测试可用 Shapefile 目录；栅格影像选 **GeoTIFF**。
3. **发布图层（Layer）**：在数据存储列表里点击对应表/文件的“发布”。在图层编辑页设置**坐标系声明**（如 EPSG:4326 或 EPSG:3857），点击 **“Compute from data” 计算原生边界**和 **“Generate” 生成 Lat/Lon 边界框**（必须点，否则范围为空加载不出来）。
4. **配置样式（Style）**：通过 SLD 样式定义点线面颜色、线宽、注记规则，预览图层效果。

**WMS 和 WMTS 在 GeoServer 里的区别**：
- GeoServer 的 **WMS 默认是实时动态出图**（根据每次请求的 BBOX 和像素宽高现渲染 PNG），每次拖动地图都向服务端请求新的大图，服务器 CPU 繁忙。
- GeoServer 集成了 **GeoWebCache（GWC）** 模块。通过 GWC 发布的 **WMTS 服务**会把渲染出来的瓦片按层级缓存到硬盘（\`data_dir/gwc-layers\`），或者提前批量切好瓦片（Seed 种子任务）。第二次请求同一瓦片直接读硬盘图片返回，不走制图渲染，速度快得多。

**加载慢或跨域失败的解决方案**：
- **跨域失败**：GeoServer 的 \`web.xml\` 里默认有 Jetty CORS Filter 配置但被注释掉了。开启它；**更推荐的做法是用 Nginx 把 GeoServer 反向代理到与前端相同域名下**（如 \`/geoserver/\` → \`http://127.0.0.1:8080/geoserver/\`），彻底避免跨域、统一做权限和缓存控制。
- **加载慢优化**：① 确认底层 PostGIS 表建了空间索引（\`CREATE INDEX ... USING GIST(geom)\`）；② 优先用 GWC 切片缓存（WMTS）而不是裸 WMS 动态出图；③ 图层数据量极大时设置图层最大渲染比例尺（Minimum/Maximum Scale Denominator），小比例尺（缩得很远）时隐藏细碎道路图层，减少单张图要素渲染量；④ 优化 SLD 样式（去掉复杂几何描边计算与不必要的文字避让），或预生成矢量切片（MVT）。

### 原理剖析

为什么“从数据库发布的图层比 Shapefile 快且稳”？GeoServer 连接 PostGIS 时，每次渲染地图或响应 WFS 查询，会把客户端传来的视野 BBOX 转换成带 \`&&\` 或 \`ST_Intersects\` 的 SQL 发给 PostgreSQL 执行。如果 PostGIS 表有 GiST 索引，PostgreSQL 只把落在当前屏幕范围内的几百个几何返回给 GeoServer；如果图层只有 Shapefile 或没有空间索引，GeoServer 可能要扫描文件/表大量记录再做内存过滤，全国图层在缩略图比例尺下渲染可能要几秒钟甚至超时。

GWC 切片目录的组织按瓦片矩阵集（GridSet）组织（例如 \`EPSG:3857\` 或 \`EPSG:4326\`）。WMTS 标准请求 URL 形式如：
\`.../geoserver/gwc/service/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=gis:roads&STYLE=&TILEMATRIXSET=EPSG:3857&TILEMATRIX=EPSG:3857:10&TILEROW=423&TILECOL=843\`
在代码里调试 WMTS 时，常见的一个坑是 \`TILEMATRIX\` 的名字（1.0.0 标准里带前缀如 \`EPSG:3857:10\` 而非单纯的数字 10，不同服务配置不同，最好请求 \`GetCapabilities\` 看 \`<TileMatrix>\` 的 Identifier 到底叫什么）。

### 代码示例

\`\`\`nginx
# Nginx 反向代理 GeoServer 统一解决跨域与隐藏端口（生产推荐）
location /geoserver/ {
    proxy_pass http://127.0.0.1:8080/geoserver/;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    # GeoServer 渲染大图超时时间适当放宽
    proxy_read_timeout 120s;
    client_max_body_size 100m;
}
\`\`\`

\`\`\`javascript
// 前端通过 Nginx 同源代理访问 GeoServer 的 WMTS 图层（带能力文档初始化）
import * as Cesium from 'cesium';

async function addGeoserverWMTS(viewer) {
  // 用 GeoWebCache 提供的 REST/WMTS 瓦片接口模板（simple 风格 {z}/{x}/{y} 也可直接 UrlTemplateImageryProvider 请求 GWC TMS 端点）
  // GWC 同时提供符合 TMS/XYZ 习惯的瓦片端点：
  const provider = new Cesium.UrlTemplateImageryProvider({
    url: '/geoserver/gwc/service/tms/1.0.0/gis:roads@EPSG:3857@png/{z}/{x}/{reverseY}.png',
    customTags: {
      reverseY: (p, x, y, level) => (Math.pow(2, level) - 1 - y)
    },
    maximumLevel: 18
  });
  viewer.imageryLayers.addImageryProvider(provider);
}
\`\`\`
`
  },
  {
    id: 'gis-basics-09',
    question: '空间分析里常见的空间关系（相交、包含、缓冲区、叠加分析）原理是什么？如何计算米制缓冲区和椭球面积？',
    tags: ['空间分析', '缓冲区', '叠加分析', 'DE-9IM'],
    difficulty: '进阶',
    relatedPointIds: ['gis-spatial-index-analysis', 'gis-vector-raster'],
    relatedDocs: [{ text: '阅读：空间索引与空间分析', link: '/gis/fundamentals#spatial-analysis' }],
    answer: `### 参考答案

常见空间分析操作：
- **空间关系判断**：相交（Intersects）、包含（Contains，A 包含 B）、在内部（Within，B 在 A 内，方向与 Contains 相反）、相接（Touches，边界接触但内部不重叠）、穿越（Crosses，如线穿过面）、重叠（Overlaps，同维度几何部分重合）。这些关系底层统一由 **DE-9IM（九交模型）** 定义。
- **缓冲区分析（Buffer）**：对几何点线面向外扩指定距离生成多边形（如河道两侧 100 米禁建区、站点周边 1 公里辐射圈）。
- **叠加分析（Overlay）**：两个图层几何运算——\`Union\`（合并全部区域）、\`Intersect\`（取重叠交集部分）、\`Difference\`（A 减去 B 的擦除差集）。

**米制缓冲与椭球面积计算注意点**：
- 在 EPSG:4326（度）坐标下，**不能直接写 \`ST_Buffer(geom, 1000)\`** 当 1000 米——它的单位是“度”，1000 度会把整个地球都包进去！
- 正确做法二选一：
  1. 先把几何投影到以**米为单位**的投影坐标系（如当地高斯投影 EPSG:4547 或 3857），执行 \`ST_Buffer\` 后再转回 4326；
  2. 或将 \`geometry\` 强转为 \`geography\` 类型再 \`ST_Buffer\`（PostGIS 会自动按椭球近似计算指定米数，返回 geography 再转回 geometry）。
- 面积计算同理：\`ST_Area(geom)\` 在 4326 下单位是**平方度**，只有投影到米制坐标下或强转 \`::geography\`（\`ST_Area(geom::geography)\`，单位平方米）才得到真实面积。

### 原理剖析

DE-9IM（Dimensionally Extended 9-Intersection Model，九交模型）把任何一个二维几何体拆成三个部分：**内部（Interior）、边界（Boundary）、外部（Exterior）**。两个几何体 A 和 B 组合，共有 \`3 × 3 = 9\` 对交集，每一对交集计算维度（-1 空集、0 点、1 线、2 面）填进一个 3×3 矩阵。比如：
- 点 A 在面 B 内（Within）：A 的内部与 B 的内部相交（非空），A 的内部与 B 的外部不相交（空集），用模式矩阵写就是 \`T*F**F***\`（F 表示 False 空交集）。
- ST_Within、ST_Contains 等函数底层就是调用 GEOS（C++ 几何引擎，PostGIS 的空间几何计算核心库）计算九交矩阵与模式字符串是否匹配。

**Buffer 的边界平滑与精度**：\`ST_Buffer(geom, radius, quad_segs)\` 第三个参数 \`quad_segs\` 控制用几段折线逼近 90° 圆弧（默认 8，即一个圆被近似为 32 边形）。值越大圆弧越圆滑但顶点数几何增长（分析慢、坐标数据膨胀）；做粗略统计用 4 或 8 就够，出图展示要求精度高可用 16。缓冲区距离为负值时（如 \`ST_Buffer(polygon, -10)\`）表示向内收缩（常用于多边形内缩裁剪或消除细小边角）。

### 代码示例

\`\`\`sql
-- 场景：查询距离指定河道 200 米以内的学校（河道存储为 LineString 4326）
-- 方法：河道 geography 按米缓冲 200 米后转回 geometry 再求相交
SELECT s.id, s.name
FROM schools s
WHERE EXISTS (
    SELECT 1 FROM rivers r
    WHERE r.name = '长江某支流'
      AND s.geom && ST_Buffer(r.geom, 0.005) -- 先用约 500 米余量的外包框走 GiST 空间索引！
      AND ST_Intersects(s.geom, ST_Buffer(r.geom::geography, 200)::geometry)
);

-- 场景：计算某建筑物占地真实面积（平方公里）和与行政区重叠的面积
SELECT b.name,
       ROUND((ST_Area(b.geom::geography) / 1000000.0)::numeric, 4) AS area_km2,
       ROUND((ST_Area(ST_Intersection(b.geom, d.geom)::geography) / 1000000.0)::numeric, 4) AS overlap_km2
FROM buildings b
JOIN districts d ON d.name = '洪山区' AND ST_Intersects(b.geom, d.geom);

-- 空间关系验证：验证一个城市商圈面是否被某行政区包含
SELECT ST_Contains(d.geom, c.geom) AS district_contains_circle
FROM districts d, business_circle c
WHERE d.name = '洪山区';
\`\`\`

\`\`\`javascript
// 前端 Cesium 快速计算两点球面距离（米）示例（使用 Turf.js 的 distance 函数）
// pnpm add @turf/distance @turf/helpers
import { point, featureCollection } from '@turf/helpers';
// 真实计算可直接使用 Cesium.Cartographic 大圆距离或后端 PostGIS
// 这里用 Cesium 自带 EllipsoidGeodesic 算椭球表面精确距离，无需第三方库：
\`\`\`
`
  },
  {
    id: 'gis-basics-10',
    question: '地形数据（DEM）和影像数据（DOM）有什么区别？如何基于 DEM 做地形渲染、坡度分析并在 Cesium 中加载？',
    tags: ['DEM', 'DOM', '地形渲染', 'TerrainProvider'],
    difficulty: '进阶',
    relatedPointIds: ['gis-tiling-terrain', 'cesium-datasource-imagery-terrain'],
    relatedDocs: [
      { text: '阅读：地形数据处理与切片', link: '/gis/tools-data#tiling' },
      { text: '阅读：Cesium TerrainProvider', link: '/gis/cesium-core#layers-terrain' }
    ],
    answer: `### 参考答案

**DEM 与 DOM 的区别**：
- **DEM（数字高程模型）**：记录地面**高程（Z 值）**的栅格矩阵（如每个 30m×30m 网格中心的海拔高度多少米）。它回答的是“这里有多高”，是不规则起伏的地表几何。
- **DOM（数字正射影像图）**：经过正射投影纠正消除了地形起伏与镜头倾斜畸变的航拍/卫星**影像图片**。它回答的是“地面看起来像什么”，贴在地图上的颜色纹理。
- 类比理解：**DEM 是人体的骨骼和身材轮廓（决定山的起伏），DOM 是穿在身上的衣服图案（决定山的颜色纹理）**。三维地图把两者结合：地形服务读取 DEM 把地球表面网格拔高成山峰峡谷，影像服务把 DOM 作为纹理贴到拔高的三维地形上。

**坡度分析原理**：坡度表示地表倾斜程度，通过 DEM 中相邻像元高差计算（3×3 窗口一阶导数：东西向坡度 dz/dx = (东高程 - 西高程)/(2×格网间距)，南北向坡度 dz/dy 同理，坡度角 \`slope = atan(sqrt((dz/dx)² + (dz/dy)²)) × 180/π\`）。可利用 QGIS 的栅格分析工具或 GDAL 的 \`gdaldem slope\` 命令直接从 DEM 算出坡度栅格。

**Cesium 中加载地形**：使用 \`CesiumTerrainProvider.fromUrl(url)\` 加载 **quantized-mesh** 格式地形切片（目录下有 \`layer.json\` 和各层 \`z/x/y.terrain\` 文件）。国内生产环境用开源 **CTB（Cesium Terrain Builder）** 工具把本地 GeoTIFF DEM 切成 quantized-mesh 目录托管到 Nginx 即可完全离线运行。

### 原理剖析

quantized-mesh 为什么比传统 DEM 高程格网好？因为直接把 DEM 规则格网每格画成两个三角形，在平坦的平原上也会产生海量无意义的三角形（全是平的没必要细分）；而 **quantized-mesh 是基于 TIN（不规则三角网）的地形瓦片**：在平坦区域用很大的三角形少量顶点覆盖，在山脊和陡峭处加密三角形网格，并通过**四叉树金字塔**分层组织（每层用不同精度的网格简化模型），同时对高程、经纬度做了量化压缩，并且可预计算法线和水面掩码（\`requestVertexNormals: true\` 使阳光照射在山坡向阳面和背阴面产生明暗立体感，没开法线会显得地形扁平不真实）。

**地形开启后的两个连锁问题**：
1. 相机和模型高度：相机默认沿着光滑椭球面飞，当地下挖或山区真实地表高于相机时相机会钻到地下。可设置 \`viewer.scene.globe.depthTestAgainstTerrain = true\` 让地下物体被山体遮挡（深度测试），以及用 \`globe.pick(ray, scene)\` 获取鼠标在真实地形表面的位置（含真实海拔高度）而不是椭球 0 高度面。
2. 贴地几何：不开地形时画的二维贴地线面（clampToGround）在开了地形后由 Cesium 自动贴合到新加载的地形网格上，但如果给 Entity 设了固定 \`height\` 且忘了设 \`heightReference: CLAMP_TO_GROUND\` 或 \`RELATIVE_TO_GROUND\`，地形升高后模型/线就会埋进土里或被架在空中。

### 代码示例

\`\`\`bash
# 1. 使用 GDAL 从 DEM 计算坡度栅格（单位：度）并统计
gdaldem slope dem_30m.tif slope_30m.tif -compute_edges

# 2. 使用开源 Cesium Terrain Builder (CTB) 把 GeoTIFF 高程切为 quantized-mesh 离线地形
# 先转投影为 EPSG:4326（CTB 要求地理经纬度输入）并重采样
gdalwarp -t_srs EPSG:4326 -tr 0.0002777778 0.0002777778 -r bilinear -co TILED=YES dem_input.tif dem_4326.tif
ctb-tile --output-dir /data/terrain-tiles dem_4326.tif
# 生成 layer.json 元数据文件（Cesium 加载必需）
ctb-tile --output-dir /data/terrain-tiles --verbose dem_4326.tif
# 注意 CTB 标准流程生成后根目录需包含 layer.json，若工具版本只生成了瓦片目录，需用 ctb-tile 自带 layer 生成选项补齐
\`\`\`

\`\`\`javascript
import * as Cesium from 'cesium';

// Cesium 加载本地离线地形服务并开启法线光照与深度检测
async function loadOfflineTerrain(viewer) {
  try {
    const terrainProvider = await Cesium.CesiumTerrainProvider.fromUrl('/terrain-data/', {
      requestVertexNormals: true, // 开启顶点法线使山体受光有明暗立体阴影
      requestWaterMask: false
    });
    viewer.scene.terrainProvider = terrainProvider;

    // 开启地形深度遮挡：地下管线或山洞另一面的物体会被山体正确遮挡，不穿透显示
    viewer.scene.globe.depthTestAgainstTerrain = true;

    // 相机不允许钻到地下太近：限制最小缩放距离
    viewer.scene.screenSpaceCameraController.minimumZoomDistance = 100; // 米
    console.log('离线地形加载成功');
  } catch (err) {
    console.error('地形服务加载失败，请检查 layer.json 路径与跨域设置', err);
  }
}
\`\`\`
`
  },
  {
    id: 'gis-basics-11',
    question: '什么是矢量切片（MVT）？它跟传统栅格瓦片和 GeoJSON 相比有什么优势？如何在 Java 后端用 PostGIS 输出矢量瓦片？',
    tags: ['矢量切片', 'MVT', 'PostGIS', 'Java'],
    difficulty: '进阶',
    relatedPointIds: ['gis-tiling-terrain', 'gis-postgis'],
    relatedDocs: [{ text: '阅读：地理数据切片与 MVT', link: '/gis/tools-data#tiling' }],
    answer: `### 参考答案

**MVT（Mapbox Vector Tile，矢量瓦片）** 是一种将矢量要素（点线面）按金字塔瓦片切割后编码为**紧凑二进制 Protocol Buffers（.pbf）格式**的瓦片标准。每个瓦片在内部使用 0～4096 的局部整数像素坐标记录几何位置。

**与 GeoJSON 和传统栅格瓦片（WMTS/XYZ PNG 图片）对比的优势**：
- **比 GeoJSON 体积小、渲染流畅**：MVT 二进制体积通常只有同等 GeoJSON 文本的 **1/5 ～ 1/10**（压缩后更小）；只包含当前瓦片范围内的要素（自动裁剪简化），几万个要素可以高速在客户端 WebGL 绘制。
- **比栅格瓦片样式灵活**：栅格瓦片把颜色和线宽预先画死在图片像素里，换一套配色（如白天模式切夜间模式）必须重新切所有瓦片；MVT 瓦片里存的是**纯几何和属性数据**，颜色、线宽、图标、文字大小都由前端样式表实时决定，改样式不用重新切瓦片，换主题秒切！
- **可点选属性**：MVT 瓦片自带要素属性字段（如楼名、道路等级），前端点击地图直接读取瓦片内属性，不需要再向服务器发 \`GetFeatureInfo\` 请求。

**在 Java 后端用 PostGIS 输出 MVT**：不需要额外部署复杂的瓦片服务器，Spring Boot 直接用 JdbcTemplate 执行 \`ST_AsMVT\` SQL，把 PostGIS 返回的 \`bytea\` 字节数组通过 HTTP 接口以 \`application/x-protobuf\` 类型返回给前端即可，配合 Nginx 缓存性能极佳。

### 原理剖析

矢量瓦片内部坐标系转换原理：每个瓦片对应地球上一个特定的空间包围盒（在 EPSG:3857 下，第 z 级第 x 列第 y 行的包围盒范围可以用 PostGIS \`ST_TileEnvelope(z, x, y)\` 直接得到）。\`ST_AsMVTGeom(geom, bounds, extent, buffer, clip_geom)\` 函数做了四件事：
1. 把输入几何裁剪到当前瓦片包围盒（加上 \`buffer\` 像素的外扩边距，如 64 像素，**防止相邻两块瓦片拼在一起时边线断开露白缝**）；
2. 把地球绝对坐标线性映射缩放为 \`0 ~ 4096\`（extent 参数）范围内的整数局部坐标（整数压缩，比存 15 位小数经纬度省大量字节）；
3. 按命令编码序列化为 Protocol Buffers 二进制；
4. \`ST_AsMVT(geomSet, 'layerName')\` 把这些几何打包成包含图层名和属性列的二进制瓦片对象。

性能优化关键：在 SQL 里一定要先用 \`geom && ST_Transform(ST_TileEnvelope(...), 4326)\` 通过 GiST 空间索引筛出该瓦片范围内的少量记录，**不要让 ST_AsMVTGeom 对全表数据做裁剪**；并且对高缩放级别做 \`ST_Simplify(geom, tolerance)\` 抽稀顶点——缩小地图看全省轮廓时，一条路的拐弯细节差几米在屏幕上看不出来，抽稀能把顶点数减少 80% 以上。

### 代码示例

\`\`\`java
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/mvt")
public class MvtTileController {

    private final JdbcTemplate jdbcTemplate;

    public MvtTileController(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @GetMapping("/roads/{z}/{x}/{y}.pbf")
    public ResponseEntity<byte[]> tile(@PathVariable int z,
                                       @PathVariable int x,
                                       @PathVariable int y) {
        // 根据缩放级别简化容差：级别越小（地图越远）几何简化阈值越大
        double simplifyTolerance = z < 12 ? 200.0 : (z < 15 ? 30.0 : 0.0);
        String whereClause = z < 11 ? " AND road_level <= 2 " : "";

        String sql = """
            WITH bounds AS (
                SELECT ST_TileEnvelope(?, ?, ?) AS geom
            ),
            simplified AS (
                SELECT road_name, road_level,
                       ST_AsMVTGeom(
                           CASE WHEN ? > 0 THEN ST_Simplify(ST_Transform(geom, 3857), ?) ELSE ST_Transform(geom, 3857) END,
                           (SELECT geom FROM bounds), 4096, 64, true
                       ) AS geom
                FROM road_network
                WHERE geom && ST_Transform((SELECT geom FROM bounds), 4326)
                """ + whereClause + """
            )
            SELECT ST_AsMVT(simplified, 'roads') FROM simplified WHERE geom IS NOT NULL
            """;

        byte[] data = jdbcTemplate.queryForObject(sql, byte[].class,
                z, x, y, simplifyTolerance, simplifyTolerance);

        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType("application/x-protobuf"))
                .header("Cache-Control", "public, max-age=86400")
                .body(data != null ? data : new byte[0]);
    }
}
\`\`\`
`
  }
]

const cesiumInterviewQuestions = [
  {
    id: 'cesium-int-01',
    question: 'Cesium 中 Entity 和 Primitive 有什么区别？为什么点线面数据一多 Entity 就会卡？项目中该如何选择和优化？',
    tags: ['Entity', 'Primitive', 'Cesium基础'],
    difficulty: '高频',
    relatedPointIds: ['cesium-entity-primitive', 'cesium-arch-scene'],
    relatedDocs: [{ text: '阅读：Entity 与 Primitive 底层对比', link: '/gis/cesium-core#entity-primitive' }],
    answer: `### 参考答案

**一句话定位**：Entity 是面向业务数据的高层抽象模型；Primitive 是面向 WebGL 渲染管线的底层图元对象。Cesium 不会直接渲染 Entity，而是内部通过 \`DataSourceDisplay\` 把 Entity 每帧转换成对应的 Primitive 交给 Scene 绘制。

**核心区别对比**：
- **层级与功能**：Entity 属于 \`viewer.entities\`（或 DataSource），一个 Entity 可以同时挂点、线、面、图标、文字、3D 模型多种图形，天然支持**时间动态属性（Property）**（比如根据时间轴自动插值轨迹移动位置）和拾取回调（\`scene.pick\` 返回的对象里直接携带原 Entity 和业务属性）。
- **性能开销**：Primitive 属于 \`scene.primitives\`（或 \`groundPrimitives\`），直接由几何实例 \`GeometryInstance\` + 外观材质 \`Appearance\` 组成，直接对应 WebGL 绘制批次，**性能远高于大量独立 Entity**。
- **拾取方式**：Primitive 需要在创建 \`GeometryInstance\` 时手动设置业务 \`id\` 字段（如 \`id: { bizId: 123 }\`），拾取后从 \`picked.id\` 取回关联业务 ID。

**为什么点线面一多 Entity 就卡**：
1. 每个 Entity 独立生成几何/管理批次，大量 Entity（如几千几万个独立线面）会产生大量 Draw Call（GPU 绘制调用次数）和几何数据打包开销。
2. 很多人用 \`CallbackProperty(isConstant=false)\` 让 Entity 每帧重算坐标，导致 Cesium 每帧在主线程重新构建 Buffer 上传显卡，JS 主线程被占满帧率暴跌。

**项目选型原则**：几百～几千个需要交互选中、带时间动态轨迹的业务对象用 **Entity**；上万个静态点线面或纯渲染图层用 **合并 GeometryInstance 的 Primitive** 批量渲染。

### 原理剖析

WebGL 渲染性能的核心瓶颈往往不在 GPU 算像素，而在 **CPU 向 GPU 提交绘制命令（Draw Call）的成本**。每次 Draw Call 都需要绑定着色器程序（Program）、顶点缓冲（VBO）、纹理（Texture）、uniform 参数并调用 \`drawArrays/drawElements\`。如果 3000 个多边形各自是独立绘制对象，CPU 每帧要发起 3000 次状态切换；而在 Cesium 的 Primitive 模型中，如果 3000 个多边形通过 \`geometryInstances\` 数组传入**同一个 Primitive** 并使用同一个 \`Appearance\`，Cesium 的 \`Batching\` 机制会把它们合并成极少数的大 VertexArray 缓冲，**一次或少数几次 Draw Call 就全部画完**。

另外解释为什么对 Vue/React 项目 \`viewer\` 对象不能做深层响应式代理：Vue 3 的 \`reactive\` 会对对象属性访问做 Proxy 拦截依赖收集，Cesium 渲染循环一帧要访问内部几千次属性，套上 Proxy 会触发大量拦截与反射调用，白白吃掉大量 CPU 时间。Cesium 大实例务必用普通变量或 \`markRaw\` 持有。

### 代码示例

\`\`\`javascript
import * as Cesium from 'cesium';

// 示例：用单个 Primitive 批量绘制 5000 个带不同颜色和业务 id 的多边形（高性能写法）
const geometryInstances = [];

for (let i = 0; i < 5000; i++) {
  const lon = 113.8 + Math.random() * 1.0;
  const lat = 30.2 + Math.random() * 0.8;
  const size = 0.01;

  geometryInstances.push(new Cesium.GeometryInstance({
    geometry: Cesium.RectangleGeometry.fromDegrees({
      rectangle: Cesium.Rectangle.fromDegrees(lon, lat, lon + size, lat + size),
      vertexFormat: Cesium.PerInstanceColorAppearance.VERTEX_FORMAT // 支持每实例不同颜色的格式
    }),
    // 业务 ID 绑定在这里，点击拾取时可通过 picked.id.bizId 找到业务记录
    id: { bizId: 'parcel_' + i, name: '测试地块' + i },
    attributes: {
      // 为每个实例单独指定颜色
      color: Cesium.ColorGeometryInstanceAttribute.fromColor(
        Cesium.Color.fromHsl((i % 360) / 360, 0.7, 0.5, 0.85)
      )
    }
  }));
}

const batchPrimitive = viewer.scene.primitives.add(new Cesium.Primitive({
  geometryInstances,
  appearance: new Cesium.PerInstanceColorAppearance({
    closed: true,
    translucent: true // 带透明度 alpha < 1 时必须开启 translucent，否则 blending 不生效
  }),
  asynchronous: true // 异步在 Web Worker 中生成几何顶点缓冲，避免卡死主线程
}));

// 拾取验证：点击取回关联的业务 id
const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
handler.setInputAction((event) => {
  const picked = viewer.scene.pick(event.position);
  if (picked && picked.id && picked.id.bizId) {
    console.log('命中批量图元中的业务对象:', picked.id);
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);
\`\`\`
`
  },
  {
    id: 'cesium-int-02',
    question: 'Cesium 的渲染流程是怎样的？Viewer、Scene、Camera、Globe 之间是什么关系？一帧画面是怎么渲染出来的？',
    tags: ['渲染流程', 'Scene', 'Cesium架构'],
    difficulty: '进阶',
    relatedPointIds: ['cesium-arch-scene'],
    relatedDocs: [{ text: '阅读：Cesium 整体架构与核心对象', link: '/gis/cesium-core#architecture' }],
    answer: `### 参考答案

**核心对象层级关系**：
- \`Viewer\` 是最上层的应用组合容器（门面模式），把界面小部件（时间轴、底图选择器等）和渲染核心组装在一起。它内部持有 \`CesiumWidget\` → \`Scene\`。
- \`Scene\` 是 Cesium 渲染的心脏，代表整个三维场景。场景里的相机、地球、图层、图元、光照、雾效都归 Scene 管。
- \`Camera\` 是 Scene 的一部分，定义观察者的三维位置（\`position\` ECEF 坐标）、方向（\`direction\`、\`up\`）和视场角（FOV），决定哪些东西在视野视锥体内能被看到。
- \`Globe\`（地球模型）属于 Scene，本身又由两部分组成：**地形（TerrainProvider）** 决定地球表面三角网格起伏形状，**影像层集合（ImageryLayerCollection）** 决定贴在地形表面的纹理皮肤。
- \`Entity\` 不在 Scene 的直接绘制列表里，而是通过 Viewer 内部的 \`DataSourceDisplay\` 桥接生成底层图元放进 \`scene.primitives\`。

**一帧画面的渲染流程**：
1. **处理时钟与动画**：更新仿真时钟 \`scene.clock\`（如当前仿真时间），触发预更新事件。
2. **更新相机与矩阵**：更新相机位置、计算视图矩阵（View Matrix）和投影矩阵（Projection Matrix）及视锥体（Frustum）。
3. **场景遍历与数据准备（Update Pass）**：
   - 更新影像层与地形瓦片四叉树：根据相机位置和屏幕误差（SSE）判断哪些地形瓦片和影像瓦片需要加载或已经就绪；
   - 遍历 \`scene.primitives\` 集合：调用每个 Primitive（包括 3D Tiles、Primitive、Model）的 \`update(frameState)\` 方法。在 3D Tiles 中，这一步完成**空间树遍历、可见性剔除（不在视锥体内或不在地平线前方的瓦片剔除）、LOD 精度判定（SSE 对比）和瓦片请求队列调度**，并为最终可见且已加载完成的瓦片生成 \`DrawCommand\`（绘制命令列表）。
   - 更新 Entity：\`DataSourceDisplay.update(time)\` 把变化的 Entity 转换为底层 Primitive。
4. **执行渲染命令（Render Pass）**：Cesium 的渲染器（\`Renderer\` 层）遍历帧状态（\`frameState\`）里收集好的 \`CommandList\`（包括不透明物体命令、半透明物体排序后的命令、后期处理命令），依次绑定 Shader、设置 uniforms、绑定纹理与顶点数组，调用 WebGL 绘制指令上屏。

### 原理剖析

Cesium 每一帧通过一个核心上下文对象 **\`FrameState\`（帧状态）** 在各模块间传递当帧的信息，它包含：当前帧编号、当前仿真时间、相机引用、地图模式（2D/2.5D/3D，Cesium 支持三种模式无缝切换！）、视锥体列表、绘制的指令队列 \`commandList\`、模型矩阵等。把 \`FrameState\` 理解为一个“本帧要画什么的清单篮子”，各 Primitive 在 \`update(frameState)\` 里把自己的绘制命令往篮子里放，最后渲染器只负责把篮子里的命令按顺序刷给 WebGL，架构非常解耦。

半透明物体的正确显示是图形学难点：因为半透明物体需要按**离相机从远到近**的顺序绘制（Blend 混合依赖后面背景颜色），Cesium 在 \`CommandList\` 里把不透明命令排前面先画（同时写深度缓冲），再把半透明命令排序后放后面画并关闭深度写入，避免半透明面互相遮挡显示错误。

事件钩子（工程开发常用）：\`scene.preUpdate\`（场景更新前触发）和 \`scene.postUpdate\`（更新后渲染前触发）、\`scene.postRender\`（本帧渲染完成后触发）。我们可以监听 \`scene.postRender\` 定时把 \`CustomShader\` 的 uniform 时间变量加一实现水流/扫描动态材质。

### 代码示例

\`\`\`javascript
import * as Cesium from 'cesium';

// 监听 Scene 渲染生命周期钩子，观察渲染循环并定制逻辑
let frameCounter = 0;

const removePreRender = viewer.scene.preRender.addEventListener(() => {
  // 每一帧准备渲染前触发（谨慎写耗时逻辑，这里每帧执行！）
  frameCounter++;
});

const removePostRender = viewer.scene.postRender.addEventListener(() => {
  // 渲染完成后：可以在这里安全地请求按需渲染下一帧（若开启 requestRenderMode）
  if (frameCounter % 60 === 0) {
    const camPos = viewer.camera.positionWC; // 世界坐标相机位置
    const cartographic = Cesium.Cartographic.fromCartesian(camPos);
    console.log(\`第\${frameCounter}帧 相机高程: \${cartographic.height.toFixed(1)}m\`);
  }
});

// 开启按需渲染模式（静态三维场景节能利器：只有相机移动/场景变化时才渲染）
viewer.scene.requestRenderMode = true;
viewer.scene.maximumRenderTimeChange = Infinity; // 除非有动画请求，否则静止时不定时渲染

// 手动触发一帧渲染（当在代码里修改了不会触发 Viewer 事件的参数时调用）
viewer.scene.requestRender();

// 页面销毁时清理事件监听（addEventListener 返回的是注销函数）
// removePreRender();
// removePostRender();
\`\`\`
`
  },
  {
    id: 'cesium-int-03',
    question: '3D Tiles 的加载机制是什么？Cesium 是怎么决定加载哪些瓦片、什么时候开始渲染的？',
    tags: ['3D Tiles', '加载机制', '瓦片调度'],
    difficulty: '高频',
    relatedPointIds: ['cesium-3dtiles-gltf', '3dtiles-spec-lod-sse'],
    relatedDocs: [{ text: '阅读：3D Tiles 规范与空间树结构', link: '/gis/cesium-advanced#lod-sse' }],
    answer: `### 参考答案

3D Tiles 加载机制的核心是**「树状空间组织 + 基于屏幕空间误差（SSE）的流式 LOD 调度 + 按需请求与缓存淘汰」**。

**加载流程五步**：
1. **请求入口元数据**：首先请求 \`tileset.json\`，读取根节点信息：空间树层级关系（\`children\`）、包围体（\`boundingVolume\`）、几何误差（\`geometricError\`）、细化策略（\`refine\`：REPLACE 替换或 ADD 追加）、瓦片变换矩阵 \`transform\` 以及瓦片内容 URL 模板（或外部 \`external tileset\` 链接）。如果是 3D Tiles 1.1 隐式瓦片（Implicit Tiling），还会读取细分方案与 \`.subtree\` 可用性文件按需计算节点。
2. **空间树遍历与剔除**：从根节点开始递归遍历树。对每个节点做**包围体视锥体剔除**（\`boundingVolume\` 不在相机视野视锥体内直接跳过，不请求不加载）和**地平线/遮挡剔除**（在地球背面看不见的不加载）。
3. **LOD 精度判断（SSE 判断）**：计算当前可见节点在屏幕上的误差（SSE）。如果当前节点 \`SSE > maximumScreenSpaceError\`（画面太粗糙），说明需要更精细的子节点——继续向下遍历子节点；如果 \`SSE <= maximumScreenSpaceError\`（精度够了）则不再向下走，把当前节点放入“本次应渲染瓦片集合”。
4. **按需网络请求与异步解析**：对“应渲染但本地还没有”的瓦片放入请求队列，按优先级（离视野中心越近优先级越高）发送 HTTP 请求下载 \`.b3dm\` / \`.glb\` 等瓦片内容。下载后在 Web Worker 中解析几何、解压 Draco 网格、解码 KTX2 纹理，创建 WebGL 顶点缓冲与纹理对象。
5. **Replace 替换策略下的平滑过渡与缓存淘汰**：父节点在等子节点加载时，**会先继续显示父节点（已加载的粗模）** 避免画面闪空，一旦满足精度要求的子瓦片就绪了再无缝切换（替换掉父瓦片或子瓦片组）渲染。同时维护一个 LRU（最近最少使用）瓦片缓存池，当显存/内存占用超过 \`cacheBytes\` 预算时，自动卸载最久没显示过的瓦片释放显存。

### 原理剖析

为什么根节点数据要设计得“粗而小”？这遵循了渐进式加载（Progressive Loading）的思想：用户打开一个城市的三维场景，**第一眼要的是“马上看到轮廓”，而不是“对着黑屏等 20 秒下载最精细模型”**。根节点通常只有几百 KB 包含全城粗略外形，下载完立刻就能画出来；随后镜头拉近哪块区域，哪块区域的子瓦片才按需细化加载，非视野区域（如身后的建筑）永远不下载。

两个关键细节：
- **细化策略 \`refine: REPLACE\` vs \`ADD\`**：REPLACE 模式下父瓦片和子瓦片**不同时渲染**（子瓦片齐了父瓦片隐藏，否则会出现模型重叠闪烁或重复绘制）；ADD 模式（点云常用）父子同时保留叠加，所以一开始粗节点放上稀疏点轮廓，细节点来了直接叠加上去，点的密度越来越高，也永远不会闪空。
- **外部引用瓦片集（External Tileset）**：如果一个城市的 tileset.json 里嵌了几百万个子节点 JSON，首次加载一个几十 MB 的 JSON 文件浏览器要解析好几秒甚至卡死。因此规范允许某个节点的 \`content.url\` 指向**另一个子目录的 \`tileset.json\`**（当外部瓦片集使用时，Cesium 只加载当前节点引用的那个子 tileset.json 而不一次性拉取全树）。这也是为什么很多 3D Tiles 数据集按地理分块会有多层嵌套的 tileset.json 文件。

### 代码示例

\`\`\`javascript
import * as Cesium from 'cesium';

async function loadOptimizedTileset(viewer, url) {
  const tileset = await Cesium.Cesium3DTileset.fromUrl(url, {
    // 最大屏幕空间误差：控制精细度与加载瓦片数量的核心旋钮（默认16）
    maximumScreenSpaceError: 20,

    // 允许跳跃 LOD 中间层级直接加载目标精度瓦片，提高成型速度
    skipLevelOfDetail: true,
    baseScreenSpaceError: 1024, // 初始加载基础误差阈值
    skipScreenSpaceErrorFactor: 16,
    skipLevels: 1,

    // 快速移动相机时暂缓非当前位置瓦片请求，减少飞行途中无效请求
    cullRequestsWhileMoving: true,
    cullRequestsWhileMovingMultiplier: 60.0,

    // 预取相邻兄弟瓦片（视野平移边缘更顺滑，但带宽占用略增）
    loadSiblings: false,

    // 瓦片缓存预算（单位：字节），缓存充足可减少来回平移时的重复下载闪烁
    cacheBytes: 512 * 1024 * 1024,
    maximumCacheOverflowBytes: 1024 * 1024 * 1024
  });

  viewer.scene.primitives.add(tileset);

  // 监听瓦片加载进度：可用来在 UI 上显示“模型加载中 xx%”的自定义进度条
  tileset.loadProgress.addEventListener((pendingRequests, processingTasks) => {
    const isLoading = pendingRequests > 0 || processingTasks > 0;
    console.log(\`加载状态: 剩余请求=\${pendingRequests}, 解析任务=\${processingTasks}\`);
    if (!isLoading) {
      console.log('当前视野瓦片全部加载就绪！');
    }
  });

  await viewer.flyTo(tileset);
  return tileset;
}
\`\`\`
`
  },
  {
    id: 'cesium-int-04',
    question: 'LOD 和 SSE（屏幕空间误差）的原理是什么？SSE 公式里每个参数代表什么？调大或调小 maximumScreenSpaceError 有什么影响？',
    tags: ['LOD', 'SSE', 'maximumScreenSpaceError'],
    difficulty: '高频',
    relatedPointIds: ['3dtiles-spec-lod-sse'],
    relatedDocs: [{ text: '阅读：LOD 与 SSE 公式推导', link: '/gis/cesium-advanced#lod-sse' }],
    answer: `### 参考答案

**LOD（Level of Detail，细节层次）**：根据观察距离或重要性，让模型显示不同精细程度的版本——远看用低面数粗模，近看用高面数精模。3D Tiles 把不同精细程度的模型组织成一棵空间树，每个节点是一个精度层级的模型切片。

**SSE（Screen-Space Error，屏幕空间误差）**：一个瓦片当前用粗模型渲染时，它的几何误差**投影到屏幕上占多少个像素**。
计算公式为：
\`SSE (像素) = (geometricError × screenHeight) / (distance × 2 × tan(fov / 2))\`

参数含义：
- \`geometricError\`：瓦片声明的几何误差（**米**）。表示用该粗模代替其精细子模型时，产生的最大几何偏差（距离差）是多少米。在 tileset.json 中父节点几何误差大，子节点几何误差小。
- \`screenHeight\`：浏览器渲染画布的像素高度（**像素**，如 1080）。
- \`distance\`：相机到该瓦片包围体表面的最近距离（**米**）。
- \`fov\`：相机垂直视场角（**弧度**）。

**SSE 如何驱动瓦片细分加载**：
分母 \`distance × 2 × tan(fov/2)\` 的物理意义是“当前相机距离下，屏幕竖直方向总共对应的地面真实高度（米）”。分子除以分母，就等于把“多少米误差”换算成了“多少像素误差”。
- 如果 **SSE > maximumScreenSpaceError**（默认 16 像素），说明误差在屏幕上超过了 16 个像素，肉眼能明显看出粗糙锯齿 → **Cesium 加载并切换更精细的子节点瓦片**。
- 如果 **SSE <= maximumScreenSpaceError**，说明误差小于阈值，肉眼分辨不出粗糙 → **停止细分，不再加载子瓦片**。

**调参影响**：
- **调大 \`maximumScreenSpaceError\`**（如 16 → 32/64）：更早满足精度停止条件 → **加载瓦片数量减少、Draw Call 和三角面数减少、内存与带宽占用下降、帧率提高**；代价是模型近看稍微粗糙。
- **调小 \`maximumScreenSpaceError\`**（如 16 → 4）：追求极高精细度 → 加载瓦片呈几何级数暴涨（四叉树每多下一层瓦片数乘 4），极易导致请求阻塞、内存耗尽和卡顿。

### 原理剖析

用相似三角形推导一遍公式（面试白板手推一遍直接封神）：
想象一个高度为 \`H\` 米的物体（这里就是瓦片的几何误差 \`geometricError\`）立在离相机 \`d\`（distance）米远的地方。相机垂直视场角为 \`θ\`（fov）。在距离 \`d\` 处，能够刚好撑满相机整个视口高度的平面高度是 \`H_screen = 2 * d * tan(θ/2)\`。因为相似三角形比例相等：“\`H\` 米占地面屏幕高度的比例” = “它占屏幕像素高度的比例”，即 \`H / H_screen = SSE / screenHeight\`。两边同时乘以 \`screenHeight\`，就得到了 \`SSE = (H × screenHeight) / (2 × d × tan(θ/2))\`——完全精确的透视投影几何关系，没有任何魔法。

这也解释了一个现象：**为什么同一个模型把屏幕窗口拉小后就不那么卡、缩小窗口后加载瓦片反而变少了**？因为 \`screenHeight\` 变小了，在同样距离和 \`geometricError\` 下算出来的 \`SSE\` 变小，所以更容易满足 \`SSE <= maxSSE\` 提前停止细分。同样地，调大相机视场角 \`fov\` 也会增大 \`tan(fov/2)\` 分母使 SSE 降低（广角镜头透视畸变加剧的同时模型加载精度变粗）。

### 代码示例

\`\`\`javascript
// 1. 用 JS 模拟 Cesium 的 SSE 计算，帮助直观感受参数变化
function calcSSE(geometricError, screenHeight, distance, fovDeg = 60) {
  const fovRad = fovDeg * Math.PI / 180;
  return (geometricError * screenHeight) / (distance * 2 * Math.tan(fovRad / 2));
}

const geoError = 50; // 某瓦片几何误差 50 米
console.log('距离 10km 时的 SSE:', calcSSE(geoError, 1080, 10000).toFixed(2), 'px'); // 约 2.6px <= 16 不细分
console.log('距离 2km 时的 SSE:', calcSSE(geoError, 1080, 2000).toFixed(2), 'px');  // 约 13px <= 16
console.log('距离 1km 时的 SSE:', calcSSE(geoError, 1080, 1000).toFixed(2), 'px');  // 约 26px > 16 触发子瓦片加载！

// 2. 监听相机高度变化，动态调整 maximumScreenSpaceError 实现“远看省性能、近看高清”
// 例如用户相机拉得很高（>20km 宏观浏览）时动态放宽 SSE 到 32 省电提速；拉近后恢复默认 16
viewer.scene.camera.moveEnd.addEventListener(() => {
  const height = viewer.camera.positionCartographic.height;
  const tileset = window.currentTileset; // 持有你的 3D Tileset 实例引用
  if (tileset) {
    tileset.maximumScreenSpaceError = height > 20000 ? 32 : 16;
    viewer.scene.requestRender(); // 若开启按需渲染需手动通知刷新
  }
});
\`\`\`
`
  },
  {
    id: 'cesium-int-05',
    question: '大规模 3D Tiles（城市级倾斜摄影、海量 BIM）场景性能优化有哪些手段？请从前端参数、数据轻量化和网络加载三个层面说明。',
    tags: ['性能优化', '3D Tiles', '大规模场景'],
    difficulty: '进阶',
    relatedPointIds: ['cesium-perf-preload-offline', '3d-lightweight', '3dtiles-spec-lod-sse'],
    relatedDocs: [{ text: '阅读：大规模场景优化与离线部署', link: '/gis/cesium-advanced#perf-offline' }],
    answer: `### 参考答案

可以从「**减少要画的东西 → 减小每块东西的大小 → 提高传输与缓存效率 → 减少无效计算**」四个维度回答：

**一、前端加载与渲染参数调优（见效最快）**
- **调大 \`maximumScreenSpaceError\`**（如默认 16 调到 24～32）：降低瓦片细分数量，直接减少同屏三角面和 Draw Call。
- **开启 \`skipLevelOfDetail: true\`**：跳跃 LOD 中间层级直接加载目标精度瓦片，加快首屏成型。
- **增大瓦片缓存预算 \`cacheBytes\` 和 \`maximumCacheOverflowBytes\`**：减少来回拖动旋转时瓦片被淘汰又重下的抖动。
- **开启 \`cullRequestsWhileMoving: true\`** 和 **视野中心优先（中央凹渲染 \`foveatedScreenSpaceError\`）**：相机移动时不狂发请求，屏幕边缘瓦片用略低精度减少计算。
- **关闭不需要的后期特效与阴影**：关闭实时阴影 \`shadows\`、非必要不开高 MSAA（降 msaaSamples）；静态场景开启 \`requestRenderMode: true\` 按需渲染。
- **控制业务叠加层**：标签图标设 \`distanceDisplayCondition\`（远处隐藏小标签）和开启 EntityCluster 聚合；海量静态面用合并 \`GeometryInstance\` 的 Primitive 而非独立 Entity。

**二、三维模型数据轻量化（治本）**
- **几何压缩**：用 **Draco**（KHR_draco_mesh_compression）或 Meshopt 压缩网格顶点，减少传输体积；源模型做**减面简化**（去掉小零件多余面片）和合并同材质模型减少 Draw Call。
- **纹理压缩与降分辨率（极其关键）**：把 PNG/JPG 纹理转成 **KTX2（Basis Universal）超压缩纹理**（GPU 显存里直接保持压缩态，大幅降低显存占用），小构件不要用 4K 大图，控制到 512/1024。
- **瓦片粒度合理化**：切片时避免瓦片切得极碎（一个瓦片几 KB 产生上万次 HTTP 请求），也不要一个瓦片几十 MB（拉一个楼带出两座城），单个瓦片控制在几百 KB～2MB 较合适。
- **重复物体用实例化（Instancing）**：路灯、树木、重复构件用 3D Tiles 1.0 \`i3dm\` 或 1.1 的 glTF \`EXT_mesh_gpu_instancing\`，只存一份模型几何重复摆放。

**三、网络加载、部署与服务器优化**
- **瓦片服务器开启 HTTP/2 与 Gzip/Brotli 压缩**：HTTP/2 单连接多路复用解决浏览器同域名 6 个 TCP 连接并发上限问题；开启 Nginx 静态瓦片强缓存（\`Cache-Control: max-age\`）。
- **瓦片空间均衡与树结构优化**：使用 3D Tiles 1.1 **隐式细分（Implicit Tiling）** 或精简 tileset.json 外部引用，避免超大 JSON 解析卡主线程。
- **资源预加载**：相机静止或浏览器空闲（\`requestIdleCallback\`）时预拉常用视角或飞行路线前方的关键瓦片暖缓存。

### 原理剖析

性能排查要先分清楚瓶颈在 **CPU（JS 主线程）** 还是 **GPU（显卡渲染/显存带宽）**：
- **CPU 瓶颈表现**：JS 执行时间占满每帧 16ms 预算。常见原因：每帧用 \`CallbackProperty\` 重建大量 Entity 几何、做了太多空间碰撞/坐标重计算在主线程跑、UI 框架响应式包住了 Cesium 大对象、三角面片被上传/重建次数过多。优化方向：改用 Primitive 合批、把重计算放 Web Worker、减少 Entity 数量。
- **GPU 瓶颈表现**：GPU 利用率跑满 100% 但 JS 主线程不忙。常见原因：同屏三角面数百万以上、**纹理显存爆了**（注意一张 4096×4096 PNG 在硬盘上只有几 MB，但在 GPU 显存解压成 RGBA8888 后是 \`4096×4096×4 = 67.1 MB\`！200 张就是 13 GB 显存，超过显存容量就会疯狂在内存和显存之间换页，帧率直接从 60 掉到 2）。这就是为什么 **KTX2 纹理压缩**对三维场景流畅度的提升往往比几何减面更明显——因为 GPU 显存带宽和容量限制被解除了。

### 代码示例

\`\`\`javascript
// 大规模场景前端综合调优参数示例（生产项目可直接参考按业务调整）
import * as Cesium from 'cesium';

// 1. 优化 3D Tiles 参数
const tileset = await Cesium.Cesium3DTileset.fromUrl('/tiles/city/tileset.json', {
  maximumScreenSpaceError: 24,       // 略微放宽屏幕误差
  maximumMemoryUsage: 1024,          // 兼容旧版本内存上限参数（MB），新版见下方 cacheBytes
  cacheBytes: 1024 * 1024 * 1024,    // 1GB 瓦片缓存预算
  maximumCacheOverflowBytes: 1536 * 1024 * 1024,
  skipLevelOfDetail: true,           // 跳级加载
  cullRequestsWhileMoving: true,     // 移动时暂缓请求
  foveatedScreenSpaceError: true,    // 视野中心高精度、边缘低精度（部分版本支持）
  foveatedConeSize: 0.3,
  foveatedMinimumScreenSpaceErrorRelaxation: 0.25,
  immediatelyLoadDesiredLevelOfDetail: false
});
viewer.scene.primitives.add(tileset);

// 2. 静态场景开启按需渲染（无动画时帧率占用归零，大幅降低笔记本发热和耗电）
viewer.scene.requestRenderMode = true;
viewer.scene.maximumRenderTimeChange = Infinity;

// 3. 关闭高开销实时阴影，开启高效 FXAA 抗锯齿平滑边缘
viewer.scene.shadowMap.enabled = false;
viewer.scene.postProcessStages.fxaa.enabled = true;

// 4. 海量标注点开启聚合，缓解大量标签重叠与绘制压力（若用 Entity 方式加点图标）
viewer.entities.clustering.enabled = true; // Cesium 1.x 中为 viewer.entities.clustering 或 entityCluster
\`\`\`
`
  },
  {
    id: 'cesium-int-06',
    question: 'Cesium 中如何进行坐标转换（经纬度、Cartesian3、投影平面坐标）和相机控制？为什么要用 eastNorthUpToFixedFrame？',
    tags: ['坐标转换', '相机控制', 'ENU'],
    difficulty: '高频',
    relatedPointIds: ['cesium-coords-camera-pick', 'gis-coord-transform'],
    relatedDocs: [{ text: '阅读：Cesium 坐标变换与相机控制', link: '/gis/cesium-core#coord-camera-pick' }],
    answer: `### 参考答案

Cesium 里最常见三类坐标与转换：
- **经纬高**：JS 里日常用十进制度数 \`(lon, lat, height)\`；Cesium 内部结构体 \`Cartographic\` 存的是**弧度**（\`longitude\`、\`latitude\`、\`height\`），转换用 \`Cesium.Math.toRadians(deg)\` / \`toDegrees(rad)\`。
- **三维笛卡尔坐标 \`Cartesian3\`（ECEF 地心地固坐标）**：**原点在地球球心**，单位米（X 轴指向经度 0° 赤道交点，Z 轴指北极）。转换：\`Cesium.Cartesian3.fromDegrees(lon, lat, height)\` 把经纬度转为 Cartesian3；\`Cesium.Cartographic.fromCartesian(cartesian3)\` 把 Cartesian3 转回经纬弧度（再转度数）。
- **外部投影平面坐标（如 EPSG:3857 或高斯 4547）**：Cesium 不直接认识 4547 米坐标，先用 **proj4js** 把 \`(x, y)\` 反投影转成经纬度 \`(lon, lat)\`，再用 \`Cesium.Cartesian3.fromDegrees(lon, lat, h)\` 放进 Cesium。

**为什么要用 \`eastNorthUpToFixedFrame\`（ENU 局部坐标系矩阵）**：
把模型放到地球上某一经纬度时，如果只做平移 \`Translation\` 而不旋转，由于地球是圆的、各点局部“竖直向上”方向不同（模型自身建模默认 Z 轴竖直向上），模型会**按照地球球心方向偏离而倾斜插进地下**。
\`eastNorthUpToFixedFrame(cartesian3)\` 生成一个 4×4 矩阵，把局部坐标原点移到目标地球位置的同时，**让局部 X 轴指向当地正东（East）、Y 轴指向当地正北（North）、Z 轴指向当地天顶（Up）**。模型在局部坐标系中 Z 轴向上，经这个矩阵变换后自然就**垂直站立在该地的地球切平面上了**。

**相机控制**：\`camera.setView\`（瞬间定位）、\`camera.flyTo\`（平滑飞行动画）、\`viewer.flyTo / zoomTo(target)\`（自动计算目标包围球飞过去）。姿态用 \`heading\`（偏航，0 为正北）、\`pitch\`（俯仰，垂直向下看是 \`-π/2\`）、\`roll\`（翻滚）弧度值指定。

### 原理剖析

注意 Cesium 坐标系中的一个重要概念：**Cesium 内部坐标系默认是 Z 轴向上，而 glTF 2.0 规范定义模型坐标系是 Y 轴向上（右手系，+Y up, +Z front）**！Cesium 加载 glTF/GLB 时会自动做一个轴变换修正（把 glTF 的 Y-up 转成 Cesium 的 Z-up 约定），所以用 ENU 矩阵放置普通 glTF 模型时一般竖直方向是正常的；但如果是老工具链导出的特殊模型（如某些直接把 3ds Max 或 Blender 原点矩阵没导出正的 OBJ 转的 GLB），可能需要在局部再补一个旋转矩阵修正（例如绕 X 轴旋转 π/2），这就是模型放上去“躺着”的原因。

另外矩阵相乘顺序（左乘右顺序）：在数学列向量矩阵约定中，\`M = A × B × C\` 作用在点 \`p\` 上的变换顺序是**先做 C，再做 B，最后做 A**。所以正确的模型总矩阵是 \`enuMatrix(平移旋转到地球) × localRotation(本地自转) × scaleMatrix(缩放)\`——先缩放、再本地旋转、最后放到地球上。如果顺序写反了，模型缩放会跟着地球坐标放大几千倍直接爆炸不可见（局部米被放大成地球尺度），这是实际项目很容易写错的 bug。

相机 \`flyTo\` 的 \`destination\` 有两种常见写法：写经纬度 \`Cartesian3.fromDegrees(lon, lat, height)\` 时，相机高度是距椭球面的高度；如果用 \`camera.setView\` 配 orientation，heading/pitch 是相对于当地地平线的角度，逻辑清晰。

### 代码示例

\`\`\`javascript
import * as Cesium from 'cesium';

// 1. 投影米坐标 (EPSG:3857) 转 Cesium 经纬度与 Cartesian3（若已知是3857可用 Cesium 内置 WebMercatorProjection 或 proj4js）
const webMercatorProj = new Cesium.WebMercatorProjection();
const cartographicFrom3857 = webMercatorProj.unproject(
  new Cesium.Cartesian2(12725000.0, 3543450.0) // 3857 米坐标
);
const lon = Cesium.Math.toDegrees(cartographicFrom3857.longitude);
const lat = Cesium.Math.toDegrees(cartographicFrom3857.latitude);
console.log('3857 反算经纬度:', lon, lat);

// 2. 构建局部 ENU 模型矩阵（含偏航、俯仰、翻滚与缩放），让模型在地球任意点都“站得正”
function buildModelMatrix(lonDeg, latDeg, heightMeters, headingDeg = 0, pitchDeg = 0, rollDeg = 0, scale = 1) {
  const position = Cesium.Cartesian3.fromDegrees(lonDeg, latDeg, heightMeters);
  const enuMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(position); // ECEF 下的局部东北天参考系

  const hpr = new Cesium.HeadingPitchRoll(
    Cesium.Math.toRadians(headingDeg),
    Cesium.Math.toRadians(pitchDeg),
    Cesium.Math.toRadians(rollDeg)
  );
  const rotMatrix = Cesium.Matrix4.fromRotationTranslation(Cesium.Matrix3.fromHeadingPitchRoll(hpr));
  const scaleMatrix = Cesium.Matrix4.fromUniformScale(scale);

  // 局部先缩放和姿态旋转，再映射到全球 ENU 坐标
  const localMat = Cesium.Matrix4.multiply(rotMatrix, scaleMatrix, new Cesium.Matrix4());
  return Cesium.Matrix4.multiply(enuMatrix, localMat, new Cesium.Matrix4());
}

// 3. 平滑飞行相机到目标位置俯视 45° 三维视角（heading 正北 0°，pitch -45°）
function flyCameraTo(lon, lat, height = 1500) {
  viewer.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(lon, lat, height),
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-45), // 负值朝下看
      roll: 0.0
    },
    duration: 2.5 // 飞行时长 2.5 秒
  });
}
\`\`\`
`
  },
  {
    id: 'cesium-int-07',
    question: '倾斜摄影模型（OSGB）是怎么转成 3D Tiles 并在 Cesium 中加载的？为什么倾斜摄影模型点击有的能高亮整栋楼、有的只是整个面片或查不到楼栋信息？',
    tags: ['倾斜摄影', 'OSGB', '3D Tiles', '单体化'],
    difficulty: '进阶',
    relatedPointIds: ['3d-photogrammetry-reconstruction', '3d-formats-pipeline', 'cesium-3dtiles-gltf'],
    relatedDocs: [
      { text: '阅读：倾斜摄影与格式转换', link: '/gis/cesium-advanced#reconstruction' },
      { text: '阅读：3D Tiles 加载与 Batch Table', link: '/gis/cesium-core#3dtiles-gltf' }
    ],
    answer: `### 参考答案

**倾斜摄影生产与转换流程**：
1. 无人机五镜头倾斜航拍获取照片 + POS（位置与姿态）数据；
2. 通过空三软件（如 ContextCapture/Smart3D、大疆智图）进行**空中三角测量（空三解算）** 得到相机精确位置姿态 → 密集匹配生成点云 → 三角剖分（TIN）生成三维网格 → 把照片映射为表面纹理（UV 贴图）；
3. 建模软件导出原始格式 **OSGB（OpenSceneGraph Binary）** 目录（按四叉树 Tile_xxx 目录组织 \`.osgb\` 二进制文件，外加一个记录坐标系和原点偏移量的 \`metadata.xml\`）；
4. 用转换工具（如 CesiumLab、3D Tiles 转换工具等）把 OSGB 切片转换成 **3D Tiles 格式**（1.0 为 \`tileset.json\` + \`.b3dm\` 瓦片，1.1 为 \`tileset.json\` + \`.glb\`），同时写入 \`metadata.xml\` 里的地理坐标原点与 SRS 转换矩阵到 \`tileset.json\` 的根节点 \`transform\` 中，让模型准确落在真实经纬度上；
5. Cesium 中通过 \`Cesium.Cesium3DTileset.fromUrl('.../tileset.json')\` 加载并添加到 \`scene.primitives\`。

**为什么有的倾斜摄影点不动一整栋楼（单体化问题）？**
- **倾斜摄影本身产出的是连续三角网面片（Mesh）**，不是一个个独立的“楼”对象。模型师在软件里看到的一栋楼，本质上只是很多三角形拼在一起贴了一张照片，**数据里没有“这堆三角形属于同一栋楼”的语义边界**。
- 如果直接转换不做处理，3D Tiles 瓦片按四叉树空间网格硬切（一栋楼可能被切在上下或左右两块瓦片里，或者被合并进同一块含半条街的 \`b3dm\` 大瓦片），点一下只能拾取到一小块瓦片几何或者没有 Batch ID 无法高亮。
- **要实现“点击高亮整栋楼 + 查询该楼业务属性”，必须做“单体化（Model Monomerization）”处理**。常见三种方案：
  1. **建模/转换阶段按栋切分（数据级单体化，最正宗）**：用每栋楼底面矢量轮廓（矢量边界）去切割三角网，把每栋楼提取为独立的模型对象，每栋楼分配独立 \`batchId\` 和 Batch Table 属性（如楼名、层数、业主 ID）。Cesium 里点击时 \`Cesium3DTileFeature\` 代表这一栋楼，直接改 \`feature.color\` 就能精确给整栋楼染色并读取属性。
  2. **矢量拉伸半透明高亮叠加法（经济实用、项目最常用）**：不改原始倾斜摄影模型，后端提供每栋楼的矢量底面边界 Polygon + 高度属性，前端拿到点击位置后查出对应楼矢量多边形，在倾斜摄影表面**叠加绘制一个半透明的拉伸体（Entity polygon extrudedHeight 或 Primitive）**，刚好包覆这栋楼实现整栋高亮，并弹出属性面板。优点是现有模型不用重切，且楼栋属性查询完全走矢量数据库很快；缺点是透明叠加偶尔有边缘深度穿插。
  3. **动态 ID 映射查询**：要求转换出来的 b3dm Batch Table 里包含能和业务数据库关联的楼栋编码字段。

### 原理剖析

B3DM（Batched 3D Model）里实现“一栋楼高亮”依赖它的 **Batch Table（批次属性表）** 和 \`batchId\` 机制。一个 \`.b3dm\` 瓦片文件内部包含很多个 glTF 节点几何合并在一起，每个顶点通过特殊属性 \`_BATCHID\` 标记自己属于第几号 batch。当用户点击某像素时，Cesium 通过渲染拾取（把每个 \`batchId\` 映射成特殊颜色编码渲染一次拾取缓冲）识别出该像素命中的 \`batchId\`，从而知道点击的是瓦片里的第几个要素（如第 15 栋楼），然后去 Batch Table 读取第 15 条记录的属性并把 Batch 15 的所有顶点染成高亮色。

所以如果转换工具把一整块倾斜摄影瓦片导出为 batchId=0 的唯一一个大几何体，那点击它时 Cesium 只能按 batch 0 给整块瓦片染色——这就是为什么**模型数据的组织粒度（batch 粒度）直接决定了业务查询和高亮的粒度**。

转换坐标对不上的坑也常出在 \`metadata.xml\`：ContextCapture 导出的 OSGB 原点通常是（0,0,0）局部原点，真实坐标存在 XML 里（如原点在 EPSG:4547 下的某个坐标 x,y,z）。转换工具要读取 XML 的 SRS 和偏移值，算出“局部坐标 → 真实地理 ECEF 坐标”的旋转平移 4×4 矩阵写进根 \`transform\`。如果你拿到的是**局部小场景模型**转换后放不到指定位置，就检查根 \`transform\` 矩阵是否正确设置（见代码中如何用 Matrix4.fromArray 设置根变换或处理坐标偏移）。

### 代码示例

\`\`\`javascript
// 1. Cesium 拾取倾斜摄影 3D Tiles 要素属性与高亮
let lastPickedFeature = null;
const originalColor = Cesium.Color.WHITE.clone();

const clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
clickHandler.setInputAction(async (movement) => {
  // 恢复上一个选中要素的颜色
  if (lastPickedFeature) {
    lastPickedFeature.color = originalColor;
    lastPickedFeature = null;
  }

  const picked = viewer.scene.pick(movement.position);
  if (picked instanceof Cesium.Cesium3DTileFeature) {
    lastPickedFeature = picked;
    // 把该要素染成半透绿色实现高亮
    picked.color = Cesium.Color.fromCssColorString('#00ff88').withAlpha(0.7);

    // 读取 Batch Table 属性（前提是单体化模型 Batch Table 有数据）
    const propertyIds = picked.getPropertyIds();
    const attrs = {};
    for (const key of propertyIds) {
      attrs[key] = picked.getProperty(key);
    }
    console.log('单体楼栋属性:', attrs);

    if (propertyIds.length === 0) {
      console.warn('该模型无 Batch Table 属性，可能是非单体化倾斜摄影，建议改用矢量轮廓叠加单体化方案');
      // 此处可调用后端接口，根据点击经纬度查询覆盖该点的楼栋矢量面，再叠加高亮：
      // const lonlat = getPickedLonLat(movement.position);
      // queryBuildingByPoint(lonlat).then(b => drawHighlightPolygon(b.geomWkt));
    }
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);

// 辅助函数：获取点击点的经纬度（优先 pickPosition 考虑模型表面高度，失败回退地表）
function getPickedLonLat(windowPos) {
  let cartesian = viewer.scene.pickPosition(windowPos);
  if (!cartesian) {
    const ray = viewer.camera.getPickRay(windowPos);
    cartesian = viewer.scene.globe.pick(ray, viewer.scene);
  }
  if (!cartesian) return null;
  const carto = Cesium.Cartographic.fromCartesian(cartesian);
  return [Cesium.Math.toDegrees(carto.longitude), Cesium.Math.toDegrees(carto.latitude), carto.height];
}
\`\`\`

\`\`\`javascript
// 2. 矢量轮廓叠加单体化高亮实现示例（用 PostGIS 返回的楼栋底面多边形与楼高）
async function highlightBuildingByVector(building) {
  // building: { polygon: [[lng, lat], ...], height: 60.5, name: '1号楼' }
  // 清理上一次叠加面
  if (window._highlightEntity) viewer.entities.remove(window._highlightEntity);

  // 拉伸多边形高度 = 原始底面最大高程偏移（groundHeight） + 建筑高度
  // 用 closeTop/closeBottom 让体块包覆整栋楼
  window._highlightEntity = viewer.entities.add({
    name: building.name + '_highlight',
    polygon: {
      hierarchy: Cesium.Cartesian3.fromDegreesArray(building.polygon.flat()),
      height: building.groundHeight || 0,
      extrudedHeight: (building.groundHeight || 0) + building.height,
      material: Cesium.Color.CYAN.withAlpha(0.35), // 半透明青色高亮体
      outline: true,
      outlineColor: Cesium.Color.CYAN,
      // 关闭阴影投影，避免高亮体把模型投出奇怪大阴影
      shadows: Cesium.ShadowMode.DISABLED
    }
  });
}
\`\`\`
`
  },
  {
    id: 'cesium-int-08',
    question: 'Cesium 常见的性能问题有哪些？遇到页面卡顿、首屏加载慢、鼠标平移时瓦片反复刷新，你怎么系统排查和解决？',
    tags: ['性能排查', '卡顿', 'Cesium调优'],
    difficulty: '高频',
    relatedPointIds: ['cesium-perf-preload-offline', 'cesium-entity-primitive'],
    relatedDocs: [{ text: '阅读：常见性能问题及排查清单', link: '/gis/cesium-advanced#perf-offline' }],
    answer: `### 参考答案

面试这类题要按**“先定位瓶颈（用工具数据说话），再对症开药”**的逻辑回答，不要上来就背一串参数。

**排查工具三板斧**：
1. **Cesium 内置帧率与场景统计**：开启 \`scene.debugShowFramesPerSecond = true\` 看实时帧率；使用浏览器 Chrome DevTools 的 **Performance（性能）面板** 录制 10 秒，看主线程火焰图是卡在 **JS 脚本计算（黄色 Scripting）**、**布局重排（Rendering）** 还是 **显卡绘制（Painting/GPU）**。
2. **Network 网络面板**：看首屏瓦片请求总数、单个瓦片体积（如单个 \`.b3dm\` 有 50MB 肯定太大）、有没有重复请求同一个 URL 的瓦片、请求是否排队（Time 里的 Stalled 等待时间长说明 HTTP/1.1 并发连接数打满）。
3. **浏览器任务管理器 / GPU 显存查看**：看浏览器进程的内存和 GPU 显存占用是否持续上涨（泄漏）。

**四类典型性能症状与解决方案**：

1. **首屏加载慢、一直白屏或加载转圈**
   - 根因：根瓦片或初始视野瓦片太大太细、tileset.json 太大（几十 MB 的树 JSON）、模型未做压缩、跨域或网络带宽慢、请求了外网 Cesium Ion 服务导致超时。
   - 解决：瓦片轻量化（Draco 几何压缩、KTX2 纹理压缩、减面）、使用 3D Tiles 1.1 或精简外部 tileset 树结构、开启 \`skipLevelOfDetail: true\`、提高初始 \`maximumScreenSpaceError\`、关闭外网 Ion 服务改离线服务、服务器开启 HTTP/2 与 Gzip。

2. **镜头拉近后帧率骤降（GPU 渲染压力）**
   - 根因：视野内三角面数过多、**GPU 显存被超大未压缩纹理撑爆**、业务标绘 Primitive/Entity 过多 Draw Call 上千。
   - 解决：调大 \`maximumScreenSpaceError\`（如 24～32）减少细分；纹理压缩成 KTX2；模型合批减少 Draw Call；对远距离小模型和标签设置 \`distanceDisplayCondition\` 隐藏；关闭实时阴影。

3. **镜头不动或者鼠标移动也卡（CPU/JS 主线程瓶颈）**
   - 根因：大量 \`Entity\` 或给很多对象用了 \`CallbackProperty(isConstant=false)\` **每帧重建几何顶点数组**（如每帧都在回调里 new Cartesian3 数组导致频繁 GC 垃圾回收和上传 Buffer）；Vue 把 Viewer/Entity 包成了深层 Proxy 响应式对象；MOUSE_MOVE 事件里没节流每秒跑上百次拾取查询。
   - 解决：把 Cesium Viewer 等大对象改为普通变量或 \`markRaw\`；静态几何用合并 \`GeometryInstance\` 的 Primitive 替代 Entity；材质动态效果放到自定义 Shader uniform 里而不是每帧改几何；鼠标拾取加 30～50ms 节流；静态场景开启 \`requestRenderMode: true\`。

4. **鼠标来回平移时模型闪一下（反复消失再出现）或 Network 重复刷同批瓦片**
   - 根因：瓦片缓存上限太小，瓦片刚移出视野就被 LRU 缓存淘汰释放了显存，镜头稍微挪回来又得重新从网络下载并解析（请求去重和缓存失效导致闪烁）。
   - 解决：调大 \`cacheBytes\` 和 \`maximumCacheOverflowBytes\`（增加瓦片驻留显存预算）+ 服务器端开启瓦片 HTTP 强缓存让重拉走浏览器本地缓存 + 合理设置 \`loadSiblings\`。

### 原理剖析

这里补充一个新手很难自己悟出的真相：**很多 Cesium 项目的卡顿不是模型本身太大，而是代码写法导致的“每帧重算几何”**。
在 Cesium 中，如果你给一个面或者线的 \`positions\` 设置 \`CallbackProperty\` 且第二个参数 \`isConstant\` 传 \`false\`，Cesium 内部的 \`StaticGeometryColorBatch\` 或动态批次会认为这是一个**动态几何属性**，每一帧渲染前都会调用你的回调函数拿新坐标、重新执行三角剖分、创建新的 TypedArray 顶点缓冲并上传到 GPU（Dynamic Batching 更新）。哪怕你的回调函数返回的坐标根本没变，只要 \`isConstant=false\` 它每帧都会重算！如果你有 1000 条这样的动态线，每帧 CPU 光做三角剖分和上传缓冲就要花 50ms（帧率上限 20fps）。
正确的做法：颜色或透明度动态变化用材质/uniform 或修改 \`PerInstanceColorAttribute\`；确实只有几十条线动的动态线才单独设 CallbackProperty，静态的线一律 \`isConstant = true\`（常量属性，Cesium 只在创建时生成一次 Buffer，后续每帧直接复用显存里的 Buffer，速度极快）。

另外 Cesium 暴露了一些内部调试统计对象（开发期可查看）：\`scene.primitives.length\`（场景里挂了多少个图元容器）、\`scene.frameState\`（内部字段非公开 API 不要随意依赖生产使用）以及浏览器 Performance 面板里 GC 事件出现的频率——如果火焰图里经常看到大片的黄色 Minor GC 尖刺，基本就是每帧创建太多临时 JS 对象（频繁 new 对象/数组）导致的内存抖动。

### 代码示例

\`\`\`javascript
// 反例与正例对比：动态属性 isConstant 对性能的影响
// ❌ 错误示范：位置根本不变却设为动态(false)，导致 Cesium 每帧都重建这条折线的 Buffer
viewer.entities.add({
  polyline: {
    positions: new Cesium.CallbackProperty(() => {
      return [Cesium.Cartesian3.fromDegrees(114.30, 30.59), Cesium.Cartesian3.fromDegrees(114.32, 30.60)];
    }, false) // false = 每帧重算！
  }
});

// ✅ 正确示范 1：静态位置直接给常量数组（或 CallbackProperty 第二参传 true），只生成一次几何 Buffer
viewer.entities.add({
  polyline: {
    positions: Cesium.Cartesian3.fromDegreesArray([114.30, 30.59, 114.32, 30.60]),
    width: 4
  }
});

// ✅ 正确示范 2：确实需要运动轨迹时，用 SampledPositionProperty 让 Cesium 内部插值，而不是每帧触发几何重建
const positionProperty = new Cesium.SampledPositionProperty();
const start = Cesium.JulianDate.now();
// 预采样时间点位置（每 10 秒一个采样点），Cesium 按当前 clock 平滑插值计算中间帧位置
for (let i = 0; i <= 100; i++) {
  const time = Cesium.JulianDate.addSeconds(start, i * 10, new Cesium.JulianDate());
  positionProperty.addSample(time, Cesium.Cartesian3.fromDegrees(114.30 + i * 0.001, 30.59, 100));
}
viewer.entities.add({
  position: positionProperty, // 动态位置，Cesium 自动插值处理，不用自己写 setInterval
  point: { pixelSize: 12, color: Cesium.Color.RED },
  path: { resolution: 5, width: 2, material: Cesium.Color.CYAN } // 可选显示轨迹尾线
});
viewer.clock.shouldAnimate = true;

// 性能测试辅助：开启帧率显示与在控制台统计 PostRender 平均耗时
viewer.scene.debugShowFramesPerSecond = true;
let lastTime = performance.now();
let count = 0;
let sumFps = 0;
const removeListener = viewer.scene.postRender.addEventListener(() => {
  const now = performance.now();
  const delta = now - lastTime;
  lastTime = now;
  if (delta > 0 && count < 300) { // 统计前300帧平均FPS
    sumFps += 1000 / delta;
    count++;
    if (count === 300) {
      console.log('近300帧平均 FPS:', (sumFps / 300).toFixed(1));
      removeListener(); // 测完注销避免持续开销
    }
  }
});
\`\`\`
`
  },
  {
    id: 'cesium-int-09',
    question: 'Cesium 中拾取（Pick）有几种方式？scene.pick、scene.pickPosition 和 globe.pick（射线法）有什么区别？做空间量测时应该用哪个？',
    tags: ['拾取', '交互', '空间量测', 'pickPosition'],
    difficulty: '高频',
    relatedPointIds: ['cesium-coords-camera-pick'],
    relatedDocs: [{ text: '阅读：Cesium 拾取与交互详解', link: '/gis/cesium-core#coord-camera-pick' }],
    answer: `### 参考答案

Cesium 常用的拾取方式有四种，按原理分为**渲染对象拾取**和**深度/射线位置拾取**两类：

1. **\`scene.pick(windowPosition)\`**：返回鼠标位置**最上层命中的可拾取对象**（Entity、3D Tileset 的 Feature、Primitive）。它回答的是**“点中了哪个对象”**，用来做点击查询属性、选中高亮。
2. **\`scene.drillPick(windowPosition, limit)\`**：穿透拾取。返回该像素位置从近到远命中的**所有重叠对象数组**（前遮挡住的也能拿到）。适合叠在一起的多个图层需要找下面那层（如标签挡住了下面的点图标）时使用。
3. **\`scene.pickPosition(windowPosition)\`**：读取 WebGL **深度缓冲区** 反算出鼠标点所在像素的**精确三维空间坐标（Cartesian3）**。点在楼顶返回楼顶 XYZ，点在墙面上返回墙面 XYZ。它回答的是“这个位置在三维空间的哪里”，**能感知三维模型表面高度**。如果点到了天空没打到任何物体则返回 \`undefined\`。
4. **射线几何求交（\`camera.getPickRay\` + \`globe.pick\` 或 \`camera.pickEllipsoid\`）**：从相机向鼠标方向发射一条射线，与地球表面求几何交点：
   - \`camera.pickEllipsoid\`：只与**光滑椭球面**相交（返回的高度是椭球 0 高度面）。
   - \`scene.globe.pick(ray, scene)\`：与**地球地形表面（含加载的起伏地形高度）**相交。
   - **局限**：射线只跟地球地表面相交，**不会跟三维建筑模型或 3D Tiles 表面相交**——点在屋顶上，算出来的是屋顶下面穿透地面的那个点坐标！

**做空间量测（测距、测面积、测高）应该用哪个？**
做三维场景空间量测（例如测楼高、墙面距离、任意表面路径）首选 **\`scene.pickPosition\`**（能落在模型真实表面），并加一个 \`undefined\` 判空回退：如果点在天空没拾到深度，则回退使用 \`globe.pick\` 取地表交点。只做二维地面距离测量且不开地形时用 \`pickEllipsoid\` 最轻量稳定。

### 原理剖析

为什么 \`scene.pick\` 和 \`scene.pickPosition\` 底层原理不同、结果也会不一致？
- Cesium 的拾取对象是通过**额外的拾取渲染 Pass（Picking Render Pass）** 实现的：它会用一个只输出对象 ID 编码颜色的特殊着色器把场景里的可拾取物体画到离屏 FrameBuffer 中，然后读取鼠标那一个像素的颜色值反推出对象 ID（如果 \`depthTestAgainstTerrain\` 关闭或对象设置了关闭深度测试，被山体挡住的模型也能被 \`scene.pick\` 点到！这就是有时隔着山也能点到山后建筑标签的原因）。
- 而 \`pickPosition\` 是直接从 WebGL **Depth Texture（深度纹理）** 读取该像素的深度值 \`z\`，结合相机的投影矩阵逆矩阵和视图矩阵逆矩阵做**非透视除法反投影（Unproject）** 还原出世界空间坐标。深度纹理记录的是深度缓冲里最近表面的距离——默认只写入开启了深度写入（depthMask=true）的物体，有些半透明对象或不写深度的自定义图元在深度纹理里没有记录，所以 \`pickPosition\` 对这些透明面有时拾不到深度。理解这点后，遇到“为什么点在模型上 pickPosition 返回了地面坐标”就能解释：该半透明模型材质没写深度缓冲，视线穿过它打到了后面的地面深度值。

量测计算时两点间距离公式也要注意：测空间直线距离用 \`Cesium.Cartesian3.distance(p1, p2)\`（欧氏空间直线距离）；测地表面贴地距离（两点间沿地球表面弧长）应该用 \`Cesium.EllipsoidGeodesic\` 计算椭球大地线距离，避免两点高差或地球曲率带来的误差。

### 代码示例

\`\`\`javascript
import * as Cesium from 'cesium';

// 综合最稳健的拾取坐标函数：优先模型表面深度拾取 -> 地形表面射线 -> 椭球射线
function pickBestPosition(viewer, windowPosition) {
  const scene = viewer.scene;
  let cartesian = scene.pickPosition(windowPosition);
  if (!Cesium.defined(cartesian)) {
    const ray = viewer.camera.getPickRay(windowPosition);
    cartesian = scene.globe.pick(ray, scene);
  }
  if (!Cesium.defined(cartesian)) {
    cartesian = viewer.camera.pickEllipsoid(windowPosition, scene.globe.ellipsoid);
  }
  return cartesian || null;
}

// 空间距离量测 Demo：左键加点，实时显示空间距离（米）与地表贴地距离（米）
const positions = [];
const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

handler.setInputAction((movement) => {
  const p = pickBestPosition(viewer, movement.position);
  if (!p) return;
  positions.push(p);

  // 画出刚才点击的位置点
  viewer.entities.add({
    position: p,
    point: { pixelSize: 8, color: Cesium.Color.RED, disableDepthTestDistance: Number.POSITIVE_INFINITY } // 不被遮挡方便看到
  });

  if (positions.length >= 2) {
    const p1 = positions[positions.length - 2];
    const p2 = positions[positions.length - 1];

    // 1. 三维空间直线距离（米，含高度差，适合测斜拉距离）
    const spaceDist = Cesium.Cartesian3.distance(p1, p2);

    // 2. 地表椭球弧线距离（米，忽略高差，适合量测平面距离）
    const carto1 = Cesium.Cartographic.fromCartesian(p1);
    const carto2 = Cesium.Cartographic.fromCartesian(p2);
    const geodesic = new Cesium.EllipsoidGeodesic(carto1, carto2);
    const surfaceDist = geodesic.surfaceDistance;

    console.log(\`空间斜距: \${spaceDist.toFixed(2)} 米, 地表平距: \${surfaceDist.toFixed(2)} 米\`);
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);
\`\`\`
`
  },
  {
    id: 'cesium-int-10',
    question: '三维模型轻量化具体有哪些手段？Draco 压缩和 KTX2 纹理压缩分别解决什么问题？有什么优缺点？',
    tags: ['模型轻量化', 'Draco', 'KTX2', '纹理压缩'],
    difficulty: '进阶',
    relatedPointIds: ['3d-lightweight', '3d-formats-pipeline'],
    relatedDocs: [{ text: '阅读：三维模型轻量化方案', link: '/gis/cesium-advanced#lightweight' }],
    answer: `### 参考答案

三维模型轻量化主要分**几何轻量化**、**纹理轻量化**和**组织结构轻量化（合批/实例化/LOD）** 三部分：

**一、几何轻量化**
- **网格减面（Decimation）**：减少冗余三角形数量（合并同材质细碎构件、简化光滑曲面），直接减少顶点数、Draw Call 和显存 Buffer 占用。
- **几何数据压缩**：
  - **Draco**（Google 开源，glTF 扩展 \`KHR_draco_mesh_compression\`）：对网格的顶点位置、法线、UV 做量化和熵编码压缩。压缩后模型**下载体积可缩小到原 glb 的 10%～25%（4～10 倍压缩率）**，**主要解决“网络传输下载慢”的问题**。缺点是浏览器端需要通过 WebAssembly 解码器解压还原顶点，增加一点客户端 CPU 解码耗时（需部署 draco 解码器静态文件）。
  - **Meshopt**（\`EXT_meshopt_compression\`）：除了压缩率不错，还做顶点缓存局部性重排与量化，解码速度快，适合对加载速度要求高的场景。

**二、纹理轻量化（三维模型显存杀手）**
- **降分辨率**：非特写模型贴图从 4K 降为 1K 或 512；合并零散小贴图为**纹理图集（Texture Atlas）** 减少材质切换。
- **KTX2 / Basis Universal 超压缩纹理**（glTF 扩展 \`KHR_texture_basisu\`）：把图片压缩成 GPU 硬件能**直接采样解码的纹理压缩格式**（如 UASTC 或 ETC1S）。
  - **它解决的核心问题不是下载速度（JPG/PNG 下载本来就不大），而是“GPU 显存占用”！**
  - 普通 PNG/JPG 到浏览器里上传给 GPU 时会解压成未压缩的 RGBA 位图存进显存（一张 4K 纹理占 **67MB 显存**），而 KTX2 在显存里依然是压缩态（一张 4K KTX2 只占约 **5～15MB 显存**，节省 4～8 倍显存！），同时大幅减少纹理带宽读取，提升帧率。
  - 缺点：ETC1S 属于有损压缩，极细文字或规则色块图案可能有轻微压缩伪影（色彩失真或色块），高质量需求场景选 UASTC 模式（体积比 ETC1S 略大但画质好）。

**三、组织结构与流式优化**
- 重复模型用**实例化（GPU Instancing）**；
- 静态独立模型合并批次减少 Draw Call；
- 按空间树构建多级 LOD，远景用低模近景用高模，按 SSE 流式加载。

### 原理剖析

很多开发者会纳闷：“我把 glTF 转成 GLB，然后用工具压缩后，怎么在 Cesium 里加载报 Draco 解码失败？”
因为在 Cesium 里加载带 Draco 扩展的模型时，Cesium 不是自带全部解码逻辑在 JS 主线程里跑的，它要去加载外部的 **draco_decoder.wasm** 文件（通过 WebAssembly 高性能解码），而解码器文件的位置通过 Cesium 的全局配置 \`Cesium.DracoDecodeModule\` 或构建工具插件路径找到。如果你做**离线部署**（断外网）只拷了 \`Build/Cesium\` 的部分目录漏掉了 \`ThirdParty\` 或 \`Workers\` 下的 wasm 文件，或者 Nginx 把 \`.wasm\` 文件的响应 MIME 类型设成了 \`text/plain\`（浏览器要求 \`application/wasm\` 才能走极速 \`instantiateStreaming\` 编译），Draco 解码就会失败导致模型全都不显示。

同理，KTX2 编码模式选择（UASTC vs ETC1S）也对应业务权衡：
- **ETC1S**：压缩率极高（文件最小、显存最小），适合卫星影像纹理、自然风景等颜色平滑的贴图，不适合锐利彩色文字标签。
- **UASTC**：压缩率中等但画质接近原图（保留高对比细节与法线贴图精度），适合建筑立面、设备精细纹理和带文字图案的面板。而且法线贴图（Normal Map）千万不要用普通有损 JPG 压缩——法线 RGB 存的是精确 xyz 方向向量，有损压缩破坏法线向量会导致光照出现诡异的光斑和锯齿！

### 代码示例

\`\`\`bash
# 使用开源 glTF-Transform CLI 工具对模型执行一键几何减面/Draco压缩 + KTX2纹理压缩
# npm install -g @gltf-transform/cli

# 1. 对 glb 做 Draco 几何压缩（通常压缩到原体积 20% 左右）
gltf-transform draco input_model.glb output_draco.glb

# 2. 先做 Draco 压缩再叠加 KTX2 UASTC 纹理压缩（高画质）：
gltf-transform etc1s input.glb output_etc.glb  # 有损超高压缩，适合普通照片贴图
gltf-transform uastc input.glb output_uastc.glb # 高画质压缩，适合精细纹理/法线贴图

# 3. 组合流水线：重排合并顶点 + 简化几何 + 纹理缩放最大1024 + Draco 压缩
gltf-transform resize --width 1024 --height 1024 input.glb tmp1.glb
gltf-transform simplify --ratio 0.5 --error 0.001 tmp1.glb tmp2.glb
gltf-transform draco tmp2.glb final_light.glb
\`\`\`

\`\`\`javascript
// 在 Cesium 离线项目中配置 KTX2 / Draco 支持检查与模型加载
import * as Cesium from 'cesium';

// 检查当前浏览器 WebGL 环境支持哪种压缩纹理格式（KTX2 会自动转码成硬件支持的格式）
// 创建 viewer 前确保 Cesium 静态资源目录包含 Workers 和 ThirdParty（KTX2 转码器和 wasm 都在这些目录下）
const tileset = await Cesium.Cesium3DTileset.fromUrl('/models/final_light/tileset.json');
viewer.scene.primitives.add(tileset);
await viewer.flyTo(tileset);
\`\`\`
`
  },
  {
    id: 'cesium-int-11',
    question: 'Cesium 如何做离线部署（纯内网无互联网环境）？还需要考虑哪些常见问题？（也可结合 GIS 项目常见架构设计来答）',
    tags: ['离线部署', '内网环境', 'GIS架构'],
    difficulty: '进阶',
    relatedPointIds: ['cesium-perf-preload-offline', 'gis-ogc-services', 'gis-tiling-terrain'],
    relatedDocs: [
      { text: '阅读：Cesium 离线部署与预加载', link: '/gis/cesium-advanced#perf-offline' },
      { text: '阅读：主项目架构设计参考', link: '/projects/spatial-platform#architecture' }
    ],
    answer: `### 参考答案

Cesium 默认面向公网设计（默认底图、地形、地名搜索等依赖 Cesium Ion 或 Bing 外网服务），纯内网离线部署的核心原则是**「所有 HTTP 请求不出内网，所有静态资源与数据自托管」**。

完整离线部署的五块拼图：
1. **Cesium 静态资源目录完全本地化**：把 npm 包 \`node_modules/cesium/Build/Cesium\` 下的 **\`Assets\`、\`Widgets\`、\`Workers\`、\`ThirdParty\`** 四个目录完整复制到自己服务器的静态目录（如 \`/cesium/\`），并在加载 Cesium 前设置 \`window.CESIUM_BASE_URL = '/cesium/'\`。重点是不能漏掉 \`Workers\` 和 \`ThirdParty\`（里面有解析几何、Draco 解码、KTX2 转码的 Web Worker 和 wasm 文件，漏掉后模型加载会在控制台报诡异的 Worker 404 或 wasm 加载错误）。
2. **关闭一切外网依赖源**：
   - \`Viewer\` 初始化必须显式传入自己的离线 \`baseLayer\`（例如本地 Nginx 托管的离线 XYZ 瓦片 \`UrlTemplateImageryProvider\`），不能让它默认去连 \`Ion\` 底图；若彻底不用底图图层也可先初始化后再移除默认图层（新版本 Cesium 必须显式配置 baseLayer 防止默认请求 Ion 导致跨域/报错）。
   - 地形传 \`EllipsoidTerrainProvider\`（光滑椭球无地形起伏）或内网自托管的 quantized-mesh 地形服务地址。
   - 关闭 \`geocoder: false\`（默认 Bing 在线地名搜索）、\`baseLayerPicker: false\`（内置底图切换缩略图来自外网）、\`infoBox: false\`（避免默认 iframe 等外部依赖，自定义属性弹窗），自己用 Vue 写业务界面替代。
   - 字体、图标、JS/CSS 库、开源组件包全部通过 npm 本地打包，禁止页面里引用公网 CDN（如 unpkg、jsdelivr、百度地图在线脚本）。
3. **离线地图数据自托管**：离线影像瓦片（XYZ/TMS 格式 \`{z}/{x}/{y}.png\`）、离线地形（CTB 切的 \`quantized-mesh\` 含 \`layer.json\`）、离线三维模型（3D Tiles 的 \`tileset.json\` 和 \`.b3dm\`/\`.glb\`）放在内网文件服务器上，由 **Nginx** 做静态 HTTP 服务直接分发（Nginx 分发静态瓦片比 Java 后端转发快得多，Java 后端只负责业务接口和空间查询鉴权）。
4. **配置正确的 Nginx MIME 与跨域**：确保 \`.wasm\` → \`application/wasm\`、\`.json\` → \`application/json\`、\`.pbf\` → \`application/x-protobuf\`、\`.glb\` → \`model/gltf-binary\`（或 application/octet-stream）。若瓦片和页面不同源（不同端口/IP），配置 CORS 响应头 \`Access-Control-Allow-Origin\`，或全部走 Nginx 同源反向代理。Cesium 自带的版权信息 Credit 图标也指向本地静态路径。
5. **内网空间数据服务**：矢量业务数据放内网 **PostgreSQL/PostGIS** 或内网 GeoServer，由 Java Spring Boot 后端封装业务 API 与矢量瓦片接口供内网访问，前端交互标绘数据存本地业务库。如果需要海量卫星底图（几十 TB 级）内网发布，存储上建议用 **MBTiles（SQLite 单文件存储所有瓦片）** 避免 Windows 文件系统下数千万小文件复制慢、磁盘碎片和杀毒卡顿问题。

### 原理剖析与 GIS 项目常见架构设计（合并考点）

**为什么三维离线部署比二维 OpenLayers 离线多那么多坑？**
因为三维数据链路过长且解码依赖特殊二进制：二维地图瓦片就是图片 PNG，Nginx 直接返回即可；三维瓦片（3D Tiles / Terrain）涉及多级 \`tileset.json\` 相对路径解析（每个 \`.b3dm\` URL 相对于它所在 \`tileset.json\` 的目录层级拼接，如果你把 Nginx 配了反向代理 rewrite 重写错了路径，子瓦片就会 404）、Worker 线程脚本跨域（浏览器安全规定创建 Web Worker 脚本必须与主页面同源，跨域加载 Worker JS 需要用 Blob URL 包装，Cesium 内部已处理 blob 包装但必须保证基础路径正确），以及 WebAssembly 严格 MIME 检查。

**面试延伸到「GIS / 三维可视化项目常见架构怎么设计」的标准回答框架**（可画分层图口述）：
1. **感知/数据层**：测绘源数据（倾斜摄影 OSGB、无人机影像、激光点云 LAS、矢量 SHP、DEM）与物联网/业务实时数据（设备 GPS、传感器状态）。
2. **数据治理与存储层**：用 GDAL/OGR、QGIS、PDAL 做清洗、坐标系统一（统一到 CGCS2000 / WGS84）、格式转换与轻量化切片（3D Tiles、quantized-mesh 地形、栅格瓦片/MBTiles）；存储选型——空间矢量与业务数据入 **PostgreSQL/PostGIS**，栅格切片与 3D Tiles 静态文件放文件存储/MinIO/Nginx 目录，热点缓存入 **Redis**。
3. **服务发布与后端业务层**：静态瓦片和 3D Tiles 由 **Nginx / 对象存储** 高性能直接分发；标准 OGC 服务（WMS/WMTS 按需制图、WFS 查询）由 **GeoServer** 承担；业务权限、图层管理、复杂空间分析、MVT 矢量瓦片与数据导入任务由 **Java Spring Boot + Spring Security + RabbitMQ** 提供（解耦重计算异步任务）。
4. **前端可视化与交互层**：二维态势地图用 MapLibre/OpenLayers 渲染 MVT 瓦片，三维地球场景用 **Cesium** 加载 3D Tiles、地形与影像图层叠加，业务大屏用 Vue 3 承载交互面板与图表联动。

### 代码示例

\`\`\`javascript
// 纯内网离线初始化 Cesium 的完整安全配置（不出现任何外网请求）
import * as Cesium from 'cesium';

// 注意：必须在加载 Cesium 或初始化 Viewer 前定义（Vite 中可在 index.html script 里先写 window.CESIUM_BASE_URL='/cesium/'）
window.CESIUM_BASE_URL = '/cesium/';

function createOfflineViewer(containerId) {
  // 使用本地内网瓦片图层作为底图，绝不让它去请求默认 Ion/Bing 底图
  const offlineBaseProvider = new Cesium.UrlTemplateImageryProvider({
    url: 'http://192.168.1.100/tiles/{z}/{x}/{y}.jpg', // 内网自托管离线切片地址
    minimumLevel: 0,
    maximumLevel: 17
  });

  const viewer = new Cesium.Viewer(containerId, {
    // 显式指定离线底图图层（Cesium 1.104+ 推荐传 ImageryLayer）
    baseLayer: new Cesium.ImageryLayer(offlineBaseProvider),
    // 显式指定光滑椭球地形（不请求 Cesium World Terrain 外网地形）
    terrain: new Cesium.Terrain(new Cesium.EllipsoidTerrainProvider()),

    // 关闭所有可能访问外网或包含外部资源的默认控件
    geocoder: false,          // 关闭在线 Bing 搜索
    baseLayerPicker: false,   // 关闭默认在线底图选择器
    sceneModePicker: true,    // 本地控件保留
    navigationHelpButton: false,
    animation: false,
    timeline: false,
    fullscreenButton: false,
    homeButton: false,
    infoBox: false,           // 自定义 Vue 属性弹窗替代
    selectionIndicator: false,

    // 性能与按需渲染
    requestRenderMode: true,
    maximumRenderTimeChange: Infinity
  });

  // 地形遮挡开关与抗锯齿
  viewer.scene.globe.depthTestAgainstTerrain = true;
  viewer.scene.postProcessStages.fxaa.enabled = true;

  return viewer;
}
\`\`\`

\`\`\`nginx
# 内网 Nginx 托管三维 3D Tiles 与地形服务（含正确的 MIME 和缓存策略）
http {
    include       mime.types;
    default_type  application/octet-stream;

    types {
        application/wasm           wasm;
        application/json           json;
        model/gltf-binary          glb;
        application/x-protobuf     pbf mvt;
        application/octet-stream  b3dm i3dm pnts terrain cmpt;
    }

    server {
        listen 80;

        # 跨域设置（如果前端独立端口）
        add_header Access-Control-Allow-Origin "*" always;
        add_header Access-Control-Allow-Methods "GET, OPTIONS" always;

        # 3D Tiles 静态三维模型目录（开启浏览器缓存加速二次浏览）
        location /3dtiles/ {
            alias /data/spatial/3dtiles/;
            expires 7d;
            gzip on; # 对 tileset.json 等文本 gzip 压缩（已压缩的 b3dm 内部逻辑不受影响）
            gzip_types application/json;
        }

        # quantized-mesh 离线地形目录
        location /terrain/ {
            alias /data/spatial/terrain/;
            expires 30d;
        }
    }
}
\`\`\`
`
  }
]

export const sets = [
  {
    slug: 'gis-basics',
    title: 'GIS 基础、坐标系与服务八股',
    category: 'gis-cesium',
    description: '覆盖 GIS 基本概念、地理与投影坐标系（WGS84/CGCS2000/Web Mercator）、EPSG、GeoJSON、WMS/WFS/WMTS/XYZ/TMS、矢量与栅格、PostGIS 空间查询与索引、GeoServer、空间分析、地形与矢量切片 11 道高频精解。',
    questions: gisBasicsQuestions
  },
  {
    slug: 'cesium-interview',
    title: 'Cesium、3D Tiles 与性能优化八股',
    category: 'gis-cesium',
    description: '覆盖 Cesium Entity/Primitive 取舍、渲染流程、3D Tiles 加载机制、LOD 与 SSE 推导、大规模场景性能优化、相机与坐标转换、倾斜摄影单体化加载、性能排查四步法、拾取方式区别、轻量化与纯内网离线部署及 GIS 项目架构 11 道精解。',
    questions: cesiumInterviewQuestions
  }
]
