// GIS 与 Cesium 进阶题库（ESM）
// 参考近期 GIS 研习社、WebGIS/三维面经中的高频真题补写，API 均按 Cesium 现代版本核实。

export const sets = [
  {
    slug: 'gis-webgis-engineering-plus',
    title: 'WebGIS 工程、坐标偏移与空间数据排障',
    category: 'gis-cesium',
    description: '补齐国内坐标系偏移排查、超大 GeoJSON 优化、Leaflet/OpenLayers/MapLibre 选型与核心类、天地图接入、瓦片金字塔与 85.05 截断、PostGIS 不走索引排查、动态投影、WFS 性能、Shapefile 入库坑与单体化裁剪。',
    questions: [
      {
        id: 'gis-webgis-plus-01',
        question: '地图上叠加业务数据出现偏移怎么排查？WGS84、GCJ-02、BD-09、CGCS2000 什么关系？',
        tags: ['坐标偏移', 'GCJ-02', 'CGCS2000', '天地图'],
        difficulty: '高频',
        answer: `### 参考答案
- 四种常见坐标系区分：
  - **WGS84**：全球 GPS 原始大地坐标系（经纬度，如 GPS 芯片输出、GPS 轨迹点）。Cesium 原生内部地理基准就是 WGS84 椭球（或厘米级差异的 ITRS/GCRS 惯性系转换）。
  - **CGCS2000（EPSG:4490）**：中国国家大地坐标系（2000 国家大地坐标系），属于地心坐标系，椭球参数与 WGS84 极其接近（扁率与长半轴微差在米级～厘米级以内），国土空间规划、自然资源业务数据主流使用 CGCS2000。
  - **GCJ-02（火星坐标系）**：国家测绘局制定的对经纬度进行非线性加偏加密后的坐标体系，**高德地图、腾讯地图、国内版 Google 地图**使用。相对 WGS84 在国内不同地区存在约 100～600 米方向与大小不规则的非线性偏移。
  - **BD-09（百度坐标系）**：在 GCJ-02 基础上再做一次二次加密偏移的坐标系，仅用于**百度地图** SDK 与服务。所以转换链通常是：\`BD-09 → GCJ-02 → WGS84\`（而不是直接 BD-09 转 WGS84）。
- 偏移现象分类诊断（面试官最爱听「按偏移特征定位根因」）：
  1. **固定偏移约 300～600 米，且方向随位置变化不规则**：业务 GPS 数据是 WGS84，叠加到了 GCJ-02 底图（高德/腾讯）上；或者反过来把 GCJ-02 底图加载到了 Cesium WGS84 球上（Cesium 加载高德瓦片图层时国内范围瓦片自带加偏，与真实地形/3D Tiles 错开）。处理：统一数据源基准——WGS84 数据在 GCJ-02 底图上显示，需在前端或服务端对坐标做公开的坐标系纠偏转换；严格国土测绘项目遵守相关测绘管理规范使用合法审定的标准地图服务与坐标基准。
  2. **全球只有某个区域偏、其他地方完全对齐**：投影参数错了——比如 CGCS2000 3 度带高斯投影（带号 38 中央经线 114°）被误认成 6 度带或没有加带号（投影坐标 X 前有 38 百万米带号前缀导致东移 38,000,000 米偏出十万八千里）。
  3. **整体固定偏移几米～几十米（点贴不到路或楼顶上）**：① 高程基准搞混（椭球高 vs 海拔正常高，正常高比椭球高在华中地区低约 -10～-20 米，用错导致三维模型悬浮或钻地）；② 坐标精度舍入过大（经纬度只保留 3 位小数 \`116.123\`，1 位小数是 10km，3 位小数精度就到 **~111 米**，正确经纬度应至少保留 6 位小数精度到 0.1 米）；③ 数据本身几何简化误差。
  4. **数据飞到几内亚湾（0,0）附近或地图不可见**：经纬度顺序写反（GeoJSON 规范是 \`[lon, lat]\`，后端数据字段 \`lat\` 在前 \`lon\` 在后被直接当 \`[x, y]\` 传入，纬度 116° 超出 ±90° 范围甚至直接报错），或把投影米制坐标（如 \`12958160\`）当经纬度（-180～180°）传给地图导致坐标溢出。
- 标准排查三步：① 先检查数据坐标值的范围（经度 ∈ [-180,180]、纬度 ∈ [-90,90]；米制 Web 墨卡托在 ±20037508 内）；② 确认图层本身的坐标系定义（\`.prj\` 文件或 EPSG SRID）与底图坐标系是否一致；③ 检查是否存在重复转换（例如前端已经转过一次 GCJ-02，后端又转了一次导致二次加偏）。

### 原理剖析
为什么 GCJ-02 加偏不能用简单的「四参数线性平移」消掉？因为 GCJ-02 的偏移函数是**非线性的多项式与正弦扰动叠加**（对经度、纬度分别做与经纬度位置相关的非线性变换，且加入随坐标平方根变化的正弦扰动），北京偏 550 米方向东北，上海可能偏 480 米方向东偏南——整块区域平移一个固定 (dx, dy) 只能对齐某一个点，周围还是会歪。所以公开常用纠偏算法是对正向加偏函数做**逆向迭代求解**（假设偏移量 δ = target - current，通过 \`guess' = guess + (target - wgs84Forward(guess))\` 迭代 3～5 次收敛到厘米级精度的反解坐标）。

### 代码示例
\`\`\`javascript
// 检查一组坐标数值是否符合经纬度量级，快速定位经纬度反了或单位错了
function sanityCheckLonLat(lon, lat) {
  if (Math.abs(lon) > 180 && Math.abs(lat) <= 90) {
    console.warn('经纬度顺序疑似写反或使用了投影米制坐标:', lon, lat);
  }
  // GeoJSON / Cesium.fromDegrees 严格遵循 (longitude, latitude) 即 (x=lon, y=lat)
  if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
    throw new Error('超出经纬度合法范围: ' + lon + ', ' + lat);
  }
}

// 计算经纬度四舍五入精度对应的地面距离误差（赤道处估算）
// 保留 n 位小数对应的经向误差：180 / 10^n 度 * 111320 米
function decimalPrecisionMeters(decimals) {
  return (180 / Math.pow(10, decimals)) * 111320;
}
console.log(decimalPrecisionMeters(3).toFixed(1)); // ~111.3 米（3 位小数根本不够定位精度！）
console.log(decimalPrecisionMeters(6).toFixed(3)); // ~0.111 米（6 位小数厘米/分米级够用）
\`\`\`

### 常见追问
「EPSG:4490（CGCS2000 地理坐标系）和 EPSG:4326（WGS84）能不能在 Web 端近似混用？」——由于椭球参数差异极小（同点经纬度差通常在毫米～厘米量级），普通 Web 展示量级可以把 CGCS2000 经纬度直接放在 WGS84 投影底图上显示，但在国土测量、面积量算和 PostGIS 空间索引精确查询里仍应显式声明正确 SRID 并做正规转换。`,
        relatedPointIds: ['gis-concepts', 'gis-coordinate-projection', 'gis-coord-transform'],
        relatedDocs: [
          { text: '阅读：坐标系与投影：WGS84、CGCS2000、Web Mercator', link: '/gis/fundamentals#projection' },
          { text: '阅读：经纬度与平面坐标转换', link: '/gis/fundamentals#coord-convert' }
        ]
      },
      {
        id: 'gis-webgis-plus-02',
        question: '前端加载超大 GeoJSON（几十万到上百万个要素）卡死白屏怎么优化？什么时候该改用矢量瓦片？',
        tags: ['GeoJSON', '性能优化', '矢量瓦片', 'Web Worker'],
        difficulty: '高频',
        answer: `### 参考答案
按「网络传输 → 数据体量 → 解析计算 → 渲染管线」四层逐层拆解：
1. **网络与传输层减量**：
   - 剔除前端用不到的属性字段（有些业务导出的 GeoJSON 把整条记录所有 varchar 字段塞进去，体积翻 5 倍）；坐标精度只保留 5～6 位小数（7 位以上纯属浪费字符串字节）。
   - 开启 HTTP Gzip / Brotli 压缩（GeoJSON 是高度重复的纯文本，压缩比通常能到 **1/5～1/10**）。
2. **数据几何层减量（不做空间过滤是最大浪费）**：
   - 服务端按当前地图视野范围（BBox 视口范围查询）和缩放级别过滤——全国 200 万个 POI 缩放级别 5 时根本不该把全国数据下发，只返回视口内或聚合格网点。
   - **几何抽稀简化**：面/线数据用**道格拉斯-普克（Douglas-Peucker）算法**在服务端按当前比例尺容差抽稀顶点（远景地图 1 个屏幕像素都容不下顶点间距时，成千上万条折线顶点全是白传的，容差取当前分辨率米/像素的一半视觉效果无损）。可用 PostGIS 的 \`ST_SimplifyPreserveTopology(geom, tolerance)\` 在 SQL 查询时直接简化并保证拓扑不破裂（重要：普通 ST_Simplify 多边形相邻边界各自简化后会出现缝隙，PreserveTopology 更好，拓扑极度严格用 ST_SimplifyVW 或拓扑切分矢量瓦片）。
3. **解析与计算层（防主线程长任务卡死 UI）**：
   - 把 \`JSON.parse\`、坐标系转换（proj4）、属性过滤放到 **Web Worker** 线程执行，主线程只接收解析后的 TypedArray 或渲染指令，避免 200ms～3s 的主线程冻结导致点击/拖动无响应（INP 指标崩掉）。
   - 使用流式 JSON 解析（或让后端直接返回二进制 **FlatBuffers / GeoPackage 查询结果 / Protobuf / MVT**），避免一次性在堆内存构造百万个 JS Object 引发堆内存暴涨与频繁 GC。
4. **渲染层优化**：
   - 点位聚合（Cluster）：缩略比例尺下把相邻点聚合成一个带数量徽标的聚合点（OpenLayers \`ol/source/Cluster\`、MapLibre cluster: true），镜头放大到街道级别才展开真实点。
   - 渲染引擎升级：DOM 节点画 marker 上限大概几百～几千个就会卡死（DOM 重排太重）；改用 Canvas 2D（如 Leaflet preferCanvas、OL Canvas Renderer）能画几万～十万个点；上十万～百万级点必须上 **WebGL 图层**（deck.gl ScatterplotLayer、MapLibre GL、Three.js/Cesium PointPrimitiveCollection）。
   - 分级渐进加载：先加载概览低精度 GeoJSON 渲染首屏，后台空闲时（\`requestIdleCallback\`）再补充详细数据。

经验分界线（面试可给量级参考）：**1～3 万个简单要素以内直读 GeoJSON 体验最好；5～10 万个要素必须做字段裁剪/简化/聚合/Worker 解析；超过 10～20 万个多边形顶点密集要素或全市/全国路网，直接切换服务端矢量瓦片（MVT）+ 客户端按瓦片加载，不要硬塞 GeoJSON。**

### 原理剖析
为什么矢量瓦片在十万级以上要素时碾压 GeoJSON？核心在于**网络传输量与视口无关**——GeoJSON 一旦请求就是把全量对象下载下来，之后无论用户怎么缩放，都重复渲染所有对象；而矢量瓦片把空间按 XYZ 瓦片金字塔切分并预先简化到对应层级的精度，用户看 z=12 级只下载视野覆盖的约 4×4=16 个瓦片（每个瓦片 gzip 后几十 KB），浏览器只解析当前可视区域的几百～几千个矢量几何，而且 MapLibre/Mapbox 在 WebGL 端还会用 SDF（有向距离场）把几何几何三角形化一次后缓存在 GPU 显存里，缩放平移只是矩阵变换不再重新解析 JSON！这也是为什么天地图、高德底图在海量数据下依然流畅的原因。

### 代码示例
\`\`\`sql
-- PostGIS 服务端按视口范围 + 当前层级容差简化 + 只取必要字段（避免全表导出百万行）
SELECT id, name, ST_AsGeoJSON(
         ST_SimplifyPreserveTopology(geom, 0.0005),
         6  -- 坐标保留 6 位小数，控制 JSON 体积
       ) AS geojson
FROM poi_table
WHERE geom && ST_MakeEnvelope(116.2, 39.8, 116.5, 39.95, 4326) -- 先用 && 命中 GiST 外包框索引
LIMIT 5000;
\`\`\`
\`\`\`javascript
// 前端 Web Worker 内做 JSON 解析，避免阻塞主线程交互
// geojson-worker.js
self.onmessage = function (e) {
  const { rawText, bbox } = e.data;
  const fc = JSON.parse(rawText); // 大文本解析在 Worker 线程完成
  const filtered = {
    type: 'FeatureCollection',
    features: fc.features.filter(f => {
      const c = f.geometry.coordinates;
      return c[0] >= bbox[0] && c[0] <= bbox[2] && c[1] >= bbox[1] && c[1] <= bbox[3];
    })
  };
  self.postMessage(filtered); // 也可将扁平坐标放入 Float32Array 用 Transferable 零拷贝 postMessage 传回
};

// 主线程调用
// worker.postMessage({ rawText, bbox: [116.2, 39.8, 116.5, 39.95] });
\`\`\`

### 常见追问
「Leaflet 用 L.geoJSON 默认为什么点少也偶尔卡？」——Leaflet 默认用 L.Marker（基于 HTML DOM divIcon）渲染 Point，几千个 DOM 节点每次地图平移都要重排重绘；改用 \`L.geoJSON(data, { pointToLayer: (f, latlng) => L.circleMarker(latlng) })\` 配合 renderer: L.canvas() 立刻快一个数量级。`,
        relatedPointIds: ['gis-vector-raster', 'gis-spatial-index-analysis', 'gis-postgis', 'gis-tiling-terrain'],
        relatedDocs: [
          { text: '阅读：矢量数据与栅格数据、GeoJSON / Shapefile / GeoTIFF', link: '/gis/fundamentals#data-models' },
          { text: '阅读：PostGIS 空间查询与空间索引', link: '/gis/tools-data#postgis' }
        ]
      },
      {
        id: 'gis-webgis-plus-03',
        question: 'Leaflet、OpenLayers、Mapbox GL JS（MapLibre GL）和 Cesium 怎么选？OpenLayers 核心对象有哪些？',
        tags: ['Leaflet', 'OpenLayers', 'Mapbox', '选型'],
        difficulty: '高频',
        answer: `### 参考答案
| 对比维度 | Leaflet | OpenLayers (OL) | Mapbox GL JS / MapLibre GL | Cesium |
| --- | --- | --- | --- | --- |
| 核心定位 | 轻量级二维交互地图库 | 专业级全功能二维 GIS 库 | WebGL 矢量切片地图渲染引擎 | 全球级三维数字地球（3D GIS） |
| 渲染方式 | DOM（Marker）+ Canvas/SVG 矢量 | Canvas 2D / WebGL 渲染器 | **WebGL**（几何三角形化在 GPU 渲染） | **WebGL**（三维地球椭球 + 3D Tiles） |
| 投影与坐标系支持 | 默认 EPSG:3857，支持通过 proj4leaflet 扩展有限自定义投影 | **最强**，原生支持任意自定义投影（配合 proj4js 注册 EPSG），多层不同投影无缝转换（ol/proj） | 传统以 Web Mercator（3857）为核心（新版本支持 globe 球面与 partial 投影但非通用投影引擎） | 全球 WGS84 地心三维坐标（ECEF）与局部 ENU |
| OGC 协议支持 | 基础插件支持 WMS/WMTS，WFS 需额外处理 | **原生最全**：WMS/WMTS/XYZ/WFS/WCS、ArcGIS REST 都有成熟 Source 类 | 瓦片为主，支持 GeoJSON/vector tile，WFS/WMS 需拼 URL 处理 | 支持 WMS/WMTS 影像图层与 3D Tiles，WFS 不原生内置需转 GeoJSON/实体 |
| 矢量编辑与空间交互 | 基础绘制靠插件（Leaflet.draw / Geoman），复杂拓扑编辑弱 | **工业级编辑交互**：ol/interaction 自带 Draw、Modify、Snap、Select、Translate，支持复杂拓扑约束 | 需配合 TerraDraw / Mapbox GL Draw 插件，编辑复杂拓扑弱于 OL | 三维标绘与空间分析为主 |
| 包体积与上手 | 核心约 40KB gzip，API 极简，上手极快 | 核心较大（按需 import 可裁剪），概念多学习曲线陡 | 核心 ~200KB+ gzip，需要理解和编写 Map Style JSON 样式规范 | 包体积与初始化最重，需要配 CESIUM_BASE_URL 静态资源 |
| 适用场景 | 后台管理系统嵌个点位图、简单轨迹展示、移动端轻量地图 | 国土/规划/市政/水利行业 GIS 平台，复杂空间查询编辑、多投影底图混搭、WFS 要素服务 | 互联网级别精美底图、海量实时 POI 渲染、数据可视化大屏二维/2.5D 视角 | 数字孪生城市、倾斜摄影三维、BIM 叠加、卫星轨迹、应急三维指挥 |

Mapbox GL JS 与 MapLibre GL 的关系：Mapbox GL JS 自 v2 起改为**非开源专有许可证**（闭源商业授权，按量收费），社区基于最后一个开源 BSD 许可证的 Mapbox GL v1.13 分支 fork 出了 **MapLibre GL JS**（MIT 开源协议，Linux 基金会维护），两者 API 高度兼容，国内政企项目要求完全自主可控或避免商业授权费时通常优先选 MapLibre GL JS。

OpenLayers 核心对象关系（必背结构化链）：
\`Map（地图容器，组合 View 与 Layer 集合，监听事件与渲染循环）\` → 包含 \`View（视图状态：center 中心坐标、zoom/resolution 缩放分辨率、projection 投影）\` 和多个 \`Layer（图层）\` → 每个 \`Layer\`（TileLayer 栅格图层 / VectorLayer 矢量图层）绑定一个 \`Source（数据源：OSM/XYZ/WMTS 瓦片源 或 VectorSource 矢量要素源）\`；矢量源里装的是 \`Feature（要素：几何 geometry + 属性 attributes）\`，几何用 \`Style（样式：Fill/Stroke/Icon/Text）\` 渲染；地图交互挂载在 \`ol/interaction\` 上（如 \`Draw\` 绘制、\`Modify\` 编辑顶点、\`Snap\` 捕捉已有要素顶点，注意 Snap 要加在 Modify 之后保证吸附优先），叠加控件是 \`ol/control\`（ScaleLine、FullScreen、OverviewMap）。

### 原理剖析
为什么 OpenLayers 做复杂行业项目比 Leaflet 顺手？因为 OL 从一开始就按「**投影无关的空间引擎**」设计：地图的 View 只有一个目标投影（例如 CGCS2000 投影 EPSG:4547），不管你加载的是 EPSG:3857 瓦片、EPSG:4490 的 GeoJSON 还是本地自定义米制坐标图层，OL 会在图层的 Source 读取和渲染管线里自动按各自投影做坐标变换（View 与 Data projection 分离），并且 Map 的 resolution（分辨率，米/像素）与瓦片矩阵尺度天然对齐，不会出现 Leaflet 默认 CRS 固定只能兼容少数投影的问题。反过来代价就是 OL 概念链长（必须搞清 Map-View-Layer-Source-Feature-Style 的分离），Leaflet 直接 \`L.map('id').setView([lat,lng], zoom)\` 三行就能出图。

### 代码示例
\`\`\`javascript
// OpenLayers 标准分层与编辑交互组合（OL 6/7/8+ 通用模块化写法）
import Map from 'ol/Map';
import View from 'ol/View';
import TileLayer from 'ol/layer/Tile';
import VectorLayer from 'ol/layer/Vector';
import XYZ from 'ol/source/XYZ';
import VectorSource from 'ol/source/Vector';
import Draw from 'ol/interaction/Draw';
import Modify from 'ol/interaction/Modify';
import Snap from 'ol/interaction/Snap';
import { Style, Stroke, Fill } from 'ol/style';

const drawSource = new VectorSource();

const map = new Map({
  target: 'map-container',
  layers: [
    new TileLayer({
      source: new XYZ({ url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png' })
    }),
    new VectorLayer({
      source: drawSource,
      style: new Style({
        stroke: new Stroke({ color: '#0d9488', width: 3 }),
        fill: new Fill({ color: 'rgba(13, 148, 136, 0.2)' })
      })
    })
  ],
  view: new View({ center: [12956000, 4825600], zoom: 11 }) // EPSG:3857 米制坐标
});

const modify = new Modify({ source: drawSource });
const draw = new Draw({ source: drawSource, type: 'Polygon' });
const snap = new Snap({ source: drawSource });
// 交互顺序：先 Modify，再 Draw，最后 Snap（确保最后吸附正确顶点）
map.addInteraction(modify);
map.addInteraction(draw);
map.addInteraction(snap);
\`\`\`

### 常见追问
「OpenLayers 的 zoom 和 resolution 是什么关系？」——View 默认 maxResolution 是第一级瓦片宽度除以瓦片像素尺寸，zoom 为整数层级时 resolution = maxResolution / 2^zoom，单位是「地图投影单位/像素」（如 EPSG:3857 下就是米/像素），OL 比 Leaflet 更允许小数级 resolution 和任意 zoom 平滑缩放。`,
        relatedPointIds: ['gis-ogc-services', 'gis-coordinate-projection', 'gis-vector-raster'],
        relatedDocs: [
          { text: '阅读：OGC 标准：WMS、WFS、WMTS、XYZ、TMS', link: '/gis/fundamentals#ogc' },
          { text: '阅读：GIS 基本概念与空间参考', link: '/gis/fundamentals#gis-basics' }
        ]
      },
      {
        id: 'gis-webgis-plus-04',
        question: '前端怎么正确接入天地图服务？常见的瓦片加载不出、错位、压盖问题原因是什么？',
        tags: ['天地图', 'WMTS', '经纬度投影', 'Web墨卡托'],
        difficulty: '高频',
        answer: `### 参考答案
天地图是国家地理信息公共服务平台提供的在线地图服务，国内 WebGIS 项目最常接的免费权威底图（需申请开发者密钥 tk）。
- 先分清天地图两套投影系列（**接错系列 100% 错位或空白**）：
  1. **经纬度直投（地理坐标系，服务后缀 \`_c\`）**：坐标参考为 CGCS2000 / WGS84 经纬度（EPSG:4490 / EPSG:4326），服务名如 \`vec_c\`（矢量底图）、\`cva_c\`（中文注记）、\`img_c\`（影像）、\`cia_c\`（影像注记）。对应的 WMTS **TileMatrixSet 参数是 \`c\`**，TileMatrix 名称为 \`1, 2, ... 18\`（从 1 级开始，且 1 级全球横向有 2 张瓦片即 2×1 矩阵！原点 (-180, 90)）。
  2. **球面墨卡托投影（Web Mercator，服务后缀 \`_w\`）**：投影坐标系 EPSG:3857（天地图官方代号 EPSG:900913），服务名如 \`vec_w\`、\`cva_w\`、\`img_w\`、\`cia_w\`。**对应 WMTS TileMatrixSet 参数是 \`w\`**，标准 XYZ 行列号（z=0 起全球 1 张瓦片，TileMatrix 就是 z 值），前端 OL Mapbox/Cesium 默认 Web 墨卡托底图直接接 \`_w\` 最省事。
- 两种主流加载方式：
  - **XYZ 直连模板**（简单好用，OL/Cesium 通用）：\`https://t{s}.tianditu.gov.cn/vec_w/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=vec&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=你的密钥\`（注意 \`LAYER\` 参数是图层英文名 vec/img/cia/cva，而 \`TILEMATRIXSET\` 是 c 或 w）。
  - **WMTS 能力文档驱动（OL WMTS source）**：先请求 \`GetCapabilities\` 获取图层完整的 TileMatrixSet 定义（分辨率列表、矩阵范围、原点 topLeftCorner），用 \`WMTS.optionsFromCapabilities()\` 自动生成配置，最规范不容易错行/列号。
- 常见坑与解决方案：
  1. **tk 鉴权失败 / 403 / 返回「密钥无效或请求超限」**：① tk 未开启「浏览器端」类型权限；② 申请的 tk 绑定了特定 **Referer 域名白名单**，本地 \`localhost\` 或部署新 IP 域名不在白名单里直接拒绝——去天地图控制台「应用管理」核对域名白名单；③ 免费个人开发者有**每日配额与并发 QPS 限制**（如日请求配额、单 IP 并发瓦片数上限），大批量压测或用户量大时会被限流 429。
  2. **浏览器报跨域 CORS / 子域负载不均**：天地图有 \`t0\`～\`t7\` 共 8 个子域，配置 XYZ URL 时用 \`t{s}\` 轮询子域分摊浏览器单域名并发限制（HTTP/1.1 下单域名 6 连接）与服务器负载；设置图片 \`crossOrigin: 'anonymous'\` 否则后续前端导出地图画布截图（canvas.toDataURL）会报 **Tainted canvas（画布被污染）** 安全错误。
  3. **注记层压盖业务图层（字盖住了标注点或反过来）**：天地图分成「底图层（vec/img）」和「注记层（cva/cia）」两层。如果注记层加得早、业务标注层加在后面，业务点会盖住中文地名；正确做法是在业务图形图层之上再叠加一层注记层，或者把业务标注放到自定义顶部图层（ OL 渲染顺序由 layers 数组顺序决定，Cesium 由 imageryLayers.addImageryProvider 添加顺序决定，index 越大越靠上）。
  4. **偏移问题**：天地图官方服务（国家测绘地理信息局权威发布）采用 **CGCS2000** 基准（无 GCJ-02 火星加偏！），所以在 \`_w\` 系列 Web 墨卡托下与标准 WGS84 GPS 坐标基本吻合（毫米/厘米级椭球差）；而高德/谷歌国内版底图自带 GCJ-02 加偏，把天地图 \`_w\` 和高德底图叠在一起，反而会出现「天地图和 GPS 对齐、高德底图和它们偏 500 米」的现象——一定要分清是谁偏！

### 原理剖析
天地图 \`_c\` 经纬度瓦片为什么 1 级是 2×1 张而不是 1×1 张？因为全球经纬度范围是 360° 经度 × 180° 纬度（宽高比严格 2:1），若每个瓦片是 256×256 正方形像素，则 1 张正方形瓦片只能覆盖 180°×180°（只能装下赤道半个地球跨度的一半矩形），所以在地理坐标系瓦片金字塔第 1 层（含 layer 0 深度约定）全球需要横向 2 张、纵向 1 张瓦片覆盖 360°×180°，分辨率公式和 Web 墨卡托不同。OL 的 \`getProjection('EPSG:4326')\` 内置瓦片网格 tileGrid 已经处理了这个 2×1 矩阵结构，用 WMTS GetCapabilities 自动解析就不用手算矩阵。

### 代码示例
\`\`\`javascript
// OpenLayers 接入天地图影像（球面墨卡托 _w）+ 中文注记 _w，兼容大屏导出截图
import TileLayer from 'ol/layer/Tile';
import XYZ from 'ol/source/XYZ';

const TIANDITU_KEY = '在这里填入你自己的tk';

function createTiandituLayer(layerName) {
  return new TileLayer({
    className: 'tianditu-' + layerName,
    source: new XYZ({
      // img: 影像, vec: 矢量, cia: 影像注记, cva: 矢量注记
      url: 'https://t{0-7}.tianditu.gov.cn/' + layerName + '_w/wmts?SERVICE=WMTS&REQUEST=GetTile' +
           '&VERSION=1.0.0&LAYER=' + layerName + '&STYLE=default&TILEMATRIXSET=w&FORMAT=tiles' +
           '&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&tk=' + TIANDITU_KEY,
      crossOrigin: 'anonymous', // 关键：允许跨域瓦片画进 Canvas 且不被污染，支持导出图片
      maxZoom: 18
    })
  });
}

// layers 顺序：影像底图在下 -> 业务标注图层 -> 中文注记层在最上方（或按需求放底图上）
const imageryLayer = createTiandituLayer('img');
const annotationLayer = createTiandituLayer('cia');
\`\`\`
\`\`\`javascript
// Cesium 加载天地图 Web 墨卡托影像（WebMapTileServiceImageryProvider 标准 WMTS 方式）
const tdBaseLayer = new Cesium.WebMapTileServiceImageryProvider({
  url: 'https://t{s}.tianditu.gov.cn/img_w/wmts?service=wmts&request=GetTile&version=1.0.0' +
       '&LAYER=img&tileMatrixSet=w&TileMatrix={TileMatrix}&TileRow={TileRow}&TileCol={TileCol}&style=default&format=tiles&tk=' + token,
  layer: 'img',
  style: 'default',
  format: 'tiles',
  tileMatrixSetID: 'w',
  subdomains: ['0', '1', '2', '3', '4', '5', '6', '7'],
  maximumLevel: 18,
  credit: new Cesium.Credit('天地图影像服务')
});
viewer.imageryLayers.addImageryProvider(tdBaseLayer);
\`\`\`

### 常见追问
「天地图在 Cesium 里加载影像时瓦片高度偏移或钻地是什么原因？」——影像本身贴在地表或地形上由 ImageryLayer 的 height 参数和地形 provider 控制，如果同时给场景加载了夸张垂直比例的地形（verticalExaggeration 地形垂直夸张，例如把地形放大 1.5 倍）而影像或模型没同步，视觉位置就会分离。`,
        relatedPointIds: ['gis-ogc-services', 'gis-coordinate-projection', 'gis-tiling-terrain'],
        relatedDocs: [
          { text: '阅读：OGC 标准：WMS、WFS、WMTS、XYZ、TMS', link: '/gis/fundamentals#ogc' },
          { text: '阅读：地理数据切片与地形数据处理', link: '/gis/tools-data#tiling' }
        ]
      },
      {
        id: 'gis-webgis-plus-05',
        question: '瓦片金字塔的原理是什么？为什么 Web 墨卡托纬度上限是 ±85.05112878°？栅格切片和动态出图怎么选？',
        tags: ['瓦片金字塔', 'Web墨卡托', '85.05度', 'WMTS'],
        difficulty: '进阶',
        answer: `### 参考答案
- 瓦片金字塔（Tile Pyramid）：预先按「层级 z + 列号 x + 行号 y」把全球地图切成固定像素（通常 256×256 或 512×512）的小块存储。第 z 层全球瓦片数为 **\`2^z × 2^z\`** 张（z=0 是 1×1 全球一张，z=1 是 2×2 四张，z=10 是 1024×1024 约 104 万张，z=18 已高达 687 亿张！）。客户端根据当前屏幕位置和缩放级别只请求视野覆盖的那几十张瓦片拼接显示，从而实现全球 PB 级地图流畅浏览。
- **Web 墨卡托（EPSG:3857）分辨率公式推导**：
  - 地球赤道周长（Web 墨卡托把地球简化为正球体，半径 R = 6378137.0 m）：\`C = 2πR = 40075016.68557849 m\`。
  - 在 z=0 级用 1 张 256 像素瓦片表示赤道宽度，所以第 0 级分辨率（米/像素）为 \`res_0 = 40075016.68557849 / 256 = 156543.03392804097\`。
  - 第 z 级分辨率：**\`res_z = 156543.03392804097 / 2^z\`**（每放大一级，像素分辨率缩小一半，同样屏幕像素代表的实际地面距离减半）。
  - 瓦片地面宽度（米） = \`256 × res_z = C / 2^z\`。
- **为什么纬度限制在 ±85.05112878°？**
  - 墨卡托投影是正轴等角圆柱投影，纬度 φ 投影到平面纵坐标 Y 的数学公式为 \`Y = R · ln[tan(π/4 + φ/2)]\`（或 \`-R · ln[tan(π/4 - φ/2)]\`）。当 φ 接近两极 ±90° 时，tan(π/2) 趋向正无穷 → **对数函数趋向正无穷，两极在墨卡托平面图上被拉伸到了无限远**，永远画不完！
  - 为了把全球的平面 Y 坐标范围做成**与 X 坐标范围对称的正方形**（即 Y ∈ [-20037508.342789244, +20037508.342789244] 米，宽度正好等于赤道周长 C，这样 z=0 一张正方形瓦片刚好填满全球正方形画布），令 \`Y = 20037508.342789244\` 反解纬度 φ，正好得到 **\`φ = atan(sinh(π)) ≈ 85.0511287798066°\`**！所以谷歌/天地图墨卡托标准瓦片在南北纬 85.05° 处截断（高纬度格陵兰、俄罗斯北部变形极大，更靠近两极 85.05° 以外不画）。
- 动态出图（WMS / Dynamic Map Service）vs 预切片（WMTS / XYZ / GeoWebCache）选型：
  - **预切片（WMTS/XYZ）**：服务端提前把固定样式、固定坐标系、固定层级范围的地图渲染成 PNG/JPG/WebP 图片存磁盘/对象存储/CDN。优点：客户端秒开（直接读静态文件不走 GIS 渲染计算），支持 CDN 分发与离线包拷贝，服务器 CPU 压力极小。缺点：样式修改需要重新切片，无法按用户每次自定义条件动态过滤要素颜色；高缩放级别切片数据量指数膨胀。
  - **动态出图（WMS GetMap）**：前端每次传当前视野 BBOX、宽高 WIDTH/HEIGHT、图层名、样式名给服务端，GeoServer/MapServer 实时查 PostGIS/Shapefile、实时符号化渲染一张 PNG 图片返回。优点：支持任意范围任意比例尺动态样式（按属性切换专题图颜色、热力/聚合专题动态出图）、无海量小瓦片文件磁盘 inode 压力、所见即所得最新数据。缺点：服务端渲染 CPU 消耗大，高并发请求下出图慢（1s+）；每次平移视野分辨率不同小字可能抖动。**工程最佳实践：基础底图用预切瓦片，少量动态专题图层用 WMS 并对热点范围启用 GeoWebCache（GWC）切片缓存兼顾两者。**

### 原理剖析
为什么切片目录下面容易产生几千万个小文件导致 Linux 磁盘 inode 耗尽（df -i 满了但 df -h 空间还有剩余）？因为每个 256×256 小瓦片平均只有几 KB～几十 KB，在默认 4KB 块大小文件系统上存储几万个小文件就会消耗海量 inode（每个文件至少占 1 个 inode，ext4 格式化时按总块数比例预分配固定数量 inode）。解决方案：① 用 MongoDB GridFS / MinIO 对象存储 / 打包 MBTiles（把所有瓦片存在一个 SQLite 数据库文件里，单文件存几千万瓦片且读取极快，内置离线部署神器）；② 把瓦片按 z/x/ 目录合并成大 bundle（ArcGIS Bundle 格式 .bundle + .bundlx）。

### 代码示例
\`\`\`javascript
const EARTH_RADIUS = 6378137.0;
const EQUATOR_CIRCUMFERENCE = 2 * Math.PI * EARTH_RADIUS; // 40075016.68557849

// 1. 计算指定层级 z 的分辨率（米/像素）与某瓦片在 Web Mercator 下的平面范围
function tileBounds3857(z, x, y) {
  const tileSizeMeters = EQUATOR_CIRCUMFERENCE / Math.pow(2, z);
  const half = EQUATOR_CIRCUMFERENCE / 2;
  const minX = -half + x * tileSizeMeters;
  const maxX = minX + tileSizeMeters;
  const maxY = half - y * tileSizeMeters; // XYZ 原点在左上角，y 向下增长所以 y 越大纬度越低
  const minY = maxY - tileSizeMeters;
  return { minX, minY, maxX, maxY };
}

// 2. 经纬度转 XYZ 瓦片编号（z=10, 北京 116.39, 39.9）
function lonLatToTile(lon, lat, z) {
  const n = Math.pow(2, z);
  const latRad = lat * Math.PI / 180;
  const x = Math.floor((lon + 180) / 360 * n);
  const y = Math.floor((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2 * n);
  return { x, y };
}

console.log('z=0 分辨率:', EQUATOR_CIRCUMFERENCE / 256);
console.log('z=10 北京瓦片:', lonLatToTile(116.39, 39.9, 10));
console.log('z=10 北京瓦片边界:', tileBounds3857(10, lonLatToTile(116.39, 39.9, 10).x, lonLatToTile(116.39, 39.9, 10).y));
\`\`\`
\`\`\`bash
# 使用 gdal 工具或 ogr 生成 GeoTIFF 离线 XYZ 瓦片目录示例（生成标准 TMS/XYZ 目录结构）
gdal2tiles.py -p mercator -z 0-14 -w none --xyz input_wgs84.tif tiles_out/
# 或使用 MBTiles 格式（输出为单文件瓦片库，便于 Nginx 直接代理或离线部署）
\`\`\`

### 常见追问
「TMS 和 XYZ 的 Y 轴有什么区别（高频送分题）？」——XYZ（Google/OSM 规范）瓦片原点在**左上角**（西北角），Y 从北往南递增；TMS（OSGeo 规范）原点从**左下角**（西南角）开始，Y 从南往北递增，两者行号满足 \`y_TMS = (2^z - 1) - y_XYZ\` 转换关系（WMTS 默认也是 TopLeft 左上角，但可用 URL 模板指定 TMS 源时加 {-y} 翻转参数，OL XYZ source 中 config 指定 tileUrlFunction 转换）。`,
        relatedPointIds: ['gis-ogc-services', 'gis-coordinate-projection', 'gis-tiling-terrain', 'gis-geoserver'],
        relatedDocs: [
          { text: '阅读：OGC 标准：WMS、WFS、WMTS、XYZ、TMS', link: '/gis/fundamentals#ogc' },
          { text: '阅读：地理数据切片与地形数据处理', link: '/gis/tools-data#tiling' }
        ]
      },
      {
        id: 'gis-webgis-plus-06',
        question: 'PostGIS 空间查询为什么走了全表扫描（Seq Scan）不走 GiST 空间索引？应该怎么排查和改写？',
        tags: ['PostGIS', 'GiST', '空间索引', 'EXPLAIN'],
        difficulty: '高频',
        answer: `### 参考答案
先明确原理：PostGIS 的空间函数本身大多**不能直接触发索引扫描**——空间索引加速靠的是**「GiST 索引识别的空间操作符」**。例如 \`ST_Intersects(a, b)\` 的内部 SQL 定义等价于 \`(a.geom && b.geom) AND _ST_Intersects(a.geom, b.geom)\`：先用 **\`&&\`（外包框 Bounding Box 相交操作符）走 GiST 空间索引粗筛**过滤掉 99% 不相交的候选几何，再在候选集上做精确几何拓扑相交计算；如果整个查询语句用 \`EXPLAIN ANALYZE\` 看到的是 Seq Scan（顺序全表扫描），常见原因有以下 6 个：

1. **对几何列做了空间变换函数包裹导致索引列失配**：例如表里的 geom 是 SRID 4490，查询写了 \`WHERE ST_Intersects(ST_Transform(geom, 3857), ST_MakeEnvelope(...3857))\` —— GiST 索引建在原始的 \`geom\` 列上，一旦外面包了 \`ST_Transform(...)\` 或 \`ST_Buffer(geom, ...)\` 等函数，优化器就**无法把表达式映射回索引列**！
   - 正确改写：让包围盒转换到**数据列本身的 SRID**（转换常量几何比转换百万行数据列便宜一亿倍）：\`WHERE ST_Intersects(geom, ST_Transform(ST_MakeEnvelope(..., 3857), 4326))\`，或直接建**函数表达式索引**（若必须转换列）。
2. **SRID 不一致直接报错或隐式转换**：两表 SRID 不一致（表 1 是 4326 表 2 是 4490/3857）执行 ST_Intersects 会报 \`Operation on mixed SRID geometries\`；若先统一用了 \`ST_SetSRID\` 改元数据标签（注意 ST_SetSRID 只是改标签**不移动坐标值**！坐标还是 3857 米值只是贴个 4326 的标签当然相交结果是错的），或先用 \`ST_Transform\` 把过滤列转换导致索引失效。
3. **表太小或过滤条件选择性太差（优化器主动放弃索引）**：表里总共只有 5000 行数据，而空间查询框圈住了全表 60% 的几何——GiST 索引本身访问索引页 + 随机回表（Heap Fetch）的成本比直接顺序扫描 200 个数据块还高，PostgreSQL 优化器根据成本估算选择 Seq Scan 反而是**对的**！验证方法：执行 \`SET enable_seqscan = off;\` 强制禁用顺序扫描后再 \`EXPLAIN\` 看索引扫描计划是否存在（注意这是测试会话级开关，禁止生产全局关闭）。
4. **表统计信息过期**：刚 TRUNCATE/INSERT 导入了 500 万行数据但还没跑 \`ANALYZE\`，优化器以为表还是空表或 10 行，成本估算严重失真选了错误计划。解决：执行 \`VACUUM ANALYZE table_name;\` 更新统计信息。
5. **空间数据无效（Invalid Geometry）导致报错或结果为空**：自相交多边形（蝴蝶结形状）、重复点零长度线段、环未闭合会让拓扑计算（ST_Intersects、ST_Buffer）报 \`TopologyException: side location conflict\` 或性能奇慢（卡在 GEOS 拓扑修复无限循环附近）。先用 \`SELECT count(*) FROM t WHERE NOT ST_IsValid(geom);\` 检查，用 \`ST_MakeValid(geom)\` 清洗数据入库，减少顶点数。
6. **写成了函数式等价但不含索引操作符**：例如手写 \`WHERE ST_DWithin(a.geom, b.geom, 1000)\`——\`ST_DWithin\` 本身在现代 PostGIS 内部已经包含 \`&&\` 扩张外包框索引（对 geometry 而言 \`ST_Expand\`），但如果手写成了 \`ST_Distance(a.geom, b.geom) < 1000\` 呢？PostGIS 对 geometry 类型 \`ST_Distance\` 本身**不走 GiST 索引**（纯暴力两两算最短距离），必须改写成 \`ST_DWithin(a.geom, b.geom, 1000)\` 才会自动带 \`&&\` 走空间索引！这是最常见的「距离查询不走索引」原因。

### 原理剖析
PostgreSQL 的 GiST（Generalized Search Tree，通用搜索树）是**有损索引（Lossy Index）**：GiST 索引项里存的通常不是几何对象的精确轮廓，而是该几何的**外包矩形（MBR, Minimum Bounding Rectangle）**（或扩展维度/精度妥协的外包框）。所以通过 GiST 搜到的候选行只是「外包框重叠」，还需要在 Heap/Filter 阶段回表做精确几何形状相交验证（这就是 EXPLAIN ANALYZE 输出里 \`Bitmap Heap Scan\` 下的 \`Rows Removed by Filter: N\` 数值很大的原因——N 很大说明候选外包框太多粗筛不够细，比如查询框跨越大片狭长海域岸线，海岸线多边形外包框是个巨大矩形把整片海都框进去了，所有岛屿外包框都相交粗筛通过再逐个精确拓扑计算极慢，优化办法是给几何做粗网格预切分 \`ST_Subdivide(geom, 128)\` 把巨大复杂多边形拆成小外包围块建立索引，业界处理海洋/国界多边形查询提速几十倍的标准大招）。

### 代码示例
\`\`\`sql
-- 1. 标准空间索引建立（注意 ops 类，geometry 默认 gist_geometry_ops_2d）
CREATE INDEX idx_road_geom_gist ON road_table USING GIST (geom);
VACUUM ANALYZE road_table;

-- 2. 检查查询计划（看 Plan 中是否出现 Bitmap Index Scan / Index Scan using ...gist）
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name FROM road_table
WHERE ST_Intersects(geom, ST_MakeEnvelope(12950000, 4810000, 12960000, 4820000, 3857))
  -- 错误示范：上面 geom 如果是 4326 会报 SRID 混合错！正确如下转换过滤框到 geom 的 SRID：
;

-- 正确示范：永远转换小常量几何，不动索引列 geom
EXPLAIN (ANALYZE, BUFFERS)
SELECT id, name FROM road_table
WHERE ST_Intersects(
  geom,
  ST_Transform(ST_MakeEnvelope(12950000, 4810000, 12960000, 4820000, 3857), 4326)
);

-- 3. 清洗无效几何并解决巨型多边形外包框膨胀问题（ST_Subdivide 分块）
SELECT ST_IsValid(geom) FROM road_table WHERE NOT ST_IsValid(geom) LIMIT 10;

-- 把超大面要素（如国家边界、湖泊）细分成最多 128 个顶点的小块后再建 GiST 索引
CREATE TABLE boundary_chunks AS
SELECT gid, (ST_Dump(ST_Subdivide(geom, 128))).geom AS geom
FROM boundary_table;
CREATE INDEX idx_boundary_chunks_gist ON boundary_chunks USING GIST (geom);
\`\`\`

### 常见追问
「为什么 ST_Distance 计算两个点距离也很慢而 ST_DWithin 快？」——ST_DWithin 等价于先扩张外包框查 && 相交（走索引过滤掉所有距离之外的点），再对少量邻近点精确算距离；而 ST_Distance < 阈值会老老实实计算每一行到目标点的距离再过滤（全表 O(N) 次几何距离计算）。经纬度单位下 ST_DWithin 默认参数是「度」不是「米」，算米制缓冲/邻域要把列转米制投影或用 geography 类型（geography 的 ST_DWithin 第 3 个参数单位就是米！）。`,
        relatedPointIds: ['gis-postgis', 'gis-spatial-index-analysis', 'sql-explain-optimize', 'postgresql-basics'],
        relatedDocs: [
          { text: '阅读：PostGIS 空间查询与空间索引', link: '/gis/tools-data#postgis' },
          { text: '阅读：空间参考系、空间索引与空间分析', link: '/gis/fundamentals#spatial-analysis' }
        ]
      },
      {
        id: 'gis-webgis-plus-07',
        question: '什么是 GIS 中的动态投影（On-the-fly Projection）？把经纬度数据放到平面墨卡托底图上怎么工作，有什么性能坑？',
        tags: ['动态投影', 'proj4', 'OpenLayers', '重投影'],
        difficulty: '进阶',
        answer: `### 参考答案
- 动态投影（On-the-fly Projection）：当**地图视图（View）的目标坐标系**与**某个图层数据本身的源坐标系（Data Projection）**不一致时，前端客户端在加载或渲染图层时**实时计算并把数据坐标转换到视图投影**的过程（不需要预先在服务端把数据重投影重切片）。例如底图是 Web 墨卡托（EPSG:3857，单位米），加载一份 EPSG:4490（经纬度，单位度）的 GeoJSON，设置 \`dataProjection: 'EPSG:4490', featureProjection: view.getProjection()\` 后 OpenLayers 会在解析每个坐标点时调用 proj4 转换公式转成 3857 米坐标再画到画布上。
- OpenLayers 中坐标系定义与重投影原理：
  - proj4 通过 EPSG 参数串描述椭球体（ellps）、投影类型（proj，如 longlat / merc / tmerc）、中央经线（lon_0）、假东偏移（x_0）、假北偏移（y_0）与带号（zone）。
  - 注册一个非内置坐标系：\`proj4.defs('EPSG:4547', '+proj=tmerc +lat_0=0 +lon_0=114 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs')\`，然后调用 \`register(proj4)\` 让 OpenLayers 认识它。
  - **CGCS2000 椭球参数与 WGS84 差异**：CGCS2000 椭球长半轴 a = 6378137.0 m（与 WGS84 相同），扁率 f = 1/298.257222101（WGS84 为 1/298.257223563，分母差十万分之一量级），对应 GR80/GSR80 椭球参考（proj4 里可用 \`+ellps=GRS80\` 近似，精确参数可显式写 \`+ellps=CGCS2000\` 或 rf 参数），因此经纬度数值本身几乎相同，但若数据已经是**高斯克吕格投影后的米制坐标**（带号 114° 中央经线 X 坐标 38xxxxxx），就必须显式指定带号 EPSG（如 EPSG:4547 是 CGCS2000 3 度带第 38 带，中央经线 114°）转换，不能拿 WGS84 直接当米制用！
- 动态投影的两大性能与渲染坑：
  1. **大范围几何只转换四个角点会导致边界变形错位**：经纬度 180° 跨度的直线在墨卡托投影下边界是曲线（经线是垂直线，纬线是水平线在墨卡托下恰好平直，但斜向大圆线在高斯/极区投影下是弧线），如果直接把多边形外框 (minX,minY)-(maxX,maxY) 的四个角点转换而不加密中间点，转换后的外框会包住/切掉真实边缘。OpenLayers 的 \`ol/proj\` 内部用 \`transformExtent\` 通过**边界细分加密（densify）**处理，避免只转四角失真。
  2. **海量要素每帧重算转换 vs 预处理转换**：OL 矢量源在加载时转换一次（\`featureProjection\` 设置后在 featuresLoadend 存的就是视图投影坐标），渲染平移缩放时直接复用已转换坐标不会每帧重算 proj4；但如果自己写了自定义 render 函数在 \`postrender\` 每帧循环对 10 万个坐标调 \`ol/proj.transform\` 或 \`Cesium.Cartographic.toCartesian\`，就会触发大量临时对象分配和三角函数计算让帧率暴跌——**务必提前批量转换缓存结果**，或者用 \`transformFromEPSGCode\` 复用已预编译的 proj4 转换器实例，别每次循环里 \`proj4('EPSG:4490', 'EPSG:3857', pt)\` 重复解析定义字符串。

### 原理剖析
为什么「自定义坐标系（如地方独立坐标系/北京54地方平差坐标）」proj4 直接写七参数有时差了几十米？因为 proj4 的 +towgs84（三参数 dx,dy,dz 或七参数 dx,dy,dz,rx,ry,rz,scale）参数依赖**精确的参考椭球旋转和尺度基准转换矩阵**，如果地方坐标系经过地方拟合改正（格网改正 Grid Shift，如 NTv2 网格文件），纯 7 参数只是局部近似；跨省大范围地方坐标转换应使用 GDAL/PROJ 的网格改正文件（NTv2）或四参数局部仿射模型（旋转角+尺度比+平移 x/y 建立局部二维坐标系到国家坐标的严密映射）。日常面试能答出「四参数适合小范围二维平面转换（平移 dx,dy + 旋转角 α + 尺度缩放 K），七参数适合三维椭球大地转换（3 平移 + 3 旋转 + 1 尺度）」就已超过多数候选人。

### 代码示例
\`\`\`javascript
// OpenLayers 注册 CGCS2000 投影并做重投影读取
import proj4 from 'proj4';
import { register } from 'ol/proj/proj4';
import GeoJSON from 'ol/format/GeoJSON';

// CGCS2000 3 度带 38 带（中央经线 114 度），GRS80 椭球与 CGCS2000 扁率等价近似
proj4.defs('EPSG:4547', '+proj=tmerc +lat_0=0 +lon_0=114 +k=1 +x_0=500000 +y_0=0 +ellps=GRS80 +units=m +no_defs');
register(proj4);

// 批量重投影 GeoJSON 文本：源数据是 4490 经纬度，目标视图是 3857
const source4326 = new GeoJSON().readFeatures(geojsonText, {
  dataProjection: 'EPSG:4326',
  featureProjection: 'EPSG:3857'
});
console.log(source4326[0].getGeometry().getCoordinates());

// 性能正例：缓存转换函数而非每次解析 proj4 字符串
const convertTo3857 = proj4('EPSG:4326', 'EPSG:3857');
const positions3857 = rawPoints.map(pt => convertTo3857.forward([pt[0], pt[1]]));
\`\`\`

### 常见追问
「为什么把 EPSG:3857 的 X/Y 米坐标直接除以 111320 得到经纬度是错的？」——X 方向在赤道周长内线性（X / 20037508.34 * 180 = 经度是对的），但 **Y 方向是 ln[tan(...)] 非线性对数拉伸**，纬度越高每米代表的纬度越小，高纬度按 111320 米/度直接除会严重偏大！经度 \`lon = x / 20037508.342789244 * 180\`，纬度 \`lat = atan(sinh(y / 6378137)) * 180 / π\`。`,
        relatedPointIds: ['gis-coordinate-projection', 'gis-coord-transform'],
        relatedDocs: [
          { text: '阅读：坐标系与投影：WGS84、CGCS2000、Web Mercator', link: '/gis/fundamentals#projection' },
          { text: '阅读：经纬度与平面坐标转换', link: '/gis/fundamentals#coord-convert' }
        ]
      },
      {
        id: 'gis-webgis-plus-08',
        question: 'WMS GetFeatureInfo 和 WFS GetFeature 有什么区别？WFS 拉取大量要素时 OOM 或加载慢怎么解决？',
        tags: ['WMS', 'WFS', 'GetFeatureInfo', 'GeoServer'],
        difficulty: '高频',
        answer: `### 参考答案
- **WMS GetMap** 只返回渲染好的**图片**（PNG/JPEG），前端拿到的就是一张死图，点里面的房子你不知道房子叫什么名字——因为几何和属性已经渲染成像素了，属性信息丢失。
- **WMS GetFeatureInfo**（在地图上点击查属性的神器）：前端把**当前地图视野 BBOX、视图宽高 WIDTH/HEIGHT、点击像素坐标 X/Y** 发给 WMS 接口（例如 \`REQUEST=GetFeatureInfo&QUERY_LAYERS=road&X=420&Y=210&INFO_FORMAT=application/json\`），GeoServer 内部把像素 (X,Y) 反投影成地理坐标（经纬度或米），在该坐标点上做一次空间点选缓冲查询，返回命中要素的属性 JSON（\`application/json\` 返回 FeatureCollection，可选 text/html 或 GML）。**特点：按需点选一个位置返回极少量属性，传输量极小，不需要把几 GB 的矢量几何下载到前端！**
- **WFS GetFeature**（要素级矢量下载）：直接返回真实的矢量几何坐标和全部属性（默认 GML 格式，参数 \`outputFormat=application/json\` 返回 GeoJSON），前端拿到 Feature 后可做本地高亮闪烁、拖拽编辑顶点、前端空间计算。
- **为什么 WFS 拉全量数据会崩（OOM / 加载慢）？**
  1. 数据源有 50 万条地块多边形，\`WFS?REQUEST=GetFeature&typeName=parcel&outputFormat=application/json\` 不带 BBOX 或 CQL_FILTER 直接全量导出 GeoJSON——文件几百 MB，网络传输几十秒，前端 JSON.parse 直接内存飙到几个 G，随后 OL 创建 50 万个 Feature 实例与拓扑环坐标数组把浏览器标签页内存撑爆崩溃（页面崩溃提示 Aw, Snap）。
- **解决方案（按场景选）**：
  1. **只是看看分布色块 + 点击查属性 → 坚决不要拉 WFS！** 用 WMS 渲染底图（或矢量瓦片 MVT），点击时调用 GetFeatureInfo 查单点属性；需要框选时后端提供空间接口按 BBox 返回 ID 集合，前端前端高亮。
  2. **需要矢量交互（编辑/圈选）→ WFS 必须加分页、空间过滤与输出格式优化**：
     - 加 BBOX 参数（只拉当前屏幕范围内的要素，OL 的 VectorSource 设置 \`strategy: bbox\` 策略会监听地图移动结束自动按新 BBox 请求新视野数据并清理旧范围外要素）。
     - 加 CQL_FILTER（服务端过滤，如 \`area > 1000 AND type='commercial'\`）与 maxFeatures / count 分页（WFS 2.0 用 \`count\` 和 \`startIndex\` 替代 1.0 的 maxFeatures）。
     - 请求 GeoJSON 而非默认 GML（GML 标签冗余 XML 文本比 GeoJSON 大 3～5 倍解析还慢），或 GeoServer 开启 \`format_options\` 与 Gzip。
     - 限制返回坐标精度与几何简化。
  3. **数据确实很大但想在前端流畅看矢量并能改样式 → 矢量瓦片（MVT）+ WebGL 渲染** 或 **后端 WMS 专题图渲染按 URL 参数传过滤表达式**（如 GeoServer 支持 LAYERS 过滤器环境变量 viewparams: \`viewparams: type:commercial\`）。

### 原理剖析
为什么 GeoServer 的 WFS GetFeature 在百万级数据时后端也会 OOM？GeoServer 内部是把查询到的游标结果集迭代封装成 Feature 再流式序列化成 XML/JSON，如果 GeoServer 配置了开启 Gzip 压缩输出或者每次请求对属性做多级转换，加上 JVM 堆内存配置太小（默认 Xmx 经常只有 1GB），几百个用户同时全量下载 WFS 就能轻易把 GeoServer 进程直接 OOM 崩溃重启——所以在生产 GeoServer 安全设置（Security）里**强烈建议关闭公网环境的 WFS 全量无过滤访问（限制 MaxFeatures 上限如 10000）**，并在 Nginx/网关层给 WFS GetFeature 接口设置限流，防止外部恶意攻击者发一个无过滤下载请求把你的 GIS 服务器打瘫（这在 WebGIS 渗透测试里是标准拒绝服务攻击手法）。

### 代码示例
\`\`\`javascript
// OpenLayers：GetFeatureInfo 点击地图查属性（只传视野参数和像素坐标，不传海量几何）
map.on('singleclick', async (evt) => {
  const viewResolution = map.getView().getResolution();
  const url = wmsSource.getFeatureInfoUrl(
    evt.coordinate,
    viewResolution,
    map.getView().getProjection(),
    {
      INFO_FORMAT: 'application/json',
      QUERY_LAYERS: 'parcel_layer',
      FEATURE_COUNT: 5 // 重叠要素最多返回 5 个，避免点中叠置面返回几千条属性
    }
  );
  if (url) {
    const res = await fetch(url);
    const data = await res.json();
    const firstFeature = data.features && data.features[0];
    if (firstFeature) showPopup(evt.coordinate, firstFeature.properties);
  }
});

// WFS 按当前 BBox 分页拉取的 URL 示例（限制条数 + 过滤条件，避免全表下载）
const wfsUrl = geoServerBase + '/ows?service=WFS&version=2.0.0&request=GetFeature' +
  '&typenames=gis:parcel&outputFormat=application/json&srsName=EPSG:3857' +
  '&count=5000&startIndex=0&bbox=' + bbox.join(',') + ',EPSG:3857' +
  '&cql_filter=' + encodeURIComponent("status='APPROVED'");
\`\`\`

### 常见追问
「WFS 分页用 startIndex 翻第 1000 页（startIndex=500 万）为什么会越来越慢？」——跟 MySQL 深分页一样，数据库需要先 offset 跳过前 500 万条记录，越往后越慢！批量同步海量数据不要深分页，改用按主键游标翻页（cql_filter=id > lastMaxId 每次取 5000 条）效率稳定。`,
        relatedPointIds: ['gis-ogc-services', 'gis-geoserver', 'gis-postgis'],
        relatedDocs: [
          { text: '阅读：GeoServer 服务发布', link: '/gis/tools-data#geoserver' },
          { text: '阅读：OGC 标准：WMS、WFS、WMTS、XYZ、TMS', link: '/gis/fundamentals#ogc' }
        ]
      },
      {
        id: 'gis-webgis-plus-09',
        question: 'Shapefile 数据入库 PostGIS 常见哪些坑？用 ogr2ogr 标准入库命令怎么写？',
        tags: ['Shapefile', 'ogr2ogr', 'GDAL', 'PostGIS入库'],
        difficulty: '高频',
        answer: `### 参考答案
- 先懂 Shapefile 物理文件结构（**它不是一个单文件，而是一组同名不同后缀的文件集合**）：
  - \`.shp\`（必须）：几何图形坐标二进制数据。
  - \`.shx\`（必须）：几何记录在 .shp 中的偏移位置索引文件（缺了 .shx 软件打不开）。
  - \`.dbf\`（必须）：属性表（dBASE 格式表格）。
  - \`.prj\`（强烈建议）：坐标参考系 WKT 文本定义（**缺了 .prj 数据坐标值还在但软件不知道是什么坐标系**，导入后 SRID 是 0 或猜错）。
  - 可选附属：\`.cpg\`（声明 DBF 属性表的字符编码，如 UTF-8 / 936）、\`.sbn/.sbx\`（空间索引）。
- 常见入库 6 大坑：
  1. **DBF 字段名截断与中文乱码**：dBASE III 格式规定**字段名最多 10 个 ASCII 字节**（或 5 个汉字，如果按字节截断甚至会把 UTF-8 一个汉字 3 字节切成半个产生乱码！）！比如「建筑面积_m2」「建筑基底面积」「建筑占地面积」全部截断成前 10 字节重名覆盖或乱码报错。解决：入库前先用 QGIS/ArcGIS 重命名短字段（如 area_bld、area_base）或转换为 GeoPackage（字段名支持 255 字符、UTF-8 原生、单文件不分四件套）。
  2. **DBF 中文属性乱码**：国内很多 Shapefile 属性表是 GBK/GB2312 编码，而 GDAL 默认尝试按 UTF-8 读，导入后汉字变成问号或乱码。解法：确保 \`.cpg\` 文件存在并写入 \`GBK\`（或 \`936\`），或设置环境变量 \`SHAPE_ENCODING=GBK\`，并在 ogr2ogr 指定转换目标编码 \`-lco ENCODING=UTF-8\`。
  3. **经纬度顺序颠倒与轴序陷阱（WKT/PostGIS ST_MakePoint）**：GeoJSON 规范是 \`[lon, lat]\`（经度在前），ESRI WKT/EWKT 也是 X(lon) Y(lat)，而部分国产 GIS 导出或老工具按数学坐标轴/地理纬度优先顺序写成 \`lat lon\`；PostGIS 中 EPSG:4326 在 SQL/MM 标准或 GDAL 某些版本轴序按 lat-lon 读取，入库后所有点飞到纬度 116°（越界或跑到非洲）。验证：入库后立刻跑 \`SELECT ST_XMin(ST_Extent(geom)), ST_XMax(ST_Extent(geom)), ST_YMin(ST_Extent(geom)), ST_YMax(ST_Extent(geom)) FROM target_table;\` 确认 X 落在 73～135、Y 落在 18～53（中国范围）。
  4. **Z 高程维度或 M 值混入导致后续相交/面积报错**：数据本身带三维坐标（PointZ, LineStringZ，如带高程点/等高线），PostGIS 默认计算 2D 平面关系时一般忽略 Z 没问题，但若混入部分几何带 Z 部分不带 Z（几何类型混杂）建约束报错，或三维对象作为 geojson 坐标多第三维干扰前端处理。清理用 \`ST_Force2D(geom)\`（部分 PostGIS 老版本函数名为 \`ST_Force_2D\`）。
  5. **重投影弄错参数**：\`-t_srs EPSG:4326\` 是把源坐标系（通过源 .prj 识别或 -s_srs 指定）**重投影变换**到新坐标系；而 \`-a_srs\` 是**强行赋予**坐标系标签（当源数据缺 .prj 但已知它是 CGCS2000 坐标时，用 -a_srs 打上标签，不要跟 -t_srs 混用，否则原数据没有 .prj 时 gdal 不知道从何投影直接报错或按默认处理）。
  6. **混合几何类型表导入失败**：SHP 文件同一个图层里理论上几何类型统一，但有些不规范数据把 Polygon 和 MultiPolygon 混在同一图层里（OGR 识别为 Polygon 类型，插入 PostGIS 严格约束 geometry(MultiPolygon,4326) 失败）；可用 \`-nlt PROMOTE_TO_MULTI\` 统一升级为 Multi 类型。

### 原理剖析
GDAL/OGR 底层对 Shapefile 读写不依赖 ArcGIS 商业组件（OGR 是开源空间数据抽象库），所以跨平台可移植性极好（Windows/Linux/macOS 相同命令）。导入 PostGIS 时 GDAL 默认一次事务提交一个批次（默认 1000 条/批），遇到脏数据行报错时整批回滚并打印失败行。建议加 \`-lco SPATIAL_INDEX=GIST\`（全部导完数据后再建空间索引比导一行插一行维护索引快得多，GDAL 会在 layer 结束时统一批量建索引）和 \`-lco GEOMETRY_NAME=geom\`（指定空间列名为 geom，否则默认叫 wkb_geometry）。还有个小细节：PostGIS 数据库用户若需要空间列在 \`geometry_columns\` 视图里正确登记，需保证连接数据库用户有相应 schema 权限。

### 代码示例
\`\`\`bash
# 标准 ogr2ogr 导入 PostGIS 命令示例（GBK 编码 SHP -> 重投影到 4326 -> 写入 pg 的 public schema）
# 环境变量设置源 SHP 是 GBK 编码（Linux bash / Windows 可用 set SHAPE_ENCODING=GBK）
export SHAPE_ENCODING=GBK

ogr2ogr -f PostgreSQL \
  "PG:host=127.0.0.1 port=5432 dbname=gisdb user=postgres password=123456" \
  ./data/buildings.shp \
  -nln public.buildings_src \
  -a_srs EPSG:4490 \
  -t_srs EPSG:4326 \
  -lco GEOMETRY_NAME=geom \
  -lco SPATIAL_INDEX=GIST \
  -lco ENCODING=UTF-8 \
  -lco FID=fid \
  -nlt PROMOTE_TO_MULTI \
  -overwrite \
  --config PG_USE_COPY YES \
  -progress

# 说明参数含义：
# -a_srs EPSG:4490   当源 .prj 缺失时显式声明源数据坐标系（若 .prj 已准确存在可改为 -s_srs EPSG:4490）
# -t_srs EPSG:4326   目标坐标系重投影到 WGS84 经纬度
# --config PG_USE_COPY YES  使用 PostgreSQL COPY 协议高速批量导入（比逐条 INSERT 快几十倍）
# -overwrite         若表已存在则覆盖重建（谨慎用于生产，增量追加用 -append 但注意字段结构一致）
\`\`\`
\`\`\`sql
-- 入库后必做的数据质量核查 SQL
SELECT
  COUNT(*) AS total_rows,
  COUNT(*) FILTER (WHERE geom IS NULL) AS null_geom_count,
  COUNT(*) FILTER (WHERE NOT ST_IsValid(geom)) AS invalid_geom_count,
  ROUND(ST_XMin(ST_Extent(geom))::numeric, 4) AS min_lon,
  ROUND(ST_YMin(ST_Extent(geom))::numeric, 4) AS min_lat,
  ROUND(ST_XMax(ST_Extent(geom))::numeric, 4) AS max_lon,
  ROUND(ST_YMax(ST_Extent(geom))::numeric, 4) AS max_lat
FROM public.buildings_src;

-- 如果带 Z 高程统一强制拍平为 2D，并批量修复无效几何
ALTER TABLE public.buildings_src
  ALTER COLUMN geom TYPE geometry(MultiPolygon, 4326)
  USING ST_Force2D(ST_MakeValid(geom));
\`\`\`

### 常见追问
「为什么 Shapefile 导出到 GeoJSON 后面积只有小数点后面一点点或者面积算出来是 1.2e-8？」——坐标系是经纬度（度），直接在经纬度坐标上算 ST_Area(geom) 得到的是「平方度」而不是平方米！算真实平方米要么用 \`ST_Area(geom::geography)\`（椭球面积，单位平方米），要么转换到米制投影坐标系再 ST_Area。`,
        relatedPointIds: ['gis-qgis-gdal', 'gis-vector-raster', 'gis-postgis', 'gis-coordinate-projection'],
        relatedDocs: [
          { text: '阅读：QGIS 与 GDAL / OGR 基础', link: '/gis/tools-data#qgis-gdal' },
          { text: '阅读：矢量数据与栅格数据、GeoJSON / Shapefile / GeoTIFF', link: '/gis/fundamentals#data-models' },
          { text: '阅读：PostGIS 空间查询与空间索引', link: '/gis/tools-data#postgis' }
        ]
      },
      {
        id: 'gis-webgis-plus-10',
        question: '三维 GIS 中「倾斜摄影单体化」和「空间裁剪（地下管线/基坑开挖）」分别怎么实现？',
        tags: ['倾斜摄影', '单体化', 'ClippingPlanes', '地下空间'],
        difficulty: '进阶',
        answer: `### 参考答案
倾斜摄影模型本质是「连续三角网皮（Mesh）+ 照片烘焙纹理」——原始 OSGB/3D Tiles 切块时不是按「一栋楼一个模型」切的，而是按空间格网切成小块，所以一栋楼可能被切在 4 个瓦片里、半栋楼和一个烟囱在一个瓦片里。这就产生了「点一栋楼怎么单独选中高亮它并弹出它的产权属性」的问题，即**单体化（Individualization）**。工业界两条主流路线：
1. **静态单体化（真正按单体拆模型重新切 3D Tiles）**：
   - 数据生产阶段利用建筑物矢量面轮廓（白模边界）作为**单体化分割边界**，把倾斜摄影 Mesh 沿着建筑多边形垂直切分成一个个独立构件对象，每栋楼赋予唯一业务 ID（building_id）存进 3D Tiles 的 Batch Table / 1.1 的 Property Table（元数据表）。
   - 前端用 \`Cesium3DTileStyle\` 或 Feature 拾取（\`feature.setProperty\` / \`color\`）直接选中这栋楼高亮，属性查询直接关联 PostgreSQL 数据库楼栋表。
   - 优点：交互体验最好、属性关联标准、渲染效率高；缺点：**数据预处理成本极高**，需要重新生产转换数据，楼栋边界不准时切歪。
2. **动态单体化（不重新切模型，前端叠加矢量边界 + 实时着色/裁剪）**：
   - 把每栋楼的矢量面 GeoJSON 作为 Entity 多边形（或 Wall 立面拉伸墙）按建筑高度贴附在倾斜模型表面，点击矢量面拾取属性，高亮时改变面材质颜色半透明叠在模型上；高级做法是写自定义后处理或材质着色器做「轮廓高亮/属性过滤染色」，以及把矢量面用于**裁剪**（ClippingPolygonCollection）从模型上抠出某栋楼区域独立展示。
   - 优点：无需重切几个 G 的大模型，业务矢量边界更新了立刻生效；缺点：只是视觉覆盖叠加，点选的是上层矢量面而非底层模型面，遮挡和贴边不严密时视觉穿帮。

空间裁剪与开挖（Clipping / Excavation）两种核心技术：
- **ClippingPlanes 平面裁剪**：在 Cesium 中给 \`Cesium3DTileset\` 或 \`Model\` 设置 \`clippingPlanes: new Cesium.ClippingPlaneCollection({ planes: [...], edgeWidth: 1.0, edgeColor: Color.CYAN })\`，定义空间半平面（平面法向量指向**保留的那一侧**还是裁掉的一侧注意官方定义：\`ClippingPlane(normal, distance)\` 中法向量指向被保留区域的方向是反直觉点——**Cesium 的 ClippingPlane 语义是：法向量指向被裁剪（丢弃）的外侧空间？需以官方规范核实：Cesium ClippingPlane 平面方程 normal·p + distance = 0，平面上 normal 一侧（normal·p + distance > 0）被保留还是裁剪？准确答案是：在 Cesium 中，平面法线 normal 所指向的一侧会被裁剪掉（保留另一侧 half-space normal·x + distance <= 0）——面试画图时务必画平面箭头和保留区域说明，代码上线务必实测朝向确认，避免方向反了把地球切没一半**）。适用：查看建筑物内部楼层结构（剖切功能）、查看地下管线（切开地面以上土体、把倾斜摄影/地表模型剖开露出地下管线层，典型做法是对倾斜摄影 tileset 设置一个斜向下的 ClippingPlane 同时把相机飞到地下视角，并关闭地表 Globe 在该范围的遮挡 \`globe.show = false\` 或开启透明度/地形透明度）。
- **地形开挖（Excavation / 地形下挖）**：用多边形边界直接让地形（Globe 表面）向下凹陷露出地下模型（常见做法是地形开挖多边形配合 \`GroundPrimitive\` 或自定义深度测试忽略地表渲染，社区常用方案是把开挖多边形内的地形透明度设为 0 或用自定义裁剪纹理/自定义 WebGL 深度遮挡体，Cesium 官方没有一键 terrainExcavate API 参数，面试别胡编 API 名字）。

### 原理剖析
为什么看地下管线常把「倾斜摄影模型裁剪掉 + 隐藏地球表面 Globe」最简单有效？因为 Cesium 三维场景最终渲染深度是由 **Globe（地球地形网格）、3D Tiles/模型、Primitive** 三者按深度缓冲（Z-Buffer）竞争遮挡的。你在地下埋了一层三维管线模型（Z 坐标在地表高程以下），即使相机也飞到地下，只要地球表面 Globe 依然存在，相机从地下往上看时看到的是地球网格的背面或被正面深度挡住。设置 \`viewer.scene.globe.show = false\`（全局隐藏地表）或对局部范围做地形开挖，再配合对倾斜摄影模型加倾斜裁剪平面，地下管线就完全露出来了。另外相机在地下时默认碰撞地形（\`scene.screenSpaceCameraController.enableCollisionDetection = true\`）会阻止相机进入地下或被地面弹开，做地下漫游必须关闭相机碰撞检测！

### 代码示例
\`\`\`javascript
// 1. 点选倾斜摄影 3D Tiles 高亮单个要素（前提数据含 BatchTable/Feature 属性）
const tileset = await Cesium.Cesium3DTileset.fromUrl('https://example.com/tileset.json');
viewer.scene.primitives.add(tileset);

const highlightColor = Cesium.Color.fromCssColorString('#00e5ff').withAlpha(0.6);
let selectedFeature = null;

viewer.screenSpaceEventHandler.setInputAction(async (movement) => {
  // 清除上次高亮（推荐用 WeakMap 保存原始颜色以支持恢复，或直接重置 color）
  if (selectedFeature && !selectedFeature.isDestroyed()) {
    selectedFeature.color = Cesium.Color.WHITE;
  }
  selectedFeature = undefined;

  const picked = viewer.scene.pick(movement.position);
  if (picked instanceof Cesium.Cesium3DTileFeature) {
    selectedFeature = picked;
    selectedFeature.color = highlightColor;
    const props = picked.getPropertyNames().reduce((acc, k) => {
      acc[k] = picked.getProperty(k);
      return acc;
    }, {});
    console.log('楼栋属性:', props);
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);

// 2. 对倾斜模型做垂直剖切（用于查看内部楼层）与地下视角漫游
function enableClipping(tilesetObj, normalVec, distanceMeters) {
  const plane = new Cesium.ClippingPlane(normalVec, distanceMeters);
  tilesetObj.clippingPlanes = new Cesium.ClippingPlaneCollection({
    planes: [plane],
    edgeWidth: 2.0, // 断面描边宽度，单位像素
    edgeColor: Cesium.Color.fromCssColorString('#00d4ff')
  });
  // 地下查看时必须关相机碰撞，否则镜头进不了地面以下
  viewer.scene.screenSpaceCameraController.enableCollisionDetection = false;
}
\`\`\`

### 常见追问
「用 Cesium3DTileStyle 改 color 和用 feature.color 改颜色有什么区别？」——Cesium3DTileStyle 是批量按表达式给整批要素统一着色（性能高，适合按楼层高度/区域渲染主题色），而一旦给某 feature 单独设 feature.color 会覆盖样式针对它的渲染；恢复时设回 Cesium.Color.WHITE 或者 \`tileset.style = ...\` 重设（注意把 style 赋为同一引用或 undefined 可清掉样式着色）。CustomShader 与 Cesium3DTileStyle 同时挂在同一 tileset 上可能导致渲染冲突（官方文档提示两者一起用行为未定义），面试注意提一句。`,
        relatedPointIds: ['3d-photogrammetry-reconstruction', 'cesium-3dtiles-gltf', '3d-crs-model-transform', 'gis-vector-raster'],
        relatedDocs: [
          { text: '阅读：倾斜摄影、无人机三维重建与点云数据', link: '/gis/cesium-advanced#reconstruction' },
          { text: '阅读：模型坐标与地理坐标转换、空间裁剪', link: '/gis/cesium-advanced#model-transform' },
          { text: '阅读：3D Tiles、glTF / GLB 与 B3DM', link: '/gis/cesium-core#3dtiles-gltf' }
        ]
      }
    ]
  },
  {
    slug: 'cesium-3d-practice-plus',
    title: 'Cesium 渲染、材质特效与三维交互实战',
    category: 'gis-cesium',
    description: '补齐 3D Tiles modelMatrix 旋转矩阵推导、时间动态可视化（Clock/CZML/SampledPositionProperty）、ArcType 三种航线与贴地材质、Label 模糊与压盖、海量图元批量渲染与 CallbackProperty 陷阱、多分辨率 DEM 融合、CustomShader 扫光、WebGL 显存与 Draw Call、相机事件坑与 Vue3/Vite 集成资源释放。',
    questions: [
      {
        id: 'cesium-plus-01',
        question: 'Cesium 中如何对 3D Tiles 模型绕自身中心做旋转（如调整模型朝向）？为什么直接修改 modelMatrix 模型会绕着地球飞走？heading/pitch/roll 分别绕哪个轴？',
        tags: ['modelMatrix', '矩阵变换', '模型旋转', 'heading/pitch/roll'],
        difficulty: '进阶',
        answer: `### 参考答案
- 现象解释：\`tileset.modelMatrix\` 是一个 4×4 矩阵，作用是把模型自身的「局部模型坐标系（MC）」变换到「世界 ECEF 坐标系（地心地固系，原点在地球中心，单位米）」。如果你写一个 90° 旋转矩阵直接赋给 \`tileset.modelMatrix\` 或 \`Matrix4.multiplyByMatrix3\` 去右乘世界旋转矩阵，旋转中心是**地球中心（0,0,0）**——你的模型离地球中心有 **6378 公里远**！绕地球自转轴或原点转 90°，模型就直接甩到半个地球之外去了（这才是「旋转后模型消失不见」的真正原因）。
- heading / pitch / roll（偏航/俯仰/翻滚）在局部 ENU（东-北-天 East-North-Up）坐标系中的含义：
  - **heading（偏航角）**：绕局部**向上轴（Up，即天顶方向）**旋转，0° 指向正北，顺时针增加（90° 朝东，180° 朝南，270° 朝西），单位是**弧度**（\`Cesium.Math.toRadians(角度)\`）。
  - **pitch（俯仰角）**：绕局部**横向右轴**旋转，描述抬头或低头，-90°（或 -\`Cesium.Math.PI_OVER_TWO\`）表示垂直朝下看（相机默认 pitch 是 -90° 俯视），正值朝上抬头。
  - **roll（翻滚角）**：绕局部**前进方向纵轴（Forward）**旋转，描述机身/相机自身侧翻倾斜，0 保持水平不侧倾。
- 正确做法「**以模型自身包围球中心为轴点做旋转**」：
  - 矩阵推导：先把模型世界位置平移到原点（\(T(-C)\)，其中 C 是模型初始包围球中心的世界笛卡尔坐标），再在模型局部坐标系旋转（\(R\)，如绕局部 Z 轴朝上旋转 \`Matrix3.fromRotationZ\`），最后平移回原位置（\(T(C)\)）：\`M' = M_base × T(-C) × T(C) × R\` 化为标准列向量作用顺序（Cesium 矩阵作用于列向量，矩阵左乘先作用于右侧括号）——**严格公式是 \`M_new = T(C) × R_local × T(-C) × M_base\`**（模型顶点 p → 先由 M_base 变换到初始世界位置 → T(-C) 移到模型中心为原点 → R_local 绕原点旋转 → T(C) 移回原中心）。
  - 工程上还有个更不容易算错的方法（推荐生产首选）：在模型目标中心位置用 \`Cesium.Transforms.eastNorthUpToFixedFrame(center)\` 构建一个局部东北天参考矩阵 \`enuMatrix\`，模型原始位置在 ENU 局部坐标里偏移 \`offset\`，每次旋转只要设置 \`modelMatrix = enuMatrix × fromTranslation(offset) × rotationMatrix\`——把旋转矩阵放在 enuMatrix 右侧乘（局部坐标系内乘），模型永远绕局部 Z（天顶）轴自转绝不会乱飞。

### 原理剖析
Cesium 矩阵乘法遵循 OpenGL 列主序约定：向量 p 是列向量，复合变换写作 \(v' = M_1 M_2 M_3 v\)，执行顺序是**从右往左**（先做 \(M_3\)，再做 \(M_2\)，最后做 \(M_1\)）。很多人混淆「左乘世界系旋转（绕世界地心转）」和「右乘局部系旋转（绕模型自身局部轴转）」——如果你的 \`modelMatrix\` 本来已经由 \`eastNorthUpToFixedFrame(center)\` 构建好了局部坐标系，那么直接 \`Matrix4.multiply(baseMatrix, localRotationMatrix4, resultMatrix)\`（右乘旋转矩阵）就是在**模型的局部坐标系里做旋转**！因为 p_local 先被 localRotationMatrix4 旋转了，随后整体又被 baseMatrix 搬到了地球该去的位置和局部朝向，跟「先绕世界原点旋转再平移」完全不同。想改朝向角度（heading）时更稳的做法是不要每次都叠乘上次的 modelMatrix（浮点累乘误差会越积越多导致矩阵正交性丢失模型拉伸变形），而是**每次根据初始基准矩阵或角度绝对值重新计算一次全新矩阵**！

### 代码示例
\`\`\`javascript
// 标准：在模型局部 ENU 参考系下设置绝对朝向角（推荐，无浮点累乘漂移）
function setTilesetRotation(tileset, longitudeDeg, latitudeDeg, heightMeters, headingDeg, pitchDeg = 0, rollDeg = 0) {
  // 1. 确定模型放置中心的 ECEF 坐标
  const centerCartesian = Cesium.Cartesian3.fromDegrees(longitudeDeg, latitudeDeg, heightMeters);
  // 2. 构建该点的局部东北天（East-North-Up）坐标系矩阵
  const enuMatrix = Cesium.Transforms.eastNorthUpToFixedFrame(centerCartesian);

  // 3. 在局部坐标系内构造 HeadingPitchRoll 旋转（Cesium 有现成构造器 Transforms.headingPitchRollToFixedFrame）
  const hpr = new Cesium.HeadingPitchRoll(
    Cesium.Math.toRadians(headingDeg),
    Cesium.Math.toRadians(pitchDeg),
    Cesium.Math.toRadians(rollDeg)
  );
  // headingPitchRollToFixedFrame 一步到位：生成以固定点为原点且旋转了 HPR 的世界矩阵
  tileset.modelMatrix = Cesium.Transforms.headingPitchRollToFixedFrame(
    centerCartesian,
    hpr
  );
}

// 若模型在 tileset.json 内部已自带模型变换（root.transform），整体 modelMatrix 叠加时
// 需要乘上初始 modelMatrix 以保证原旋转不被覆盖：把旋转作用在「以包围球中心为支点」处：
function rotateAroundBoundingCenter(tileset, deltaHeadingRad) {
  const center = tileset.boundingSphere.center; // 当前 ECEF 包围球中心
  // 局部 Z 轴旋转（绕模型竖直轴）：在 ENU 坐标系下构造纯旋转矩阵
  const enuBase = Cesium.Transforms.eastNorthUpToFixedFrame(center);
  const rotLocal = Cesium.Matrix4.fromRotationTranslation(
    Cesium.Matrix3.fromRotationZ(deltaHeadingRad)
  );
  // M' = enuBase × rotLocal × inverse(enuBase) × M_base（共轭变换，把局部 Z 旋转共轭映射到 ECEF 空间执行）
  const invEnu = Cesium.Matrix4.inverse(enuBase, new Cesium.Matrix4());
  const leftPart = Cesium.Matrix4.multiply(enuBase, rotLocal, new Cesium.Matrix4());
  tileset.modelMatrix = Cesium.Matrix4.multiply(
    Cesium.Matrix4.multiply(leftPart, invEnu, new Cesium.Matrix4()),
    tileset.modelMatrix,
    new Cesium.Matrix4()
  );
}
\`\`\`

### 常见追问
「修改了 tileset.modelMatrix 后需要手动 requestRender 吗？」——在默认连续渲染模式下不需要，下一帧自动按新矩阵渲染；但如果你开启了按需渲染（\`scene.requestRenderMode = true\`），修改 modelMatrix 内部不一定触发渲染标记，最好显式调一句 \`viewer.scene.requestRender()\`。`,
        relatedPointIds: ['3d-crs-model-transform', 'cesium-coords-camera-pick', 'cesium-3dtiles-gltf'],
        relatedDocs: [
          { text: '阅读：模型坐标与地理坐标转换、空间裁剪', link: '/gis/cesium-advanced#model-transform' },
          { text: '阅读：坐标变换、相机控制与拾取交互', link: '/gis/cesium-core#coord-camera-pick' }
        ]
      },
      {
        id: 'cesium-plus-02',
        question: 'Cesium 的时间动态可视化怎么做？Clock、JulianDate、SampledPositionProperty 和 CZML 各自是什么角色？',
        tags: ['CZML', 'Clock', 'SampledProperty', '轨迹回放'],
        difficulty: '高频',
        answer: `### 参考答案
Cesium 把「时间」作为一等公民（与静态 Three.js 最大区别之一），核心四大组件各司其职：
1. **Clock（时钟）**：整个场景的时间节拍器（\`viewer.clock\`），管「时间怎么流」。
   - 关键属性：\`startTime\`、\`stopTime\`、\`currentTime\`（JulianDate 儒略日期对象）；\`multiplier\`（倍速，如 60 表示真实世界过 1 秒场景过 60 秒，1 分钟模拟 1 小时卫星轨道）；\`shouldAnimate\`（true 时时间流动，false 暂停）；\`clockRange\`（时间到达边界行为：\`LOOP_STOP\` 循环播放、\`CLAMPED\` 停在结束时间、\`UNBOUNDED\` 无限流逝）。
2. **JulianDate（儒略时间）**：天文与航天领域标准的高精度时间表示法（从公元前 4713 年 1 月 1 日中午连续计天数，双浮点存储避免毫秒精度丢失），所有 Entity 的时间属性采样都是基于 JulianDate（不是 JS Date），互相转换用 \`Cesium.JulianDate.fromDate(jsDate)\` 和 \`toDate\`。
3. **属性系统（Property）与采样**：Entity 的每个属性（如 position、orientation、label.text）不是普通的值，而是**实现了 getValue(time) 接口的 Property 对象**！Cesium 渲染每一帧时，拿着 \`viewer.clock.currentTime\` 去问每个属性：「在 currentTime 这一刻你的值是多少？」
   - 固定值会自动包装成 \`ConstantProperty\`。
   - \`CallbackProperty\`：用户传一个回调函数 \`(time, result) => ...\`，每一帧都执行回调实时算值（灵活但每帧回调必须轻量！）。
   - **\`SampledProperty\`（以及专为位置定制的 \`SampledPositionProperty\`）**：预先把离散的「时间戳 → 数值」样本点存进去（如每分钟一颗卫星的位置），当 Cesium 请求两个样本点之间的某个时刻时，**自动做插值计算**——支持线性插值、拉格朗日插值、Hermite 厄米特插值（轨迹平滑加减速，运动更自然），并支持外推设置（forwardExtrapolationType）和内插外推时长。
4. **CZML（Cesium Language）**：用 **JSON 格式**描述随时间变化的场景数据的开放规范（一个 JSON 数组，每个元素是一个 packet 对象，通过 \`id\` 唯一标识一个实体，通过 \`availability\` 定义生存时间区间）。前端通过 \`Cesium.CzmlDataSource.load(czmlJson)\` 一键加载成一堆带时间属性的 Entity 自动和 Clock 联动播放。
   - position 数组压缩写法：把 startTime 声明为 \`"epoch": "2026-12-29T08:00:00Z"\`，后续 position 数组写成 \`[0, x1, y1, z1, 60, x2, y2, z2, ...]\`——每 4 个数一组，第一个数表示相对 epoch 的**秒偏移量**，后三个数是 ECEF 笛卡尔坐标（或 \`cartographicDegrees: [秒偏移, 经度, 纬度, 高度, ...]\` 更直观）。轨迹尾迹 \`path: { trailTime: 600, leadTime: 0, width: 2 }\` 表示只显示过去 600 秒到当前时刻的航迹线（当前时刻之前的轨迹尾巴随时间滑动，不会整条历史线全画出来）。

### 原理剖析
为什么飞行器运动不仅要设 position 还要设 \`orientation: new Cesium.VelocityOrientationProperty(positionProperty)\`？因为位置只告诉飞机「在哪里」，没告诉飞机「机头朝哪边」——如果你只设 position，glTF 飞机模型的机头会一直固定朝向初始方向倒着飞或横着飞！VelocityOrientationProperty 会根据当前时刻 position 的速度矢量（位置随时间变化的导数方向）自动计算出沿速度方向的朝向四元数（Quaternion），使模型前进方向始终对准运动方向（若模型建模时机头是 +Y 而不是 +X 轴，需要用 \`VelocityReferenceProperty\` 或额外固定旋转四元数 Quaternion 相乘校正模型基准轴向）。SampledProperty 插值默认线性连接两点，在采样间隔较稀时（如 1 分钟一个点）飞机会走折线，用 \`positionProperty.setInterpolationOptions({ interpolationDegree: 3, interpolationAlgorithm: Cesium.HermitePolynomialApproximation })\` 三次 Hermite 插值可获得平滑曲线。

### 代码示例
\`\`\`javascript
// 纯 JS 代码实现带时间采样的轨迹回放（无需依赖 CZML 文件）
const startTime = Cesium.JulianDate.fromIso8601('2026-12-29T08:00:00Z');
const stopTime = Cesium.JulianDate.addSeconds(startTime, 600, new Cesium.JulianDate()); // 10 分钟过程

// 1. 配置 Clock 循环播放，60 倍速（10 分钟过程 10 秒播完）
viewer.clock.startTime = startTime.clone();
viewer.clock.stopTime = stopTime.clone();
viewer.clock.currentTime = startTime.clone();
viewer.clock.multiplier = 60;
viewer.clock.clockRange = Cesium.ClockRange.LOOP_STOP;
viewer.clock.shouldAnimate = true;

// 2. 构建位置采样属性（经纬度+高度随时间线性/厄米特插值）
const positionProp = new Cesium.SampledPositionProperty();
const keyframes = [
  { offsetSec: 0,   lon: 116.30, lat: 39.90, alt: 2000 },
  { offsetSec: 150, lon: 116.40, lat: 39.95, alt: 3500 },
  { offsetSec: 300, lon: 116.55, lat: 40.05, alt: 4000 },
  { offsetSec: 450, lon: 116.75, lat: 40.08, alt: 3800 },
  { offsetSec: 600, lon: 116.95, lat: 40.15, alt: 3000 }
];
for (const k of keyframes) {
  const t = Cesium.JulianDate.addSeconds(startTime, k.offsetSec, new Cesium.JulianDate());
  positionProp.addSample(t, Cesium.Cartesian3.fromDegrees(k.lon, k.lat, k.alt));
}
positionProp.setInterpolationOptions({
  interpolationAlgorithm: Cesium.HermitePolynomialApproximation,
  interpolationDegree: 3
});

// 3. 创建实体：位置随时间变化、姿态自动跟随速度方向、尾迹只保留过去 120 秒
const entity = viewer.entities.add({
  position: positionProp,
  orientation: new Cesium.VelocityOrientationProperty(positionProp),
  model: {
    uri: '/models/aircraft.glb',
    scale: 0.8,
    minimumPixelSize: 48 // 远距离保证最小屏幕像素可见，避免模型缩小到看不见
  },
  path: {
    show: true,
    resolution: 1, // 路径采样间隔（秒）
    material: new Cesium.PolylineGlowMaterialProperty({ glowPower: 0.2, color: Cesium.Color.CYAN }),
    width: 3,
    leadTime: 0,
    trailTime: 120
  }
});
viewer.trackedEntity = entity; // 视角锁定跟随该运动实体（右键取消跟踪 viewer.trackedEntity = undefined）
\`\`\`

### 常见追问
「轨迹回放完成后怎么重置回起点重新播？」——直接把 \`viewer.clock.currentTime = viewer.clock.startTime\`，并把 \`viewer.clock.shouldAnimate = true\` 即可；如果是用户点击了时间轴也能用 \`viewer.timeline.zoomTo(startTime, stopTime)\` 缩放时间轴视图范围（注意 timeline.zoomTo 参数也是 JulianDate）。`,
        relatedPointIds: ['cesium-datasource-imagery-terrain', 'cesium-entity-primitive', 'cesium-arch-scene'],
        relatedDocs: [
          { text: '阅读：DataSource、ImageryLayer 与 TerrainProvider', link: '/gis/cesium-core#layers-terrain' },
          { text: '阅读：Entity 与 Primitive 的底层区别', link: '/gis/cesium-core#entity-primitive' }
        ]
      },
      {
        id: 'cesium-plus-03',
        question: 'Cesium 画折线（Polyline）时 ArcType 的三种模式有什么区别？贴地线（clampToGround）有哪些限制与深度冲突问题？',
        tags: ['Polyline', 'ArcType', 'clampToGround', '贴地线'],
        difficulty: '高频',
        answer: `### 参考答案
- 三种 \`ArcType\`（定义相邻两个三维点之间的连线路径如何沿椭球弯曲插值，\`granularity\` 参数控制每段细分弧度间隔）：
  1. \`ArcType.GEODESIC\`（**大地线 / 大圆航线，默认值**）：连接两点沿 WGS84 椭球表面的大圆短路径插值（保持航向大圆线）。两点连线会贴合椭球曲率往地心弯，在平面墨卡托投影下跨纬度大时弧线向上拱起。**适合画地球表面两点间的飞行航线、卫星连线**。
  2. \`ArcType.RHUMB\`（**恒向线 / 等角航线**）：连接两点保持固定方位角（罗经航向角恒定不变）的曲线（数学上的等角航线 loxodrome）。在墨卡托投影下恒向线是一条**直线**（水手历史上航海最喜欢按恒向线画直线掌舵，虽然它不是最短距离——除非正东正西沿赤道走，恒向线比大圆航线绕远），在三维球面上会呈现螺旋趋向极点的曲线。**适合航海航线图、固定罗盘航向飞行**。
  3. \`ArcType.NONE\`（**空间直线 / 弦线**）：在三维笛卡尔空间（ECEF）中两点之间直接画一条穿过地球内部的笔直弦线，完全不考虑地球曲率。两点距离几千公里时中间会深深埋进地球内部看不见（只有两端露出来或视线穿透地心）！**只适用于局部小范围（几百米～几公里）空间连线、激光射线、室内/小区三维连线**。
- \`clampToGround: true\`（贴地线）原理与限制：
  - 原理：不把线画在固定高度上，而是根据地形/地表起伏把折线投影包裹到地形表面（底层使用 \`GroundPolylinePrimitive\` + \`GroundPolylineGeometry\` 和阴影体分类渲染技术实现，使线严格贴地形且不被小山坡挡住消失）。
  - 关键限制（面试高频坑）：
    1. **宽度与材质差异**：贴地几何不能用普通 PolylineGeometry 的简单 per-vertex 顶点颜色数组渲染多色渐变，Entity 贴地线材质兼容性依赖当前图形设备（Cesium 提供 \`Cesium.Entity.supportsMaterialsforEntitiesOnTerrain(scene)\` 静态方法检测当前场景是否支持贴地实体使用 Color 以外的材质——在不支持的设备上非纯色材质贴地线会退化为平面高度渲染甚至看不见）。
    2. **不支持逐顶点颜色（colorPerVertex）与自定义材质着色器**：贴地线底层走 GroundPolylinePrimitive，每个 GeometryInstance 属性只支持单个实例颜色属性，所以**不支持像普通线那样一条线起点红色终点绿色渐变**（要做分段着色或自己沿地形采样高度 \`scene.sampleHeight\` 用普通 PolylineGeometry 加偏移画）。
    3. **性能与瓦片加载依赖**：贴地线依赖地形瓦片网格细分计算贴合，当地形还没加载出来或相机拉得很远时贴合高度不够精细，线可能穿插进山体；开启高精度地形后首次平移需重新细分贴合线段，大量百万级贴地线计算开销大。
- 线段被地形或模型遮挡、穿插闪烁（z-fighting 深度冲突）怎么办？
  - **z-fighting（深度闪烁/条纹摩尔纹）**：线或面与地球表面/模型表面的深度值几乎相等，GPU 深度缓冲精度（浮点精度与摄像机 near/far 比例有关）无法区分谁前谁后，画面抖动一下线就一半在上面一半在下面闪。**解决方案**：
    1. 非贴地线在高度上稍微抬高几米（如在地形高度基础上加 height + 2.0m）。
    2. 调整相机远近裁剪面比例（Cesium 默认 \`farToNearRatio\` 很大，不要为了看远处把 near 调得太小如 0.1 米而 far 设 1000 万公里，极度压缩了深度缓冲有效精度，默认保持合理比例即可）。
    3. 贴地线使用 \`zIndex\` 属性（贴地几何专用，数值大的叠在数值小的上面）。
    4. 希望线被山挡住时也能半透明看到 → 设置 \`depthFailMaterial\`（深度失败时的材质，如设置一个低透明度红色虚线表示被遮挡部分，正常可见部分用 \`material\` 亮色）——这个属性在应急指挥、地下管网显示里非常常用！\`depthTestAgainstTerrain\` 是控制「场景内所有物体是否和地形做深度测试」的全局开关（设 false 所有线都不被地形挡全部穿透显示，设 true 遵循真实遮挡）。

### 原理剖析
为什么贴地线（GroundPolylinePrimitive）能不被山坡挡住而普通线容易被挡住？普通 Polyline 是三维空间中的一根 3D 管道，画在山坡内侧 1cm 或浮在空中 5m 由三维几何顶点决定；而贴地线渲染时实际上是**把折线作为「贴花（Decal / Classification）」投影到地球地表分类材质里**（Cesium 内部用 3D 阴影体技术 classification volume 将特定区域的地表着色替换或叠加），所以它不是一根悬空的几何棍子，而是「涂在地表皮肤上的一层漆」，山体抬升它也抬升，自然顺着地形起伏不会被山体挡住（前提是地形本身渲染出来了）——这也是为什么设 \`depthTestAgainstTerrain = true\` 时贴地线绝不会穿过山体内部消失，只会在山体背面的那部分贴地线自然被山挡住！

### 代码示例
\`\`\`javascript
// 1. 对比三种 ArcType：北京到上海航线
const bj = Cesium.Cartesian3.fromDegrees(116.4074, 39.9042, 0);
const sh = Cesium.Cartesian3.fromDegrees(121.4737, 31.2304, 0);

function addRouteLine(arcType, colorHex, clamp) {
  return viewer.entities.add({
    polyline: {
      positions: [bj, sh],
      width: 4,
      arcType: arcType, // GEODESIC / RHUMB / NONE
      clampToGround: clamp,
      material: new Cesium.PolylineGlowMaterialProperty({
        glowPower: 0.15,
        color: Cesium.Color.fromCssColorString(colorHex)
      })
    }
  });
}
// 注意：如果不支持贴地非纯色材质，可将 material 换成 Color.RED 并 clampToGround: true
if (Cesium.Entity.supportsPolylinesOnTerrain(viewer.scene)) {
  viewer.entities.add({
    polyline: {
      positions: [bj, sh],
      width: 5,
      clampToGround: true,
      zIndex: 10, // 多条贴地线重叠时控制上下叠放顺序
      material: new Cesium.ColorMaterialProperty(Cesium.Color.ORANGE),
      depthFailMaterial: new Cesium.PolylineDashMaterialProperty({
        color: Cesium.Color.RED.withAlpha(0.4), // 被遮挡部分显示为半透明红色虚线
        dashLength: 12
      })
    }
  });
}

// 2. 悬浮高光线（带高度偏移避开深度闪烁）
viewer.entities.add({
  polyline: {
    positions: Cesium.Cartesian3.fromDegreesArrayHeights([
      116.38, 39.90, 120,
      116.40, 39.92, 120,
      116.43, 39.95, 120
    ]),
    width: 3,
    material: Cesium.Color.CYAN,
    arcType: Cesium.ArcType.NONE
  }
});
\`\`\`

### 常见追问
「为什么 2D 平面模式（SceneMode.SCENE2D）下所有弧线看起来都是弯的？」——2D 模式把 WGS84 椭球展开投影到平面墨卡托坐标系，地球曲率大圆线在墨卡托平面上映射成曲线（除了正东西向纬线），所以跨高纬度东西航线在 2D 墨卡托下两端低中间高向上拱起是正常的投影效果。`,
        relatedPointIds: ['cesium-entity-primitive', 'cesium-coords-camera-pick', 'gis-coordinate-projection'],
        relatedDocs: [
          { text: '阅读：Entity 与 Primitive 的底层区别', link: '/gis/cesium-core#entity-primitive' },
          { text: '阅读：坐标变换、相机控制与拾取交互', link: '/gis/cesium-core#coord-camera-pick' }
        ]
      },
      {
        id: 'cesium-plus-04',
        question: 'Cesium 中的 Label / Billboard 文字模糊、互相压盖、被地形挡住看不见、生僻字变方框怎么解决？',
        tags: ['Label', 'Billboard', '标注模糊', '碰撞检测'],
        difficulty: '高频',
        answer: `### 参考答案
1. **文字模糊（最常见）原因与对策**：
   - **scale 缩放过大放大纹理位图**：Cesium Label 底层是把文字画到 2D Canvas 上生成一张**纹理贴图**再贴在 Billboard 上！如果你设 \`font: '24px sans-serif'\` 又把 \`scale\` 设为 3，Cesium 会把低分辨率纹理直接拉伸 3 倍显示——马赛克锯齿模糊！
     - 正确做法：直接增大 \`font\` 字号（如设 \`font: '48px "Microsoft YaHei", sans-serif'\`），让 \`scale\` 保持 1.0（Cesium 在 canvas 生成纹理时会自动结合 \`viewer.canvas\` 的 \`devicePixelRatio\` 或 textScale 机制高清绘制——更准确地说，高清屏 Retina 下如果 font 很小 scale 又拉大就会糊，保持 font 像素数足够大 + scale=1，或者使用支持高清字号的写法并控制远距离用 scaleByDistance 等比缩小）。
     - 补充：\`scaleByDistance: new Cesium.NearFarScalar(近距, 近距缩放比, 远距, 远距缩放比)\` 只在相机距离远的时候把标签**缩小**（例如近处 1000m scale 1.0、远处 50000m scale 0.6），这样纹理是被缩小采样而非放大，配合抗锯齿（mipmap）会更清晰，绝不会模糊！
   - **CSS transform 缩放容器导致**：部分项目大屏为了适配 1920×1080 分辨率把外层 DOM 容器用 CSS \`transform: scale(1.5)\` 拉伸，Cesium canvas 内部像素尺寸没同步调整就被浏览器位图拉伸模糊——大屏适配不要用外层 CSS transform 缩放，应该用分辨率自适应 viewport 或调整 Cesium 容器尺寸。
2. **标注互相重叠压盖（满屏字叠在一起没法看）**：
   - 按相机距离显隐：给 Label 设置 \`distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0, 20000)\`（只有相机距离标注点 20km 以内才显示文字，50km 外只留图标不显示文字），或设置 \`scaleByDistance\` 远距离缩到 0 看不见。配合 \`translucencyByDistance\` 远距离文字透明渐隐更柔和。
   - 聚合显示：大量点位密集区域用 \`PointPrimitiveCollection\` + 自定义聚合算法（把屏幕距离小于 50px 的点聚成一个聚合图标显示数量，点击放大展开）。
   - 样式化避让：Label 属性里设置 \`pixelOffset: new Cesium.Cartesian2(0, -30)\`（把文字往图标上方偏移 30 像素避开图标本体）、\`showBackground: true\`、\`backgroundColor\` 配半透明深色背景让重叠文字可读；或引入第三方 canvas 屏幕碰撞检测库（如 cesium-label-collision 自定义筛选非重叠标签集合）。
3. **被地形/模型挡住看不见与「穿墙可见」的权衡**：
   - 默认 Label 受深度测试影响，在山后面就被山挡住。常用一招 \`disableDepthTestDistance: Number.POSITIVE_INFINITY\`（**无限远处都不做深度测试 → 标签永远置顶穿透地球可见**）。
   - **副作用**：如果你把 disableDepthTestDistance 设成无穷大，**地球背面的 POI 标注也会直接穿透过整个地球正面显示出来**！用户正面看北京会看见背面纽约的标注浮在上面。
   - 专业折中做法：把 disableDepthTestDistance 设为一个**业务合理距离值**（如 \`2000000\`（2000km）或 \`50000\`（50km））——近中距离保证标注不被楼挡住，距离超过阈值恢复深度测试避免背面的点穿墙出来；配合 \`heightReference: Cesium.HeightReference.CLAMP_TO_GROUND\` 让标签位置紧贴地表不悬空钻地，以及设置 \`pixelOffset\` 抬高避免埋在山体表面下。
4. **生僻汉字、繁体字、Emoji 显示为方框（豆腐块 □）或问号**：
   - Label 用的是 Canvas 2D 的 \`ctx.font\` 调用**操作系统本地字体库**渲染，指定 \`font: '24px Consolas'\`（英文字体）遇到生僻汉字且系统未安装对应字库（生僻字区 CJK Extension B 需要宋体扩展字库/思源宋体扩展支持）就会回退不到字体显示方框！
   - 解决：font 字体族列表里追加系统中文字体回退如 \`font: '22px "Microsoft YaHei", "SimSun", "PingFang SC", sans-serif'\`；若必须显示极端生僻字（如人口地名生僻字），可预先用 Canvas 把该字渲染成 PNG 图片走 Billboard image 展示。

### 原理剖析
为什么 Label 不能像 HTML div 文字那样天生矢量无损放大？因为 Cesium Label 底层走的是 GPU 纹理管线（打包到 BillboardCollection 共享图集 Texture Atlas 里合批渲染，一次 Draw Call 画出几千个 Label），文字在创建或修改 text/font 属性时被栅格化进纹理图集缓存。因此频繁修改 Label 的 text 属性（例如每秒更新一次 1000 个设备的实时温度 Label 文本）**非常消耗性能**——每次 text 改变都会重新调用 Canvas 绘制、重新打包纹理图集、重新上传 GPU 纹理！性能优化经验是：高频变动的数字文本不要每帧更新 Label，可以固定显示图标，鼠标悬浮时只更新 1 个「选中信息 Label」文本，或者降频到 1 秒更新一次；如果只有固定几百个标签名不变的静态文字，批量共享材质和字体样式完全没问题。

### 代码示例
\`\`\`javascript
// 实用的高清业务标签配置模板（高清字体 + 悬浮偏移 + 距离缩放 + 防穿墙阈值）
viewer.entities.add({
  position: Cesium.Cartesian3.fromDegrees(116.39, 39.90, 0),
  point: {
    pixelSize: 8,
    color: Cesium.Color.CYAN,
    outlineColor: Cesium.Color.WHITE,
    outlineWidth: 2,
    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND // 贴地高度参考
  },
  label: {
    text: '西城区重点保障点位',
    font: '22px "Microsoft YaHei", "PingFang SC", sans-serif', // 字体像素本身足够大
    scale: 1.0, // 不要把 scale 设为 3 去拉大纹理！
    fillColor: Cesium.Color.WHITE,
    style: Cesium.LabelStyle.FILL_AND_OUTLINE, // 填充+描边双重绘制，文字在山地背景上也清晰
    outlineWidth: 3,
    outlineColor: Cesium.Color.BLACK.withAlpha(0.8),
    pixelOffset: new Cesium.Cartesian2(0, -24), // 往图标上方偏移 24px
    showBackground: true,
    backgroundColor: Cesium.Color.fromCssColorString('#1e293b').withAlpha(0.75),
    backgroundPadding: new Cesium.Cartesian2(8, 5),
    disableDepthTestDistance: 50000, // 50km 内不被建筑遮挡，超过 50km 恢复深度测试防地球背面标注穿墙！
    distanceDisplayCondition: new Cesium.DistanceDisplayCondition(0.0, 80000), // 超 80km 隐藏文字防拥挤
    scaleByDistance: new Cesium.NearFarScalar(2000, 1.0, 80000, 0.55), // 远处缩小而非模糊放大
    heightReference: Cesium.HeightReference.CLAMP_TO_GROUND
  }
});
\`\`\`

### 常见追问
「Label 和 Billboard 能不能合并成一个图元省内存？」——Label 本身就是继承自 Billboard 概念扩展的特殊 Billboard（Label 的图形最终就是在 LabelCollection 内部委托给内部的 BillboardCollection 画的），所以 Label 的渲染开销和带图标的 Billboard 差不多，Label 贵在动态更新 text 时的纹理重绘。`,
        relatedPointIds: ['cesium-entity-primitive', 'cesium-arch-scene', 'cesium-perf-preload-offline'],
        relatedDocs: [
          { text: '阅读：Entity 与 Primitive 的底层区别', link: '/gis/cesium-core#entity-primitive' },
          { text: '阅读：Cesium 整体架构与核心对象', link: '/gis/cesium-core#architecture' }
        ]
      },
      {
        id: 'cesium-plus-05',
        question: '海量点、线、多边形渲染有哪些高性能手段？CallbackProperty 为什么经常把帧率拖垮？怎么写才正确？',
        tags: ['海量渲染', 'Primitive', 'CallbackProperty', 'Draw Call'],
        difficulty: '进阶',
        answer: `### 参考答案
海量静态/准静态要素高性能渲染的四层武器（性能从低到高）：
1. **专用集合类 Collection**（比 Entity 轻得多，内部直接批量合并到底层图元集合）：
   - 纯点：\`scene.primitives.add(new Cesium.PointPrimitiveCollection())\`（一个点只要像素圆点，不需要文字图标，10 万个点依然流畅）。
   - 图标/贴图点：\`Cesium.BillboardCollection()\`（批量广告牌图标）。
   - 标签：\`Cesium.LabelCollection()\`（内部也是 Billboard 合批）。
   - 普通线/矩形框：\`Cesium.PolylineCollection()\`（\`add({ positions, width, material })\`，比在 viewer.entities 里一个个加几千条线快得多）。
2. **Primitive + GeometryInstance 实例化合并批处理（渲染数万个几何体核心手段）**：
   - 为什么 Entity 慢？因为每个 Entity 内部要经过 Property 求值、EntityUpdater 状态检查、Geometry 实例创建等一系列高层对象包装，10 万个 Entity 意味着 10 万次甚至更多 Draw Call（绘制调用），CPU 每秒根本提交不完！
   - \`Primitive\` 允许你把**10000 个多边形（RectangleGeometry / PolygonGeometry）或盒子 GeometryInstance 全部塞进一个数组，共享同一个 Appearance（外观材质）一次性交给 WebGL 渲染**——只需 **1 次 Draw Call**（或极少数几次）！
   - 每个 GeometryInstance 可以绑定自定义属性 \`attributes: { color: Cesium.ColorGeometryInstanceAttribute.fromColor(color) }\`（实例颜色）、\`id\`（用于 scene.pick 拾取拿到具体的实例 ID，支持逐实例点击变色 \`primitive.getGeometryInstanceAttributes(id).color = ...\` 不重建几何体！）。
3. **异步几何构造（Primitive 的 asynchronous: true）**：创建大批量 Primitive 时设置 \`asynchronous: true\`（默认 true），Cesium 会把几何顶点的组合计算放到 Web Worker 线程池里异步构建（组合好后通过 GeometryPipeline 拼接合并成一批 GPU 顶点缓冲），不阻塞主线程 UI；只有 \`ready\` 后才上屏。
4. **CallbackProperty 的正确使用姿势（避坑重中之重）**：
   - **误区场景（每帧拖垮帧率元凶）**：有人给几百个多边形 Entity 的 \`polygon.positions\` 或 \`polygon.hierarchy\` 包一个 CallbackProperty，然后在回调里**每一帧 new 一个巨大的 PolygonHierarchy 和几万个 Cartesian3 顶点数组**，还修改点位置做动态雷达扫描扇形旋转。
   - 为什么致命？因为多边形的位置/轮廓一变，Cesium 判定几何形状 dirty，**必须重新三角剖分（earcut）并把新顶点缓冲重新打包上传 GPU**，再加上每帧几万个 JS 对象 new 出来产生巨量垃圾触发 GC（Garbage Collection）频繁停顿 → 帧率直接从 60 掉到 3～5 帧！
   - **正确做法**：区分「**变颜色/透明度（材质属性）**」和「**变形状/位置（几何属性）**」：
     - 如果只是做「扩散光圈呼吸、渐隐渐显、颜色闪动、流动扫描颜色变化」，**几何顶点完全不动！** 只给 \`material.color\` 的 alpha 或 \`MaterialProperty\` 的颜色用 CallbackProperty（或者在自定义材质里用 uniform 传时间 uniform 让 GPU 自己在片元着色器里算动画，CPU 端零回调零几何重算），GPU 只改片元颜色，0.5ms 都不用！
     - 如果位置确实要动（如移动小图标），只移动位置属性 \`position\` 用 SampledProperty 或轻量 CallbackProperty（内部复用预分配的 \`result\` 临时对象修改 Cartesian3 的 x,y,z 返回，**绝不每次 new Cartesian3()**）；切忌在每帧回调里重建 PolygonHierarchy 多边形轮廓！动态雷达扇形旋转应该创建 1 个椭圆/多边形然后每帧只更新它的 \`rotation\` 属性（旋转 Entity 不需要重算几何轮廓，只旋转模型矩阵即可），这才是正解！

### 原理剖析
Cesium 帧渲染管线里更新几何与更新 uniform 的成本完全不在一个量级：
- **材质 uniform 更新**：只往 WebGL 的 uniform 变量写 4 个 float（\`uniform4fv\`），CPU 耗时纳秒级，GPU 在下一次 drawElements 时在数百万像素上并行执行片元着色器算颜色——GPU 天生就是为并行跑百万次片元计算设计的！
- **几何重建（Geometry 重新生成）**：涉及 JS 内存分配（创建 Float64Array 顶点坐标）→ 三维 Cartesian3 与 2D 投影转换 → 三角剖分算法（多边形越复杂洞越多 O(n²) 拓扑切割越慢）→ 计算法线/纹理坐标 → 重新创建 WebGL VBO/EBO 缓冲并缓冲数据拷贝到 GPU（\`gl.bufferData\`）→ 删除旧缓冲释放显存。整个过程轻则几毫秒，大面重则几百毫秒，而且还发生在主线程或反复触发 Worker 通信！
所以三维特效第一准则：**能写进 Shader 用 uniform 时间变量算的动画，绝不在 JS 里改顶点！**（旋转扩散波纹、流动光效、呼吸灯都是改片元 shader 里的 alpha 或材质颜色，模型矩阵只改旋转四元数）。

### 代码示例
\`\`\`javascript
// 正例 1：10000 个多边形合并为一个 Primitive 渲染，支持独立拾取改色（仅 1～几次 Draw Call）
const instances = [];
const colorById = new Map();

for (let i = 0; i < 10000; i++) {
  const lon = 116.0 + (i % 100) * 0.01;
  const lat = 39.0 + Math.floor(i / 100) * 0.01;
  const id = 'poly-' + i;
  const color = new Cesium.Color(Math.random(), 0.5, 0.8, 0.8);
  colorById.set(id, color);

  instances.push(new Cesium.GeometryInstance({
    id: id, // 拾取时返回的 instance id
    geometry: new Cesium.RectangleGeometry({
      rectangle: Cesium.Rectangle.fromDegrees(lon, lat, lon + 0.009, lat + 0.009),
      height: 0
    }),
    attributes: {
      color: Cesium.ColorGeometryInstanceAttribute.fromColor(color)
    }
  }));
}

const batchPrimitive = viewer.scene.primitives.add(new Cesium.Primitive({
  geometryInstances: instances,
  appearance: new Cesium.PerInstanceColorAppearance({ flat: true, translucent: true }),
  asynchronous: true
}));

// 点击改色：只改该实例的颜色属性数组，不重建任何几何！
viewer.screenSpaceEventHandler.setInputAction((movement) => {
  const picked = viewer.scene.pick(movement.position);
  if (picked && picked.primitive === batchPrimitive && picked.id) {
    const attr = batchPrimitive.getGeometryInstanceAttributes(picked.id);
    if (attr) {
      attr.color = Cesium.ColorGeometryInstanceAttribute.toValue(Cesium.Color.RED, attr.color);
    }
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);

// 正例 2：材质颜色呼吸闪烁（不改几何！）与位置移动复用临时对象（不 new 垃圾对象）
const scratchColor = Cesium.Color.RED.clone();
const pulsingColor = new Cesium.CallbackProperty((time, result) => {
  const alpha = 0.5 + 0.4 * Math.sin(Cesium.JulianDate.toDate(time).getTime() * 0.003);
  return Cesium.Color.clone(Cesium.Color.YELLOW, result || scratchColor).withAlpha(alpha);
}, false); // isConstant = false，表示每帧需要调用获取新值（但因几何不变，不会触发重三角剖分！）

viewer.entities.add({
  position: Cesium.Cartesian3.fromDegrees(116.4, 39.9, 100),
  ellipse: {
    semiMajorAxis: 800, // 半径固定不变，三角网格不重建！
    semiMinorAxis: 800,
    material: pulsingColor // 仅材质 alpha 变化，片元着色器重新上色即可，性能极快！
  }
});
\`\`\`

### 常见追问
「CallbackProperty 构造时第二个参数 isConstant 传 true 还是 false？」——\`isConstant = true\` 表示返回的结果恒定不变（虽然走 CallbackProperty 但每次返回一样，几何更新器在发现值没变化时不会重算几何）；\`isConstant = false\` 表示值随时在变（如果是位置几何属性的 callback，Cesium 会认为它每帧都可能变从而尝试每帧更新几何，所以像椭圆旋转角度 rotation 属性用 false 时也要确认更新器走增量矩阵还是全量重建——旋转椭圆大半径几千个顶点每帧三角化依然比想象中贵，做雷达旋转最好用少量多边形轮廓或自定义扇形贴图旋转 Primitive 纹理）。最稳妥的高性能雷达就是一张旋转的 PNG 雷达贴图贴在半透明椭圆平面上让 rotation 或纹理 UV 去动，几何固定简单！`,
        relatedPointIds: ['cesium-entity-primitive', 'cesium-perf-preload-offline', '3d-lightweight'],
        relatedDocs: [
          { text: '阅读：Entity 与 Primitive 的底层区别', link: '/gis/cesium-core#entity-primitive' },
          { text: '阅读：大规模场景优化、预加载与离线部署', link: '/gis/cesium-advanced#perf-offline' }
        ]
      },
      {
        id: 'cesium-plus-06',
        question: '多分辨率 DEM 地形数据如何融合并接入 Cesium？sampleTerrainMostDetailed 为什么返回高度不准或 undefined？',
        tags: ['DEM融合', '地形切片', 'sampleTerrainMostDetailed', 'QuantizedMesh'],
        difficulty: '进阶',
        answer: `### 参考答案
- **viewer.terrainProvider 只能挂一个地形提供者**：Cesium 场景的地形表面（\`scene.globe.terrainProvider\`）同一时间只能使用**一个** TerrainProvider 实例——不能像影像图层（imageryLayers 可以叠 10 层瓦片）那样直接叠两个不同区域的 DEM 地形服务自动拼接融合！多源 DEM 的正确融合必须在**服务端切片前处理阶段完成数据镶嵌融合**：
  1. **统一坐标基准**：确认不同来源 DEM（如公开 30m SRTM、12.5m ALOS PALSAR、本地 5m 航空测绘 DEM）都是椭球高还是海拔高（正高需要加当地大地水准面高程改正 geoid undulation，否则地形整体抬升或下沉几十米，导致模型悬空！）、统一投影（转成相同的经纬度 EPSG:4326 或 CGCS2000 地理坐标，Cesium 地形切片输入通常是经纬度高程格网）。
  2. **镶嵌与边缘羽化（Mosaic）**：用 GDAL \`gdalbuildvrt\` 合并虚拟栅格，遇到重叠区低精度 DEM 和本地高精度 DEM 边缘高度跳变形成悬崖断层时，设置重叠过渡区羽化混合（VRT 源配置的 source_properties / 平滑接缝）或直接用本地高精度 DEM 覆盖区域作为最高优先级、外围延伸到低精度 DEM。
  3. **统一分辨率重采样与格网对齐**：重采样（如 gdalwarp \`-tr\` 指定目标像素大小、\`-r bilinear\` 双线性插值、\`-tap\` 对齐目标格网范围到整数分辨率倍数）确保格网边界严丝合缝；无数据区 NoData 填充处理（用周围邻域插值填补空洞，否则 Cesium 切片后空洞区域地形会垂直拉出一根根细针尖或塌陷！）。
  4. **切 Quantized Mesh 地形瓦片**：用 CesiumLab、Cesium Terrain Builder 或自研切片工具把融合后的 GeoTIFF 切成 Cesium 标准的 **quantized-mesh-1.0** 格式瓦片目录 + \`layer.json\`（\`layer.json\` 里声明 \`format: "quantized-mesh-1.0"\`、\`projection\`、\`bounds\`、每层的 \`available\` 可用瓦片范围数组，或者 metadataAvailability 描述子层级元数据），挂静态 Web 服务器（开启 gzip）后通过 \`new Cesium.CesiumTerrainProvider({ url: '...' })\` 赋给 viewer。如果是自定义局部小范围高精度地形覆盖，要用支持多层或多范围 custom 数据合并的工具在切片阶段合并进同一个 layer.json 层级树。
- **前端采样高度 \`sampleTerrainMostDetailed\` 经典坑**：
  1. \`Cesium.sampleTerrainMostDetailed(terrainProvider, positions)\` 返回的是一个 **Promise**（异步任务：它需要网络请求下载对应位置**最精细层级的地形瓦片**到内存，然后双线性插值算出真实高度并直接**修改传入的 positions 数组里每个 Cartographic 对象的 height 字段**）——很多新手忘了 \`await\` 就去读 positions[i].height，拿到的还是传入前的原始高度（默认 0）或者错误旧值！
  2. 传入的参数必须是 \`Cesium.Cartographic\` 数组（经度和纬度是**弧度弧度弧度**！用 \`Cesium.Cartographic.fromDegrees(lon, lat)\` 帮你转弧度，千万不要手敲经纬度度数进去，系统当成弧度会把纬度 39 弧度当成 39×57.3 = 2233° 绕地球转 6 圈导致采到错误地方！）。
  3. **为什么返回的 height 是 undefined**？
     - \`terrainProvider.ready\` 为 false（Cesium 新版本 provider 用工厂函数创建初始化或异步准备未完成）；
     - 该经纬度点**不在你自定义地形服务的覆盖范围（bounds）内**，下载不到对应瓦片；
     - \`layer.json\` 里该点对应的高层级 \`available\` 列表没标可用（地形切片边缘裁剪层级较高时该小格网没有生成最高层瓦片）——工具函数在请求不到最深瓦片时会尝试退化为较粗层级插值，若连瓦片元数据都拿不到或瓦片请求 404 网络失败，返回的对象 height 就是 undefined（此时要做容错 \`height = height ?? 0\` 或调用粗层级 \`sampleTerrain(provider, 11, positions)\` 保底）。
  4. 区分三个采样 API：\`scene.globe.getHeight(cartographic)\` 只从**当前已经加载渲染在屏幕上的地形瓦片**里同步查高度（不触发网络请求！如果镜头在 1 万公里高空，该位置只加载了 z=3 的粗地形瓦片，getHeight 得到的是粗分辨率插值高度很不准！），且没加载到时返回 undefined；\`scene.sampleHeight(position)\` 是异步采样场景（包含地形 + 3D Tiles 模型表面）高度并更新 position 的 height；\`sampleTerrainMostDetailed\` 保证拉最高精度地形层（不含 3D Tiles 建筑屋顶高度，只含自然地形）用于精确贴地业务计算。

### 原理剖析
Quantized Mesh 瓦片格式为什么叫「量化网格」？它把一块地形瓦片范围内每个顶点的高程值量化成 **0～32767（16 位无符号短整型）的整数偏移**（而不是直接存 64 位浮点数），记录 \`minimumHeight\` 和 \`maximumHeight\` 元数据，解压时按线性映射还原真实高度（范围 5000 米的地块量化精度约 0.15 米，完全够用），顶点 (u,v,h) 各自压成 2 字节大幅压缩了瓦片体积，再配合 ZigZag 编码和 Delta 差分进一步压小，HTTP 传输时再用 Gzip 压缩。同时每个瓦片附带**天空/地面遮挡轮廓（bounding sphere）和阴影体法线、水面掩膜（watermask，标记湖泊海洋水面高度）** 等扩展数据，Cesium 据此做精细化的视锥剔除和地形贴合计算。

### 代码示例
\`\`\`javascript
// 异步精确采样最精细地形高度（正确写法：await + 弧度转换 + undefined 容错）
async function getExactTerrainHeights(pointsLonLat) {
  const provider = viewer.terrainProvider; // 确保地形已加载完成
  // 1. 转为弧度制 Cartographic（fromDegrees 自动把度数转弧度）
  const cartographics = pointsLonLat.map(([lon, lat]) =>
    Cesium.Cartographic.fromDegrees(lon, lat)
  );

  try {
    // 2. 必须 await Promise，它会把插值后的高度写回 cartographics[i].height（单位：米）
    await Cesium.sampleTerrainMostDetailed(provider, cartographics);
  } catch (e) {
    console.warn('最高层级采样失败，尝试回退第 11 级地形瓦片采样:', e);
    try {
      await Cesium.sampleTerrain(provider, 11, cartographics);
    } catch (fallbackErr) {
      console.error('地形采样彻底失败', fallbackErr);
    }
  }

  // 3. 转换为带真实高度的 Cartesian3 三维坐标数组供模型放置或标绘使用
  return cartographics.map((carto, idx) => {
    const h = Number.isFinite(carto.height) ? carto.height : 0; // 防 undefined 导致 NaN
    return new Cesium.Cartesian3.fromRadians(carto.longitude, carto.latitude, h);
  });
}

// 调用示例：
// const positions3D = await getExactTerrainHeights([[116.39, 39.9], [116.40, 39.91]]);
\`\`\`
\`\`\`bash
# 多源 DEM 融合预处理常用 GDAL 命令示意（统一投影与分辨率、裁剪对齐、填补空洞）
# 1. 将本地高精度 DEM 与公开 30m DEM 统一到 EPSG:4326 并重采样对齐网格
gdalwarp -t_srs EPSG:4326 -tr 0.0002777778 0.0002777778 -r bilinear -tap \
  -te 110.0 30.0 112.0 32.0 local_5m_dem.tif local_aligned.tif
gdalwarp -t_srs EPSG:4326 -tr 0.0002777778 0.0002777778 -r bilinear -tap \
  -te 110.0 30.0 112.0 32.0 srtm_30m.tif srtm_aligned.tif

# 2. 高精度区域优先覆盖合成（gdal_merge.py 按顺序后者覆盖前者重叠区）
gdal_merge.py -o merged_dem.tif -n -32768 -a_nodata -32768 srtm_aligned.tif local_aligned.tif

# 3. 填补 NoData 空洞（否则切片后地形边缘产生拉伸尖刺或黑洞）
gdal_fillnodata.py -md 10 -si 2 merged_dem.tif merged_filled.tif
\`\`\`

### 常见追问
「为什么在本地加了地形后，原本贴地的高亮多边形 Entity 看不见了？」——地形起伏后地面抬高把放在海拔 0 或固定高度的平面遮住了！面要素贴地要设 \`height: undefined\`（或不设 height 保持 undefined）+ \`classificationType: Cesium.ClassificationType.TERRAIN\`（或 BOTH），线贴地设 \`clampToGround: true\`，点贴地设 \`heightReference: Cesium.HeightReference.CLAMP_TO_GROUND\`。注意：面如果设置了 \`height\` 为某个数，它就是一个固定海拔的水平面，只有在另加 \`extrudedHeight\` 或贴地配置下才能贴地形，避免高低起伏处悬空！`,
        relatedPointIds: ['gis-tiling-terrain', 'cesium-datasource-imagery-terrain', 'gis-qgis-gdal'],
        relatedDocs: [
          { text: '阅读：地理数据切片与地形数据处理', link: '/gis/tools-data#tiling' },
          { text: '阅读：DataSource、ImageryLayer 与 TerrainProvider', link: '/gis/cesium-core#layers-terrain' }
        ]
      },
      {
        id: 'cesium-plus-07',
        question: 'Cesium 里怎么给 3D Tiles 模型实现扫光、渐变流动等特效（CustomShader）？半透明物体为什么重叠发黑闪烁？',
        tags: ['CustomShader', 'GLSL', '扫光特效', '半透明渲染'],
        difficulty: '进阶',
        answer: `### 参考答案
Cesium 给三维模型加自定义视觉特效主要有三种层级：
1. **Entity / Model Material（内置材质属性）**：简单静态或简单动态颜色贴图（Color、Image、Grid、Stripe、PolylineDash、PolylineGlow 等）通过 \`MaterialProperty\` 设置，无需写 GLSL 代码，但只能做参数化通用图案，复杂特效（如随世界坐标流动光带、高度过滤）做不到。
2. **Cesium3DTileStyle（声明式条件着色）**：用表达式按要素属性改颜色（如 \`"\${feature['height']} > 50 ? color('red') : color('blue')"\`），适合按业务属性分类上色，做不了连续时间流动动画光效。
3. **CustomShader（现代 Cesium 给 3D Tiles / Model 注入自定义 GLSL 代码的主力 API，重点掌握）**：
   - 通过 \`new Cesium.CustomShader({ uniforms: {...}, fragmentShaderText: ... })\` 定义，赋给 \`tileset.customShader\`（或在 \`Cesium3DTileset.fromUrl(url, { customShader })\` 创建时传入）。
   - **片元入口函数签名固定为**：\`void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material)\`——你不需要从零写完整 OpenGL 着色管线，Cesium 会把你这段代码织入它自己的 PBR 光照着色流程中，你只需要在 fragmentMain 里修改 \`material.diffuse\`（漫反射基础色，vec3）、\`material.emissive\`（自发光颜色，vec3，**发光扫光特效一定要加到 emissive 上**，否则白天场景里受光照阴影影响扫光不明显！）、\`material.roughness\`（粗糙度 0~1）、\`material.metallic\`（金属度）、\`material.alpha\`（透明度）等字段。
   - **可用内置变量与自定义 uniform**：
     - \`fsInput.attributes.positionMC\`：模型局部坐标（model coordinates），做高度扫光时要用它或者还原世界坐标高度（注意：如果 tileset 放在 ECEF，positionMC.z 不是当地高度海拔！因为地球是圆的模型坐标系可能是局部东-北-天坐标，positionMC.z 是沿模型局部 up 轴高度，三维白模倾斜模型都是局部 Z 朝上所以 positionMC.z 可以近似为相对高度，**做精确椭球高度着色要用世界位置还原**：\`vec3 posWC = (czm_inverseView * vec4(fsInput.attributes.positionEC, 1.0)).xyz;\` 或转换局部基准）。
     - \`czm_frameNumber\`：Cesium 内置 GLSL uniform，当前帧序号（浮点数递增），用它除以帧率（如 \`fract(czm_frameNumber / 180.0)\` 做 3 秒一次周期扫光）**不需要 JS 每帧去更新 uniform 数值**！不过要注意：当 \`requestRenderMode = true\` 开启按需渲染时，\`czm_frameNumber\` 静止不增长，动画也不会动，需要额外定时调用 requestRender 或传 JS 计算的真实秒数 uniform \`u_time\`（下面示例用 JS 定时更新 u_time 更可控兼容）。
   - 与 \`Cesium3DTileStyle\` 冲突注意：官方文档提示 CustomShader 与 Cesium3DTileStyle 同时应用在同一个 tileset 上可能导致未定义行为，尽量只用一种着色控制方式。
- 后处理特效 \`PostProcessStage\`：如 \`Bloom\`（泛光：给发光高亮物体加光晕扩散，夜景灯光和流光氛围神器，注意 \`viewer.scene.postProcessStages.bloom.enabled = true\`），配合自发光材质效果好。
- **半透明物体重叠发黑、排序闪烁（面试原理题）**：
  - 为什么发黑？标准 Alpha 混合公式是 \`最终颜色 = 源颜色 × srcAlpha + 背景颜色 × (1 - srcAlpha)\`（开启 \`gl.BLEND\`）。当两个半透明面叠加时，如果绘制顺序**从前往后**画（先画前面的半透明面 A，它的 depth buffer 写入了深度值；再画后面的半透明面 B 时，B 的深度在 A 后面被深度测试深度值挡住丢弃了——你根本没画背景，而是只画了 A 的混合色，少了后面该有的另一层半透明颜色叠加，画面就错误地变暗、发黑或只显示一层！）。或者混合模式开启但纹理贴图本身没有 alpha 通道（不透明贴图 alpha=1 乘以颜色后遮挡后面，或者预乘 alpha 与非预乘 alpha 混用导致边缘黑边）。
  - 正确渲染半透明物体的经典铁律是「**关闭深度写入 depthMask(false) + 开启深度测试 depthFunc(LESS) + 从后往前（按距相机距离降序）排序绘制**」。关闭深度写入是为了让后面的半透明物体依然能通过深度测试被画出来叠加颜色；开启深度测试是为了让不透明物体（如地面、楼体）依然能挡住后面的半透明物体。
  - 在 Cesium 中对应机制：Entity 材质 alpha < 1 时 Cesium 自动将其加入半透明渲染队列（Translucency Command），按 Command 包围球中心到相机距离粗略从后往前排序执行；当**大面积重叠复杂交叉多边形/多个半透明楼层叠在一起**时包围球排序无法精确到三角形级先后导致偶尔闪烁错序，可开启 Cesium 的**顺序无关透明渲染（OIT, Order-Independent Translucency）**：\`viewer.scene.orderIndependentTranslucency = true\`（基于 WebGL2 的 Per-Pixel Linked List 逐像素链表技术，完全不依赖绘制先后顺序正确混合多层半透明颜色！WebGL1 或硬件不支持时自动退回传统排序混合）。

### 原理剖析
CustomShader 之所以适合改 diffuse 而不是硬改 gl_FragColor：Cesium 的现代渲染器（Model-based pipeline）在片元着色器内部维护一个 \`czm_modelMaterial\` 结构体，里面包含 PBR 材质的所有分量（diffuse、specular、roughness、metallic、normal、emissive、occlusion、alpha），你的 fragmentMain 执行完后 Cesium 还会根据你的材质属性继续跑光照方程（太阳方向光、环境光、阴影贴图、色调映射 ACES）再输出到帧缓冲。如果你加的是呼吸发光特效，改 \`material.diffuse\` 会被夜晚阴影压暗看不见；在 \`material.emissive\` 上叠加发光颜色则**不受阴影与光照影响，夜晚也亮**（emissive 自发光叠加 bloom 泛光后就是完美的科技蓝光扫描效果）。另外 CustomShader 的 GLSL 代码写在 JS 字符串里，本文件模板字符串里不可出现未转义反引号或 \${} 插值语法，写外部 .mjs 数据时用普通字符串拼接最安全。

### 代码示例
\`\`\`javascript
// 可运行示例：给 3D Tiles 倾斜摄影/城市白模加「自下而上循环蓝色扫光」CustomShader 特效
const scanShader = new Cesium.CustomShader({
  uniforms: {
    u_time: {
      type: Cesium.UniformType.FLOAT,
      value: 0.0
    },
    u_scanHeight: {
      type: Cesium.UniformType.FLOAT,
      value: 300.0 // 扫光完整行程高度（米），按模型高度范围调
    },
    u_scanColor: {
      type: Cesium.UniformType.VEC3,
      value: new Cesium.Cartesian3(0.0, 0.9, 1.0) // 青色发光
    }
  },
  // 用字符串数组拼接 GLSL，避免任何 JS 模板字符串转义问题
  fragmentShaderText: [
    'void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {',
    '    // positionMC 是模型局部坐标，白模局部 Z 轴通常为高度',
    '    float h = fsInput.attributes.positionMC.z;',
    '    float period = fract(u_time / 4.0) * (u_scanHeight + 50.0);',
    '    float dist = period - h;',
    '    // 扫光带宽度 20 米，距离光带越近发光强度越高',
    '    float glow = clamp(1.0 - abs(dist) / 20.0, 0.0, 1.0);',
    '    // 叠加到自发光 emissive，不被阴影遮挡，夜间也发光',
    '    material.emissive = material.emissive + u_scanColor * glow * 1.5;',
    '    material.diffuse = mix(material.diffuse, u_scanColor, glow * 0.4);',
    '}'
  ].join('\\n')
});

const tileset = await Cesium.Cesium3DTileset.fromUrl('https://example.com/tileset.json', {
  customShader: scanShader
});
viewer.scene.primitives.add(tileset);

// 用 requestAnimationFrame 更新 u_time（使用性能时钟秒数，暂停时钟也能跑视觉动画）
const startPerf = performance.now();
function updateUniforms() {
  if (!scanShader.isDestroyed && !tileset.isDestroyed()) {
    scanShader.setUniform('u_time', (performance.now() - startPerf) / 1000);
  }
  if (!tileset.isDestroyed()) {
    requestAnimationFrame(updateUniforms);
  }
}
requestAnimationFrame(updateUniforms);

// 开启泛光 Bloom 让光带更柔和好看
viewer.scene.postProcessStages.bloom.enabled = true;

// 开启顺序无关透明（若场景中有大量重叠半透明面导致发黑闪烁）
viewer.scene.orderIndependentTranslucency = true;
\`\`\`

### 常见追问
「CustomShader 的 uniform 更新后没画面变化是什么原因？」——① \`tileset.customShader\` 在旧版赋值后需要触发瓦片重新编译材质（所以最好创建 tileset 时就通过 options 传 customShader，改 uniform 值用 \`shader.setUniform\` 而不替换整个 customShader 对象引用）；② 模型本身 PBR 纹理很暗导致 diffuse 盖住效果，检查是否写在 emissive；③ requestRenderMode 开启且场景无相机变化时不触发重绘。`,
        relatedPointIds: ['cesium-material-effect', 'cesium-3dtiles-gltf', '3dtiles-spec-lod-sse'],
        relatedDocs: [
          { text: '阅读：材质与视觉特效', link: '/gis/cesium-core#material-effect' },
          { text: '阅读：3D Tiles、glTF / GLB 与 B3DM', link: '/gis/cesium-core#3dtiles-gltf' }
        ]
      },
      {
        id: 'cesium-plus-08',
        question: 'WebGL 渲染管线流程是什么？为什么 Draw Call 多了 CPU 卡而不是 GPU 卡？JPG 很小为什么占显存却很大？',
        tags: ['WebGL', '渲染管线', 'DrawCall', '纹理显存'],
        difficulty: '进阶',
        answer: `### 参考答案
- WebGL 渲染管线五步（从 JS 调用 drawArrays 到屏幕出像素的旅程）：
  1. **顶点着色器（Vertex Shader，GPU 并行逐顶点执行）**：输入每个顶点的位置、法线、纹理坐标属性（来自 VBO/VAO 缓冲区），通过 MVP 矩阵（Model × View × Projection）把局部坐标变换到**裁剪空间（Clip Space）** \`gl_Position\`；也可以在这里通过 varying 变量把法线、UV 传给片元阶段（在三角形内部做透视校正插值）。
  2. **图元装配与裁剪（Primitive Assembly & Clipping）**：按 draw mode（如 TRIANGLES，每 3 个顶点组成一个三角形）组装图元，剔除完全在视锥体外的图元，裁剪掉横跨视锥体边界的部分，转换到标准化设备坐标（NDC，x/y/z ∈ [-1,1]）并做**透视除法**（x/w, y/w, z/w）与视口变换（映射到 canvas 像素尺寸）。
  3. **光栅化（Rasterization，硬件固定功能单元）**：算出每个三角形覆盖了屏幕上的哪几个像素格子，为每个像素生成一个「片元（Fragment）」，并在三个顶点属性间按重心坐标插值得到当前像素对应的 UV、法线、颜色值。
  4. **片元着色器（Fragment Shader / Pixel Shader，GPU 并行逐像素执行）**：根据插值后的 UV 采样纹理贴图、计算光照模型（漫反射点积 dot(N,L)、高光、PBR BRDF）得到当前像素最终颜色 \`out_FragColor\`（一个三角形大就被放大到几万个片元并行计算，所以**片元着色器复杂度对 GPU 负担极大，阴影、多次采样全屏后处理很贵**）。
  5. **逐片元测试与合并（Per-Sample Operations）**：按固定顺序执行 Alpha/裁剪测试（discard）、**深度测试（Depth Test，比较像素深度与 Z-Buffer 已有值，远的小深度通过则更新颜色缓冲和深度缓冲）**、模板测试（Stencil Test）、**混合（Blending，把当前片元颜色与帧缓冲已有颜色按 alpha 混合）**，最终写入颜色帧缓冲（Color Buffer）由浏览器合成器显示到屏幕。
  - VBO / EBO / VAO 概念补充：VBO（Vertex Buffer Object）存顶点位置/法线数据在显存里；EBO/IBO（Element/Index Buffer Object）存三角形顶点索引（复用顶点，3 个面共享顶点不需要重复存 3 份顶点数据，减少显存与带宽）；VAO（Vertex Array Object）记录「VBO 里的数据每个属性怎么解读（偏移 stride、类型 float、几个分量）」的绑定状态快照，画的时候只需绑一次 VAO 不用再重复设置一堆 \`gl.vertexAttribPointer\`。

- **为什么 Draw Call（绘制调用次数）太高会导致 CPU 卡顿，而 GPU 显卡风扇还没转？**
  - 一次 Draw Call（\`drawElements\` / \`drawArrays\`）是 CPU（JavaScript/渲染引擎）向 GPU 驱动发起的一次绘制命令。在发起前，引擎要为这个绘制批次切换大量 **WebGL 状态**：切换 Shader Program（\`useProgram\`）、绑定纹理到不同纹理单元（\`activeTexture/bindTexture\`）、切换 blend/depthTest 开关、绑定 VAO/VBO 属性指针、设置十几次 uniform 矩阵（\`uniformMatrix4fv\`）等。
  - WebGL 跑在浏览器渲染进程里，每次 JS 调 WebGL 接口还要经过 JS → V8 绑定 → 渲染进程 CommandBuffer 序列化 → IPC 跨进程通信发送给 GPU 进程 → 驱动解析指令的层层开销！假设一次 Draw Call 前面准备状态加通信耗时 **0.03ms（30 微秒）**，1 万个 Draw Call 光 CPU 提交就耗时 **300ms**（60fps 的帧预算只有 **16.67ms**！）——结果是 CPU 花 300ms 才发完这一帧的绘制命令，GPU 每次干 0.01ms 的活就要停下来干等 CPU 发下一道命令（GPU 利用率才 10%，显卡凉飕飕，FPS 只有 3 帧）。这就是三维场景最典型的 **CPU Bound（CPU 瓶颈）** 而非 GPU Bound。
  - 减少 Draw Call 的手段：几何合批（把相同材质的几何合并成一个 Buffer 一起画）、纹理图集（Texture Atlas 把几十张小图标拼成一张大图减少 bindTexture 切换）、GPU Instancing（实例化渲染：同一个网格画 1000 遍，只传 1000 个位置矩阵缓冲用 \`drawElementsInstanced\` 一次画完）、合并外观相同材质、减少透明物体多层穿插批次打断。

- **为什么 JPG/PNG 图片只有 500KB，加载进显存后占几十上百 MB 显存？**
  - **JPG/PNG 是「磁盘压缩格式」，不是「显存压缩格式」**！显卡 GPU 纹理采样单元（Texture Sampler）在渲染时不能实时解压 JPG/PNG 去采样某个像素（那太慢了），它必须先把 JPG/PNG 完整解码成**未压缩的原始 RGBA 像素矩阵**放进显存：每个像素 R、G、B、A 四个通道各占 1 字节 = **4 字节**！
  - 计算题（面试常见）：一张 **4096 × 4096** 的 JPG 贴图文件大小可能只有 800KB，但解码成 RGBA8888 放进显存占用 = 4096 × 4096 × 4 字节 = **67.1 MB**！如果开启了 Mipmap（多级渐远纹理，减少远处摩尔纹闪烁的必备纹理层级，每往下一级尺寸减半面积变 1/4），Mipmap 链条额外增加 1/3 容量（1 + 1/4 + 1/16 + ... = 4/3），总显存变成 **67.1 × 4/3 ≈ 89.5 MB**！如果有 20 张这种 4K 贴图，**光显存就吃掉 1.8 GB**——集成显卡共享内存或 4G 显存的轻薄本直接爆显存导致 WebGL 上下文丢失（CONTEXT_LOST_WEBGL，画面黑屏弹「哎呀三维场景崩溃」）！
  - 怎么解决？用 **GPU 专用压缩纹理格式**（KTX2 / Basis Universal 容器打包为 ETC1S 或 UASTC，运行时转码成目标设备硬件支持的 ASTC / ETC2 / BC7 格式）：这些格式的压缩算法设计得 GPU 纹理采样器**可以不解压整块图片直接随机读取压缩块采样**，数据在显存里依然是压缩状态——显存占用直接降到未压缩 RGBA 的 **1/4 ～ 1/8**（一张 4K KTX2 贴图显存只需 8～16MB 而非 90MB），同时因为体积比 JPG 略大一点点但保留在显存里，加载后显存带宽压力也小很多！这就是 Draco（压几何网格顶点）+ KTX2（压纹理贴图）是 glTF 模型轻量化黄金搭档的原因。

### 原理剖析
深度缓冲精度与「近大远小比例」：深度缓冲通常 24 位（Z-Buffer 24bit），透视投影下深度值存储是非线性的（近处精度极高、极远处精度极低），距离相机 1 公里与 1.01 公里的两个三角形在 100 公里外的地方深度差已经小到浮点舍入精度以下，所以如果你把相机 \`near\` 设成 1 米而 \`far\` 设成 1000 万米，远处的楼叠加描边就会疯狂闪烁（深度缓冲精度不够区分）——适当增大 near（如视野在千米级设 near=50）能成百倍提升远景深度精度。

### 代码示例
\`\`\`javascript
// 1. 在 Cesium / WebGL 项目中计算 4K RGBA 纹理显存占用
function estimateTextureMemoryMB(width, height, hasMipmap = true, bytesPerPixel = 4) {
  const baseBytes = width * height * bytesPerPixel;
  const totalBytes = hasMipmap ? baseBytes * 4 / 3 : baseBytes;
  return (totalBytes / (1024 * 1024)).toFixed(2);
}
console.log('4K PNG/JPG RGBA + Mipmap 显存:', estimateTextureMemoryMB(4096, 4096), 'MB'); // 89.48 MB
// KTX2 (ASTC 6x6 或 BC7 等常见约 1～2 字节/像素压缩后) 估算约 8~16MB（未计 mipmap 精确公式差异）

// 2. 监听 WebGL 上下文丢失与恢复（生产项目必备兜底，防爆显存直接黑屏白屏）
viewer.scene.canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault(); // 阻止默认行为，允许后续恢复上下文
  console.error('WebGL 上下文丢失！检查显存占用或显卡驱动');
  // 提示用户或触发场景轻量化降级（降低缓存 cacheBytes、隐藏阴影）
}, false);

// 3. 给 3D Tiles / glTF 加载开启 KTX2 纹理压缩自动解码（Cesium 内置支持 KTX2，原生自动转码）
// 在模型制作阶段用 glTF-Transform 或 KTX-Software 压缩纹理为 KTX2 后，Cesium 直接识别加载
console.log('KTX2 支持检测:', Cesium.supportsBasis ? 'Cesium 内置 Basis 转码支持' : '检查当前 Cesium 版本');
\`\`\`

### 常见追问
「Cesium 里开启阴影（shadowMap）和抗锯齿（fxaa / msaa）为什么帧率会掉？」——阴影渲染需要额外从光源视角把整个场景（或剔除后的视锥）多画一遍生成深度阴影贴图（shadow map pass），Draw Call 直接翻倍以上；MSAA 多重采样在每个像素上做多次颜色/深度采样增加显存带宽，FXAA 是屏幕空间后处理增加一次全屏 pass，移动端 GPU 算力有限时阴影和后处理要慎用。`,
        relatedPointIds: ['3d-lightweight', 'cesium-perf-preload-offline', 'cesium-arch-scene'],
        relatedDocs: [
          { text: '阅读：三维模型轻量化', link: '/gis/cesium-advanced#lightweight' },
          { text: '阅读：大规模场景优化、预加载与离线部署', link: '/gis/cesium-advanced#perf-offline' }
        ]
      },
      {
        id: 'cesium-plus-09',
        question: 'Cesium 相机与拾取交互有哪些高频坑（flyTo 连续触发乱跳、camera.changed 不触发、pickPosition 返回 undefined、事件监听泄漏）？',
        tags: ['Camera', 'flyTo', 'camera.changed', 'pickPosition', '内存泄漏'],
        difficulty: '高频',
        answer: `### 参考答案
1. **连续点击 flyTo 视角乱跳 / 飞行过程被打断卡住**：
   - 用户连续点不同 POI 触发多次 \`camera.flyTo\`，前一次未结束的飞行 tween 动画与后一次飞行抢相机状态导致抖动乱跳。
   - 解决：每次发起新 flyTo 前先调用 \`viewer.camera.cancelFlight()\` 取消上一次进行中的飞行动画，再执行新的 \`flyTo\`（或在其 options.complete 与 cancel 回调里维护飞行状态）；也可以设置 flyTo 的 \`easingFunction\`（如默认 easeInOutQuad 平滑加速减速）。如果用 \`flyTo\` 跳到贴地很低的视角发现视角斜了，检查 \`orientation: { heading, pitch: Cesium.Math.toRadians(-45), roll: 0 }\` 是否显式指定了弧度（**orientation 里的角度单位是弧度，传 -45 度当弧度会翻转好几圈视角**——新手第一坑！）。
2. **监听 camera.changed 执行范围查询（如视野框内查 POI）不触发或触发太频繁**：
   - \`camera.changed\` 事件**不是视角一动就触发的**！它受 \`camera.percentageChanged\` 阈值控制（**默认值是 0.5**，意味着相机位置或方向改变幅度超过当前视域的 **50%** 才会触发一次 changed 事件——你小范围挪动平移 100 米它根本不触发，用户都以为代码坏了！）。
   - 解决：做视口范围查询需要实时跟手时，把 \`camera.percentageChanged\` 改小（如 \`0.01\`～\`0.05\`），并配合 \`camera.moveEnd\`（相机停止移动结束时只触发一次，做后端 bbox 查询最优雅：拖动过程不发请求，松手停稳再发一次查询，省去防抖逻辑！）或者在拖动中节流用 \`scene.postRender\` 监听（注意 postRender 每帧都执行必须自行 throttle 100～200ms，查询 bbox 用 \`viewer.camera.computeViewRectangle()\` 计算当前视口矩形）。
3. **\`scene.pickPosition(windowPosition)\` 返回 undefined（undefined 时强行取 .x 直接 TypeError）**：
   - 原因：① 鼠标点在天空、太空背景或者完全没有几何体的空白处（没东西可拾取当然返回 undefined）；② 拾取基于深度缓冲（depth buffer），某些 GPU/WebGL 上下文未开启深度拾取或开启了半透明渲染排序方式时读不到深度值；③ 开了 \`requestRenderMode\` 画面没重绘或拾取瞬间深度缓冲未更新。
   - 标准写法必须判空并做**降级兜底**：先试 \`scene.pickPosition\`（优点：能拾取到 **3D Tiles 倾斜模型屋顶、楼房立面的精确三维位置**，做三维建筑表面量测必须用它）；如果返回 undefined，则降级用射线与地球椭球/地形求交 \`viewer.camera.getPickRay(windowPosition)\` 配合 \`viewer.scene.globe.pick(ray, viewer.scene)\`（只在有地形地球的地方有效，返回地表位置），两者都拿不到才放弃。
4. **右键菜单/弹窗与移动闪烁、组件销毁后事件仍触发（内存泄漏）**：
   - 每次 new 一个 \`new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)\` 注册 \`setInputAction\` 监听左键、右键、鼠标移动（MOUSE_MOVE 每移动 1 像素就触发几十次回调，**在 MOUSE_MOVE 回调里做 \`scene.pickPosition\` 或 \`scene.pick\` 全场景射线拾取会导致鼠标一动就掉帧卡成幻灯片**——MOUSE_MOVE 里必须加节流 throttle 50ms 或用简单的 \`scene.pick\` 限制只查 primitive 不拾取深度！）。
   - 切换 Vue 路由离开页面时，如果忘了调用 \`handler.destroy()\`（移除原生 DOM 事件监听并销毁内部资源）和 \`viewer.destroy()\`（释放 WebGL 资源、纹理缓冲、Cesium 内部定时器与 requestAnimationFrame 渲染循环），每次进入离开地图页都会多挂一套渲染循环和监听器——内存一路猛涨，切几次页面浏览器直接卡死或 WebGL 上下文超过浏览器上限（Chrome 同一域活跃 WebGL Context 上限约 **16 个**，超过后直接强杀最老的 Canvas 上下文导致旧页面黑屏！）。

### 原理剖析
为什么 Chrome 限制最多 16 个活跃 WebGL Context？因为每个 WebGL Context 在显卡驱动层面都对应一套独立的显存上下文状态机（命令缓冲、管线状态、纹理集），浏览器为防恶意网页无限创建 Canvas 耗尽显卡驱动资源设了硬上限（活跃上下文超限后浏览器会把最久未使用的 WebGL Context 强制标记 lost 释放显存）。在 SPA 单页应用（Vue/React）里如果没有在路由组件 \`onUnmounted\` 里执行 \`viewer.destroy()\`，Cesium 创建的底层 \`CesiumWidget\` 虽然 JS 对象失去了引用，但只要 Cesium 内部的渲染循环 \`requestAnimationFrame\` 闭包还在引用它自己（默认循环渲染会自我续期调用下一帧），**这个 viewer 就永远不会被 GC 回收，它的 WebGL Context 也就永远不会释放**！所以「离开页面必须 viewer.destroy()」是铁律，不是建议。

### 代码示例
\`\`\`javascript
// Vue 3 组件内安全使用 Cesium 相机与拾取的完整生命周期模板（可直接用于项目）
let viewer = null;
let handler = null;
let throttleTimer = null;

onMounted(async () => {
  viewer = new Cesium.Viewer('cesiumContainer', {
    baseLayerPicker: false,
    animation: true,
    timeline: true
  });

  // 1. 精确调整 changed 触发灵敏度，或用 moveEnd 做范围查询（推荐 moveEnd）
  viewer.camera.percentageChanged = 0.05;
  viewer.camera.moveEnd.addEventListener(onCameraMoveEnd);

  // 2. 复用单个 ScreenSpaceEventHandler 绑定所有交互事件
  handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

  // 左键拾取位置：带降级兜底防空值
  handler.setInputAction((click) => {
    if (!viewer || viewer.isDestroyed()) return;
    let cartesian = viewer.scene.pickPosition(click.position);
    if (!Cesium.defined(cartesian)) {
      const ray = viewer.camera.getPickRay(click.position);
      cartesian = viewer.scene.globe.pick(ray, viewer.scene);
    }
    if (Cesium.defined(cartesian)) {
      const carto = Cesium.Cartographic.fromCartesian(cartesian);
      const lon = Cesium.Math.toDegrees(carto.longitude);
      const lat = Cesium.Math.toDegrees(carto.latitude);
      console.log('拾取经纬度与高度:', lon.toFixed(6), lat.toFixed(6), carto.height.toFixed(2));
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK);

  // 3. 飞行定位前取消上一次飞行，角度必须 toRadians
  window.flyToPoint = (lon, lat) => {
    viewer.camera.cancelFlight();
    viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(lon, lat, 3000),
      orientation: {
        heading: Cesium.Math.toRadians(0),
        pitch: Cesium.Math.toRadians(-45), // 负值往下看！必须弧度
        roll: 0
      },
      duration: 2.0
    });
  };
});

function onCameraMoveEnd() {
  if (!viewer || viewer.isDestroyed()) return;
  const rect = viewer.camera.computeViewRectangle();
  if (rect) {
    // 视野范围查询（注意跨越 180° 经线时 rect.east 小于 rect.west 的跨界处理）
    console.log('视野西经:', Cesium.Math.toDegrees(rect.west));
  }
}

// 组件卸载必须完整销毁，释放 WebGL 上下文与原生监听！
onUnmounted(() => {
  if (throttleTimer) clearTimeout(throttleTimer);
  if (handler && !handler.isDestroyed()) {
    handler.destroy();
    handler = null;
  }
  if (viewer && !viewer.isDestroyed()) {
    viewer.destroy();
    viewer = null;
  }
});
\`\`\`

### 常见追问
「在 Cesium 容器上盖了一层 Vue 的绝对定位 div（比如地图左上角搜索框），点击搜索框时下方的 Cesium 左键拾取也触发了，怎么阻止？」——如果点击事件冒泡到了 canvas 绑定的监听，在 Vue 覆盖层 DOM 上加 \`@click.stop\`（阻止 DOM 冒泡）并在覆盖层容器上加 \`@pointerdown.stop\`（Cesium ScreenSpaceEventHandler 监听的是 canvas 上的 pointerdown/mousedown 事件）即可阻止 Cesium 响应 UI 面板上的鼠标按下。`,
        relatedPointIds: ['cesium-coords-camera-pick', 'cesium-arch-scene'],
        relatedDocs: [
          { text: '阅读：坐标变换、相机控制与拾取交互', link: '/gis/cesium-core#coord-camera-pick' },
          { text: '阅读：Cesium 整体架构与核心对象', link: '/gis/cesium-core#architecture' }
        ]
      },
      {
        id: 'cesium-plus-10',
        question: '在 Vue 3 + Vite 项目中集成 Cesium 为什么总报 Workers 或 Assets 404？requestRenderMode 按需渲染有什么坑？',
        tags: ['CESIUM_BASE_URL', 'Vite', '404报错', 'requestRenderMode'],
        difficulty: '高频',
        answer: `### 参考答案
- 为什么 Cesium 会出现一大堆 \`Workers/createGeometry.js 404\` 或 \`Assets/IAU2006_XYS/IAU2006_XYS_0.json 404\` 报错？
  - **根因**：现代 Cesium 依赖的**不是只有 JS Bundle 文件**！它内部还需要在运行时按「URL 静态文件路径」动态加载三类外部资源：
    1. **Web Workers 脚本**（如解析顶点、几何体创建的 \`Workers/*.js\`，Worker 是由浏览器单独开一个线程通过 HTTP 请求 URL 去下载执行的 JS 文件，**webpack/Vite 的普通 import 打包器不会自动把 Worker 里的依赖打包进 bundle**，因为 Worker 运行时不经过主 bundle 加载器）；
    2. **Assets 静态数据 JSON**（如地球自转章动 IAU2006_XYS 天文参数表、内置沙盒模型 skyBox 星空盒图片、内置自然地图瓦片 Natural Earth 底图纹理）；
    3. **ThirdParty 第三方库**（如 draco_decoder.wasm / 解码 JS，按需加载 Draco 压缩模型时才下载 wasm）和 **Widgets 的 widgets.css 样式表**。
  - Vite 打包后把 JS 全部合并成 \`assets/index-[hash].js\`，如果不配置基础路径或没把这些非 import 的静态目录拷贝出来，Cesium 默认去站点根目录 \`/Workers/...\` 或错误的相对路径下请求 → **404 Not Found**！
- 两种标准解决方案（任选一种，团队内统一）：
  1. **使用社区成熟插件 \`vite-plugin-cesium\`**（开发效率最高）：在 \`vite.config.ts\` 引入 \`vitePluginCesium\` 并传入 \`cesiumBuildRootPath: 'node_modules/cesium/Build/Cesium'\`，插件会自动在开发服务器（dev）拦截映射静态资源、在生产构建（build）时把 \`Cesium\` 目录下的 \`Assets\`、\`ThirdParty\`、\`Workers\`、\`Widgets\` 拷贝到构建输出目录（默认 \`dist/cesium\`），并自动注入 \`window.CESIUM_BASE_URL = '/cesium/'\` 全局变量。注意**部署到子路径（如 GitHub Pages \`/repo/\`）或网关子目录时，确认该插件生成的 CESIUM_BASE_URL 包含 base 前缀**，否则会去域名根目录找 404。
  2. **手动控制拷贝与配置（无第三方插件依赖，最可控）**：
     - 在 \`package.json\` 的 \`build\` 命令后追加（或用 Vite 的 \`publicDir\` / 自定义小插件 / \`vite-plugin-static-copy\`）把 \`node_modules/cesium/Build/Cesium\` 下的 \`Assets\`、\`ThirdParty\`、\`Workers\`、\`Widgets\` 四个文件夹原样复制到 \`public/cesium/\`（或构建输出 \`dist/cesium/\`）。
     - 在**所有 Cesium 代码 import 之前**（例如在 \`main.ts\` 最顶部第一行）设置全局变量：\`(window as any).CESIUM_BASE_URL = '/cesium/';\`（如果配了子路径则用 \`import.meta.env.BASE_URL + 'cesium/'\`，确保**以斜杠 / 结尾**！）——注意 Cesium 在模块加载初始化时就读取这个全局变量，如果你先 \`import * as Cesium from 'cesium'\` 写在文件第一行、第二行再设 \`window.CESIUM_BASE_URL\`，因为 ES Module 的静态 import 会被**提升（Hoisted）先执行模块初始化**，Cesium 读到的是未定义时的默认值！解决：用动态 \`await import('cesium')\` 在设置完 \`CESIUM_BASE_URL\` 之后再加载，或者用单独的 \`cesium-config.js\` 模块并在 main.ts 里**第一个** import 它（ESM 按 import 声明顺序执行模块副作用）！
     - 引入样式：\`import 'cesium/Build/Cesium/Widgets/widgets.css'\`（不引入的话 Viewer 工具栏图标、时间轴、Cesium ion 署名位置全乱掉）。
- **\`requestRenderMode: true\`（按需渲染）性能优化原理与经典坑**：
  - 原理：默认 Cesium 每帧（60fps）都在跑渲染循环，哪怕用户根本不动鼠标、地球也完全静止——显卡和风扇一直在狂转费电发热。开启 \`viewer.scene.requestRenderMode = true\` 后，Cesium **只有在场景发生变化时**（相机移动、实体增删、属性改变、瓦片加载进度变化）才渲染一帧，画面完全静止时 CPU/GPU 占用掉到 0%；再配合设置 \`viewer.scene.maximumRenderTimeChange = Infinity\`（默认值是 0，如果设 0 表示时钟时间有任何变化也会重绘从而失效！设为 Infinity 表示忽略 Clock 时间流逝自动重绘，除非实体自身属性监听变化）——典型省电利器，大屏 2D/3D 混合页面极度友好。
  - **经典坑（画面改了数据却不刷新，鼠标一碰就显示了）**：开启按需渲染后，某些**自定义修改操作不会自动被 Cesium 检测到脏标记**（例如：直接通过 JS 引用修改了某块外部变量里的数组内容、修改了 \`CustomShader\` 里的 uniform 动画值但想持续播放、直接用 DOM/Canvas 替换了 Billboard 的图像引用了同一个 URL、手动修改了 \`primitive.modelMatrix\` 而未经 Entity 属性封装），画面停在上一帧不动——必须**显式调用一句 \`viewer.scene.requestRender()\` 主动申请渲染一帧**！

### 原理剖析
为什么 ES Module 的 import 提升会导致 CESIUM_BASE_URL 失效（这道工程题非常能体现真实踩坑经验）？假设写：
\`import * as Cesium from 'cesium';\`
\`(window as any).CESIUM_BASE_URL = '/static/cesium/';\`
ESM 规范会在模块执行前先实例化并执行所有静态依赖模块的顶层代码（执行顺序按深度优先后序遍历），也就是 Cesium 的顶层 IIFE 初始化代码**先于**你第二行赋值语句运行了！Cesium 内部 \`buildModuleUrl\` 在首次加载模块时就把基础 URL 算好缓存了。正确三种做法：① 用 HTML \`<script>window.CESIUM_BASE_URL='/cesium/'</script>\` 写在 index.html 的 head 里（在所有模块 script 标签之前执行，最稳 100% 不会顺序错！）；② 单独建 \`setupCesiumBase.js\` 写赋值，并在 main.ts 第一行先 \`import './setupCesiumBase'\` 再后续 import（因为静态模块按声明顺序执行）；③ 动态 \`const Cesium = await import('cesium')\`。

### 代码示例
\`\`\`html
<!-- index.html 中在 head 内最先设置，绝对不会因 ESM import 提升导致读取不到！ -->
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <title>三维平台</title>
    <script>
      // 如果部署在根路径直接 '/cesium/'；若部署在子路径改为 '/my-app/cesium/'，结尾必须有斜杠
      window.CESIUM_BASE_URL = '/cesium/';
    </script>
  </head>
  <body>
    <div id="app"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
\`\`\`
\`\`\`ts
// vite.config.ts 使用 vite-plugin-cesium 最简配置示例
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import cesium from 'vite-plugin-cesium';

export default defineConfig({
  plugins: [
    vue(),
    cesium({
      cesiumBuildPath: 'node_modules/cesium/Build/Cesium',
      cesiumBaseUrl: '/cesium/' // 若应用配了 base: '/gis-app/'，这里也要对应设为 '/gis-app/cesium/'
    })
  ]
});

// main.ts 中不要忘记引入样式
// import 'cesium/Build/Cesium/Widgets/widgets.css';
\`\`\`
\`\`\`javascript
// requestRenderMode 按需渲染配置与手动触发刷新正例
viewer.scene.requestRenderMode = true;
viewer.scene.maximumRenderTimeChange = Infinity;

// 修改了外部数据源或自定义 Shader uniform 后，显式触发一帧渲染！
function onCustomDataUpdated() {
  updateExternalLayerData();
  viewer.scene.requestRender(); // 关键：没有这句按需模式下界面可能不更新
}
\`\`\`

### 常见追问
「Cesium 打包出来 vendor.js 有十几 MB 首屏加载太慢怎么优化？」——把 Cesium 按路由懒加载拆包（三维页面单独 \`() => import('../views/CesiumPage.vue')\`，让用户只在进三维页时才下载三维 chunk），同时开启 Gzip/Brotli 压缩（Brotli 下 Cesium 核心压缩后约 3MB 左右），对 \`Widgets\` 和字体静态资源走强缓存（文件名或目录版本号），内网环境用 Nginx 开启 sendfile 和 gzip_static 预压缩文件。`,
        relatedPointIds: ['cesium-arch-scene', 'cesium-perf-preload-offline', 'cesium-datasource-imagery-terrain'],
        relatedDocs: [
          { text: '阅读：Cesium 整体架构与核心对象', link: '/gis/cesium-core#architecture' },
          { text: '阅读：大规模场景优化、预加载与离线部署', link: '/gis/cesium-advanced#perf-offline' }
        ]
      }
    ]
  }
]
