---
title: 空间数据库与 WebGIS 空间分析进阶
updated: '2026-12-30'
description: PostGIS 拓扑与 ST_Subdivide 大几何优化、BRIN 与 GiST 索引选型、栅格分析、pgRouting 路径规划与等时圈、DBSCAN 空间聚类、MVT Protobuf 编码与 Tippecanoe 参数、MapLibre 渲染管线与 WebGIS 框架选型、DEM 坡度通视与水文分析。
---

# 空间数据库与 WebGIS 空间分析进阶

前置阅读：[PostGIS 空间查询与空间索引](/gis/tools-data#postgis)、[空间参考系、空间索引与空间分析](/gis/fundamentals#spatial-analysis)、[地理数据切片](/gis/tools-data#tiling)。本篇聚焦城市级真实生产中的进阶问题：超大几何空间连接拖垮数据库怎么办、栅格与路径分析如何下推到 SQL、矢量切片参数如何调优、海量点如何在前端秒级筛选渲染。

## PostGIS 拓扑约束与超大几何优化 {#postgis-topology}

### ST_Subdivide：破解超大面空间连接灾难

全国行政区划、流域边界或百万栋建筑轮廓合并后的单个 MultiPolygon 可能含 **50 万～500 万个顶点**。这种大几何一旦直接 `ST_Intersects(big_poly.geom, small_geom)` 会出现两个致命问题：

1. **GiST 索引失效**：GiST 存的是最小外包矩形（MBR），超大外包框几乎覆盖整个区域，索引扫描返回海量候选行，退化为全表扫描。
2. **精判成本爆炸**：每个小面都要与 500 万顶点的多边形做精确相交计算（GEOS 叠加算法），单次连接耗时几十秒甚至超时。

`ST_Subdivide(geom, max_vertices)` 将大几何递归切分成每个不超过指定顶点数（常用 **64～256**）的小块，返回记录集（Set of Geometry），并**完整保持原几何覆盖范围不重叠、无遗漏**。

```sql
-- 标准三步法：先物化切分表 -> 给小块建 GiST -> 用小块表做 JOIN，最后按原 ID 聚合去重
CREATE TABLE admin_div_subdiv AS
SELECT id AS admin_id, name, (ST_Subdivide(geom, 128)).geom AS geom
FROM admin_divisions;
CREATE INDEX idx_admin_subdiv_gist ON admin_div_subdiv USING GIST (geom);

-- 统计落在各行政区内的建筑数量：小块先过滤掉 95% 无关区域，精判只对小块进行
-- 注意：同一建筑可能跨多个小块命中同一行政区，必须用 COUNT(DISTINCT b.id) 去重！
SELECT s.admin_id, s.name, COUNT(DISTINCT b.id) AS building_count
FROM admin_div_subdiv s
JOIN buildings b
  ON s.geom && b.geom
 AND ST_Intersects(s.geom, b.geom)
GROUP BY s.admin_id, s.name;
```

**踩坑要点**：
- 忘了 `COUNT(DISTINCT ...)` 是最常见统计虚高根因——跨切分块的建筑会被计算多次；若只要行政统计面积，先对匹配块 `ST_Union` 或按原几何 `ST_Intersection` 后按 `admin_id` 聚合。
- `max_vertices` 越小索引过滤越精准，但切分块数增多导致 JOIN 行数膨胀；复杂多边形推荐 **64～128**，简单长条走廊推荐 **256～512**。
- 查询端的小几何若也很大，同样对它 `ST_Subdivide` 后再关联。

### Topology 拓扑模式（拓扑类型与边界共享）

普通 `geometry` 只记录坐标串，相邻两个行政区公共边若各自独立数字化，会出现重叠（Overlap）或缝隙（Gap）。PostGIS `topology` 扩展（`CREATE EXTENSION postgis_topology;`）把空间拆成**节点（node）、边（edge）、面（face）**三层要素，公共边只存一次，相邻面引用同一组有向边。

```sql
CREATE EXTENSION IF NOT EXISTS postgis_topology;
SELECT topology.CreateTopology('parcel_topo', 4526, 0.05); -- SRID 4526，容差 0.05 米

-- 拓扑入库：把普通多边形转为 TopoGeometry 写入拓扑图层，重叠公共边自动合并为同一条 edge
-- layer_id 由 AddTopoGeometryColumn 返回
SELECT AddTopoGeometryColumn('parcel_topo', 'public', 'parcels', 'topo_geom', 'MULTIPOLYGON');

INSERT INTO parcels (name, topo_geom)
SELECT name, topology.toTopoGeom(geom, 'parcel_topo', 1, 0.05)
FROM staging_parcels;
```
拓扑模式适合国土宗地（Cadastre）、管网连通性维护；普通 Web 可视化查询用普通 `geometry` 即可，拓扑写入开销比 `geometry` 高 5～20 倍，不要在纯展示库强上拓扑。

## 空间索引选型：GiST、SP-GiST 与 BRIN {#index-selection}

GiST 并非银弹。当表达到 **5000 万～数亿行** 且数据近似按空间顺序写入（如轨迹点按时间入库、LIDAR 分块入库）时，BRIN（Block Range Index，块范围索引）体积和查询效率可能出现数量级优势。

| 索引类型 | 原理 | 索引体积（亿级点表参考） | 最适合场景 | 致命短板 |
| --- | --- | --- | --- | --- |
| **GiST（R-Tree）** | 平衡树节点存子项 MBR，页内逐项匹配 | 大（常为表数据的 30%～80%，数 GB～数十 GB） | 任意空间范围查询、最近邻 `<->` KNN 查询、更新频繁表 | 索引大导致 Buffer Pool 命中率下降；无序写入时索引膨胀 |
| **BRIN（box2d）** | 只为每连续 N 个物理页块（默认 128 页）记录一个总 MBR | **极小（几 MB～几百 MB）** | **物理存储顺序与空间位置强相关**的海量静态表（如轨迹、激光点云、历史遥感栅格分块） | 物理顺序与空间无关时范围块高度重叠，完全失效；不支持 KNN 最近邻 |
| **SP-GiST** | 非平衡空间划分树（四叉树、kd-tree） | 中等，常比 GiST 小且构建快 | 点数据非均匀密集分布、前缀/象限划分 | 多边形复杂查询生态不如 GiST 成熟 |

```sql
-- BRIN 使用前提：数据按空间聚簇（先按空间排序重写表，或按 Hilbert/Geohash 排序入库）
-- 1. 建普通表按 Hilbert 空间曲线排序（比单纯按 X 排序二维局部性更好）
CREATE TABLE track_points_sorted AS
SELECT * FROM track_points
ORDER BY ST_GeoHash(geom, 10);

-- 2. 建 BRIN 索引：pages_per_range 越小过滤越准但索引越大（点数据推荐 16～32）
CREATE INDEX idx_track_brin ON track_points_sorted
USING BRIN (geom) WITH (pages_per_range = 32, box2d_equality = true);

-- 查看索引体积对比
SELECT pg_size_pretty(pg_relation_size('idx_track_brin')) AS brin_size;
```

**选型口诀**：
- 数据会频繁增删改、需要 `<->` 距离排序取最近 N 个（KNN）：**GiST**。
- 一次性批量装载、上亿条只读或追加写的点/轨迹数据：**先空间排序再建 BRIN**，同时显著降低磁盘 IO 和缓存压力。
- 混合查询（既有空间框又有时间/属性等值条件）：建复合索引或在 SQL 中同时给出 `geom && envelope` 和 `created_at >= ...`，让优化器做 BitmapAnd 位图合并。

## 栅格空间分析与 pgRouting 网络分析 {#raster-pgrouting}

### PostGIS Raster：把 DEM 分析下推到数据库

启用栅格扩展后，PostGIS 可直接读取 TIFF、按需从文件系统外置引用（out-db raster），做裁剪、重分类、坡度坡向与像元统计，避免把几 GB TIFF 拉回 Java 内存。

```sql
CREATE EXTENSION IF NOT EXISTS postgis_raster;

-- 1. 用 gdal2raster / raster2pgsql 导入 DEM（示例命令）
-- raster2pgsql -s 4326 -I -C -t 256x256 dem.tif public.dem_tile | psql -d gisdb
-- 参数：-t 256x256 分块入库（关键！整块超大栅格入库会撑爆内存），-I 建 GiST 索引，-C 加约束

-- 2. 计算某视野范围内高程 > 1500m 的区域面积（像元面积 × 满足条件像元数）
SELECT SUM((ST_Count(rast, 1, true)).count) AS high_pixel_cnt
FROM dem_tile
WHERE ST_Intersects(rast, ST_MakeEnvelope(112.0, 30.0, 113.0, 31.0, 4326));

-- 3. 裁剪 + 坡度分析（ST_Slope 返回角度或弧度坡度的栅格）
WITH clip AS (
  SELECT ST_Clip(rast, 1, ST_MakeEnvelope(114.1, 30.5, 114.3, 30.7, 4326), true) AS r
  FROM dem_tile
  WHERE ST_Intersects(rast, ST_MakeEnvelope(114.1, 30.5, 114.3, 30.7, 4326))
)
SELECT ST_AsTIFF(ST_Union(ST_Slope(r, 1, 'DEGREE', 1.0))) AS slope_tif FROM clip;
```
栅格查询铁律：**必须先用 `ST_Intersects(rast, bbox)` 过滤分块瓦片，且信封坐标系与栅格 SRID 一致（或显式 ST_Transform）**，否则全库栅格块参与 `ST_Clip` 会把 CPU 跑满。

### pgRouting：Dijkstra、A* 与等时圈 Isochrone

pgRouting 把 PostGIS 路网（LineString 表）建模成**有向图（节点 + 边 + 权重 cost + 反向权重 reverse_cost）**。

```sql
CREATE EXTENSION IF NOT EXISTS pgrouting;

-- 1. 一键为无序路网生成拓扑连通节点（给路网加 source/target 字段）
SELECT pgr_createTopology('roads', 0.00001, 'geom', 'id');
CREATE INDEX idx_roads_source ON roads(source);
CREATE INDEX idx_roads_target ON roads(target);
```
注意 `tolerance` 单位跟随表 SRID（4326 下 0.00001 度约 1.1 米，交叉路口必须真正打断 LineString 并共享端点，`pgr_createTopology` 不会自动打断跨越但不相交的立交桥——立交桥需要按高程/层号分层打断或分离）。

**Dijkstra、A* 与双向 Dijkstra 对比**：

| 算法 | 函数 | 搜索范围特征 | 适用场景 |
| --- | --- | --- | --- |
| Dijkstra | `pgr_dijkstra` | 以起点为圆心**各向同性圆形扩散**，最短路径数学严格保证 | 单源到多终点、路网规模中等、多点之间距离矩阵 |
| A* | `pgr_astar` | 引入启发函数 `h(n)` 朝终点方向定向搜索（默认欧氏距离启发），减少无效扩散 | 起终点明确的**单对单**导航 |
| 多源多目标 | `pgr_dijkstraCostMatrix` / `pgr_KSP`（K 条备选路径） | 一次计算 N×M 成本矩阵 / 绕行备选路径 | 网约车派单矩阵、物流多方案比选 |
| 等时圈 | `pgr_drivingDistance` | 从起点出发在 cost 阈值（如 900 秒）内能到达的所有边 | 15 分钟生活圈、消防救援覆盖圈、商圈可达性 |

```sql
-- 1. 起点 (114.305, 30.593) 最近的 graph 节点（用 <-> KNN 索引快速吸附起点）
WITH start_node AS (
  SELECT id FROM roads_vertices_pgr
  ORDER BY geom <-> ST_SetSRID(ST_MakePoint(114.305, 30.593), 4326)
  LIMIT 1
),
-- 2. 15 分钟（900 秒）等时可达边集：time_cost 字段为通行秒数
reachable AS (
  SELECT edge, node, cost AS agg_cost
  FROM pgr_drivingDistance(
    'SELECT id, source, target, time_cost AS cost, time_cost AS reverse_cost FROM roads',
    (SELECT id FROM start_node), 900, directed := true
  )
)
-- 3. 将可达边按 10 米容差缓冲后合并并提取外轮廓，生成平滑的等时圈多边形
SELECT ST_ConvexHull(ST_Buffer(ST_Collect(e.geom), 0.00015)) AS isochrone_approx
FROM roads e
WHERE e.id IN (SELECT edge FROM reachable);

-- 更精确的凹包等时圈（PostGIS 3.3+，参数 0.2 为凹度容差比例，避免凸包把未覆盖海湾包进去）
-- SELECT ST_ConcaveHull(ST_Buffer(ST_Collect(e.geom), 0.0002), 0.2, true) ...
```

## 空间聚类：ST_ClusterDBSCAN 与热点分析 {#spatial-clustering}

业务常问「全城共享单车/违停/ crime 警情在哪些位置自发形成聚集区？」DBSCAN（基于密度的带噪声空间聚类）不需要预先指定簇数 K，通过两个参数自动识别任意形状簇：

- **`eps`**：领域搜索半径（单位取决于几何 CRS，务必转为米制投影计算）。
- **`minpoints`**：一个核心点周围在 `eps` 半径内至少要有多少个点才构成簇（密度阈值）。

```sql
-- 注意 ST_ClusterDBSCAN 是窗口函数！必须配合 OVER() 使用，且整个扫描集共享一套聚类结果
-- 若要按行政区分别聚类，加 PARTITION BY district_id（各分区内独立编号）
WITH clustered AS (
  SELECT id, geom,
         ST_ClusterDBSCAN(geom, eps := 150, minpoints := 12) OVER () AS cluster_id
  FROM bike_stops
  WHERE geom IS NOT NULL
)
-- cluster_id 为 NULL 的是噪声点（离群孤立点）；簇从 0 开始编号
SELECT cluster_id,
       COUNT(*) AS point_cnt,
       ST_Centroid(ST_Collect(geom)) AS center_wkt,
       ST_ConcaveHull(ST_Collect(geom), 0.3, true) AS cluster_poly
FROM clustered
WHERE cluster_id IS NOT NULL
GROUP BY cluster_id
HAVING COUNT(*) >= 20
ORDER BY point_cnt DESC;
```
`eps` 调优方法：先算每个点到第 `k = minpoints` 近邻的距离（`ORDER BY geom <-> p.geom LIMIT 1 OFFSET minpoints`），画出 K-距离曲线，**拐点（肘部）对应的距离就是合理的 `eps`**。千万级点全表一次窗口函数会消耗大量内存，建议按城市/网格 `PARTITION BY` 切分并行处理。

## 矢量切片进阶：MVT Protobuf 与 Tippecanoe 参数调优 {#vector-tiles-mvt}

### MVT 二进制结构（Protobuf）

MVT 不是「压缩版 GeoJSON」，而是一套严格的 Protobuf 编码协议（`vector_tile.proto`）：

```text
Tile (message)
 └── repeated Layer layers = 3
      ├── version = 2, name = "roads", extent = 4096
      ├── keys   = ["name", "class", "maxspeed"]   <- 字段名去重字典（Key Table）
      ├── values = ["长安街", "highway", 60, ...]    <- 属性值去重字典（Value Table）
      └── repeated Feature features = 2
           ├── id = 1024
           ├── tags = [0, 0, 1, 1]   <- 偶数位是 key 索引，奇数位是 value 索引（紧密打包省字节）
           └── type = LINESTRING
                geometry = [MoveTo(dx,dy), LineTo(dx,dy), ...]  <- 整数增量编码（Delta ZigZag）
```
几何坐标编码两个关键点：
1. **局部整数坐标**：瓦片空间映射到 `0 ~ extent`（默认 **4096**）整数网格，相比浮点经纬度坐标，单坐标只占 1～3 字节。
2. **增量编码 + ZigZag**：每个新顶点只存相对前一个顶点的偏移量 `dx = x_i - x_{i-1}`，再用 ZigZag 把小负数映射为小正整数（`-1 -> 1, 1 -> 2`），高频小偏移只需 1 字节。一条 `Moveto` 后连续 `Lineto` 打包在同一 geometry 流中。

**瓦片缓冲（Buffer）与边界伪影**：`ST_AsMVTGeom` 设置 `buffer=64`（以 4096 为基准，64/4096 ≈ 1.56%）让瓦片边缘多切出一圈几何。客户端样式若开 `line-cap: round` 或面轮廓线较粗，buffer 太小会看到道路/多边形在瓦片边界「断线」或拼缝阴影。

### Tippecanoe 命令行参数实战

`ST_AsMVT` 适合按库内数据动态出瓦片（如 Martin、pg_tileserv、Spring Boot 直出）；面对**数十 GB Shapefile / GeoJSON 预切静态瓦片金字塔**，业界标准是 Mapbox 开源的 **Tippecanoe**。

```bash
# 参数说明见下方速查表；bash 续行反斜杠后不能跟行内注释，因此参数分行或注释独立成行
tippecanoe -o roads.mbtiles \
  -l roads \
  -Z 4 -z 16 \
  -zg \
  -B 10 \
  -d 12 \
  --drop-densest-as-needed \
  --extend-zooms-if-still-dropping \
  --coalesce-densest-as-needed \
  --maximum-tile-bytes=750000 \
  --simplification=4 \
  --preserve-point-density-threshold=4 \
  --generate-ids \
  --named-tileset="道路专题" \
  roads.geojson
```

**核心参数速查与避坑**：
- **`-zg` vs `-z 14`**：直接写死 `-z 14` 会导致部分密集城市在 z14 触发 500KB 限制疯狂丢点。用 `-zg --extend-zooms-if-still-dropping` 让工具保证不丢数据的最小最大层级。
- **`--drop-feature`（默认行为） vs `--coalesce`**：默认超限丢最密处要素会导致「越密集的城市核心区瓦片越空」。点位数据应优先用 `--cluster-distance` 或客户端聚合，不要靠瓦片丢弃要素来瘦身。
- **MBTiles 结构**：一个 SQLite 文件，核心是 `tiles(zoom_level, tile_column, tile_row, tile_data)` 表和 `metadata(name, value)` 表。注意 MBTiles 里 `tile_row` 是 **TMS（左下原点）**，Nginx 或 martin 发布时若前端按 XYZ 请求需做 `{y}` 翻转。

## MapLibre GL JS 样式表达式与渲染管线、WebGIS 框架选型 {#webgis-frameworks}

### Mapbox GL JS / MapLibre GL JS 样式表达式与 Feature State

MapLibre GL JS 是 Mapbox GL JS v1 开源分支（BSD 许可，Mapbox GL v2+ 改为商业专有许可）。样式本质是 **JSON 声明式图层栈 + 数据驱动表达式**：

```javascript
// 表达式三大类型：数据驱动 ['get', key]、缩放插值 ['interpolate']、条件分支 ['case']
const paint = {
  // 线宽随级别连续插值，在 z5 时 1px、z15 时 8px；线性或指数曲线 ['exponential', 1.2]
  'line-width': [
    'interpolate', ['linear'], ['zoom'],
    5, 1,
    12, 3,
    15, 8
  ],
  // 按属性 class 匹配颜色，兜底灰色
  'line-color': [
    'match', ['get', 'class'],
    'motorway', '#f59e0b',
    'trunk', '#fbbf24',
    'primary', '#ef4444',
    '#94a3b8'
  ],
  // 用 feature-state 实现悬停高亮而不修改底层瓦片数据
  'line-opacity': [
    'case', ['boolean', ['feature-state', 'hover'], false], 1.0, 0.85
  ]
}

map.addLayer({ id: 'roads', type: 'line', source: 'roads-src', 'source-layer': 'roads', paint })

// feature-state 高性能交互（需要瓦片要素带 id，Tippecanoe 用 --generate-ids）
let hoveredId = null
map.on('mousemove', 'roads', (e) => {
  if (hoveredId !== null) {
    map.setFeatureState({ source: 'roads-src', sourceLayer: 'roads', id: hoveredId }, { hover: false })
  }
  const f = e.features && e.features[0]
  if (f) {
    hoveredId = f.id
    map.setFeatureState({ source: 'roads-src', sourceLayer: 'roads', id: hoveredId }, { hover: true })
  }
})
map.on('mouseleave', 'roads', () => {
  if (hoveredId !== null) {
    map.setFeatureState({ source: 'roads-src', sourceLayer: 'roads', id: hoveredId }, { hover: false })
    hoveredId = null
  }
})
```

**渲染管线核心机制（面试加分点）**：
1. **Web Worker 瓦片解析**：主线程只负责相机矩阵、图层可见性裁剪和调度；每个瓦片的 PBF 解码、几何裁剪、三角化（earcut）、符号碰撞检测（label collision）都在 **Web Worker 池** 中并行执行，产物打包为 `ArrayBuffer`（TypedArray）通过 **Transferable** 零拷贝传回主线程上传 GPU（Vertex Buffer Object / Index Buffer Object）。
2. **批量绘制（Batching）与 Draw Call 合并**：相同样式 bucket 的几何合并成一个大的 VBO 一次 draw call 绘制。若一个图层用了「按数据驱动表达式逐要素完全不同的纹理图片」，会拆散 batch 导致 draw call 暴涨。
3. **文字标注 SDF 渲染**：Label 字形预渲染成 **SDF（Signed Distance Field，有向距离场）** 纹理图集，放大缩小边缘依然锐利，并通过 GPU 四边形绘制 + 主线程/Worker 标注包围盒碰撞检测避免文字重叠。

### OpenLayers vs Leaflet vs MapLibre GL JS 选型

| 维度 | Leaflet | OpenLayers (OL) | MapLibre GL JS |
| --- | --- | --- | --- |
| 渲染内核 | DOM + Canvas/SVG（Canvas 为 opt-in） | Canvas 2D 为主，可挂 WebGL 图层与 WebGLTile 栅格 | **WebGL 原生渲染管线**（WebGL2） |
| 投影支持 | 默认 EPSG:3857 / 4326（需 proj4leaflet 扩展） | **极强**：内置 proj4 动态投影、任意投影瓦片矩阵、极区投影 | 固定 Web Mercator（v5 后加入 globe 球面模式，但自定义非墨卡托投影支持弱） |
| 矢量数据交互编辑 | `Leaflet.draw` 插件生态简单 | **最强**：`ol/interaction/Draw`、`Modify`、`Snap`、拓扑拖拽编辑完备 | 官方无内置编辑，需 `mapbox-gl-draw` 或第三方 terra-draw 适配 |
| 海量数据承载 | 1 万以内顺畅（Canvas + circleMarker） | 10 万级矢量/矢量瓦片 MVT 无压力 | **百万级瓦片要素 + GPU 符号化样式秒切**，数据驱动样式表现力最强 |
| OGC 专业协议 | WMS/WMTS/WFS 基础插件支持 | **最全原生支持**（WMS/WMTS/WFS/WCS、GML 解析、OGC Filter） | 主要面向矢量/栅格瓦片与 GeoJSON，接 WFS/GML 需自行解析转换 |
| 典型选型 | 轻量 POI 展示、移动端嵌入 H5、快速出 Demo | 国土/测绘内网业务系统、专业空间查询编辑、复杂坐标系 | 互联网风格酷炫底图、城市级数据可视化大屏、三维建筑拉伸填色 |

经验法则：**编辑选 OL，大屏炫彩选 MapLibre，轻量嵌入选 Leaflet；需要三维地球与深度空间三维融合直接上 CesiumJS**（Cesium 也可内嵌与 MapLibre 视角同步，见 [Cesium 整体架构](/gis/cesium-core#architecture)）。

## DEM 地形分析与水文分析：坡度坡向、通视与汇水线 {#terrain-hydro-analysis}

### 坡度（Slope）与坡向（Aspect）数学计算

DEM 是离散格网高程 `z(row, col)`。常用 **Horn 三阶有限差分法**（3×3 邻域加权，比简单 2 点差分抗噪性更好）。设格网间距为 `cellsize`（米）：

```text
3×3 窗口（中心像元 e）：
a b c
d e f
g h i

dz/dx = ((c + 2f + i) - (a + 2d + g)) / (8 * cellsize)
dz/dy = ((g + 2h + i) - (a + 2b + c)) / (8 * cellsize)

坡度 slope（弧度） = atan( sqrt(dz/dx^2 + dz/dy^2) )
坡度（度）        = slope * 180 / π
坡向 aspect       = atan2(dz/dx, -dz/dy) 转成方位角（正北 0°、正东 90°、正南 180°、正西 270°）
```
- **无坡度区（平地）** 坡向无意义，GDAL/PostGIS 标记为 `-9999`（NoData）。
- **单位陷阱**：经纬度栅格（EPSG:4326）直接算 `cellsize` 若传 1 度而不是米，算出的坡度会错几个数量级！必须先用 `gdalwarp -t_srs EPSG:4526` 投影到米制投影，或用 `gdaldem slope dem.tif slope.tif` 自动按纬度缩放。

### 通视分析（Viewshed / Line of Sight）

- **点对点通视（LOS, Line of Sight）**：判断观察点 A（含人眼/塔高 offsetA）与目标点 B（offsetB）连线是否被中间地形遮挡。算法沿 A→B 水平距离按格网步长采样高程 `z_ground(t)`，连线高度为 `z_A + offsetA + (z_B + offsetB - z_A - offsetA) * t`，若任一采样点 `z_ground(t) > line_height(t)` 则被遮挡。Cesium 中可用 `scene.clampToHeight` 或射线 `scene.ray` 检测与地形/模型的交点实现三维通视（见 [坐标与拾取](/gis/cesium-core#coord-camera-pick)）。
- **视域分析（Viewshed，区域可视范围）**：计算以一个观察点为中心、给定最大视距（如 5km）内所有可见像元的二值栅格（可见=1，不可见=0）。经典算法为 **R3 算法 / Xdraw 视线扫描法**：以观察点为中心向外辐射发射若干条径向射线（角度间隔如 0.5°），沿每条射线记录迄今为止遇到的最大仰角 `tan(elev_max)`；当后续像元仰角小于 `elev_max` 即判定不可见，大于则更新 `elev_max` 并标记可见。地球曲率大视距（>20km）需对远处像元做球面曲率修正 `h_corr = h - d^2 / (2 * R * k)`（`k` 为大气折射系数，常取 0.87，即等效地球半径放大）。

### 水文分析：填洼、流向、流量累积与汇水线

完整流域提取流水线（QGIS / ArcGIS Spatial Analyst / WhiteboxTools / GDAL 均遵循）：

1. **洼地填平（Fill Sinks）**：DEM 因测量噪声存在局部低洼像元，水流到洼地出不去会导致河网中断。用 Planchon-Darboux 或 Priority-Flood 算法把每个低于下游溢出口的洼地抬升到溢出口高程。
2. **流向计算（Flow Direction，D8 算法）**：每个像元找周围 8 个邻域中「高程下降坡度最大」的方向，用 2 的幂编码（东=1、东南=2、南=4、西南=8、西=16、西北=32、北=64、东北=128）。
3. **汇流累积量（Flow Accumulation）**：沿 D8 流向拓扑排序，统计每个像元上游一共有多少个像元的水汇入自己。累积值越大的位置越可能是主河道（把累积值栅格与高程叠置可提取河网骨架）。
4. **河网阈值提取与矢量化**：设定阈值（如 `FlowAcc > 500` 像元，代表上游集水面积达到 500 个像元），二值化河网 → `gdal_polygonize.py` / ArcGIS Stream to Feature 提取矢量水系 → **Strahler 河流分级**（两条同级支流汇合升一级）。
5. **汇水线（集水区边界 / Watershed Delineation）**：给定出口断面点（pour point，需先吸附到流量累积最大的最近像元避免定位偏到河岸高地），逆向追踪所有流向最终汇入该点的像元集合，合并即为该断面的汇水流域多边形。

命令行（GDAL 生态）快速做坡度与地形阴影 Hillshade：
```bash
# 投影到当地高斯米制投影，重采样为 10m 格网
gdalwarp -t_srs EPSG:4526 -tr 10 10 -r bilinear dem_raw.tif dem_10m.tif
gdaldem slope -s 1.0 -compute_edges dem_10m.tif slope_deg.tif
gdaldem aspect dem_10m.tif aspect.tif
gdaldem hillshade -z 2.0 -az 315 -alt 45 dem_10m.tif hillshade.tif
```

对应进阶面试题见题库挂载页 [空间数据库与空间分析进阶](/interview/gis-cesium/gis-spatial-db-advanced)。
