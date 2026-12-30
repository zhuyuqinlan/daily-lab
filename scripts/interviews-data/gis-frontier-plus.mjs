// GIS 前沿、空间数据库进阶与性能底层题库（ESM）
// 覆盖 PostGIS 拓扑/Subdivide/BRIN/pgRouting、MVT 编码与 Tippecanoe、MapLibre 渲染管线、DEM 水文；
// 3DGS 与 SPZ、COPC、I3S/SLPK、CZML 时间动态、BIM 元数据与 featureLayers（CesiumJS 1.148）、3D Tiles 2.0、RTC_CENTER 精度、CPU/GPU 定量定位。

export const sets = [
  {
    slug: 'gis-spatial-db-advanced',
    title: '空间数据库与空间分析进阶',
    category: 'gis-cesium',
    description: '聚焦 PostGIS 拓扑与超大几何切分、GiST/BRIN 索引选型、栅格分析与 pgRouting 等时圈、DBSCAN 空间聚类、MVT Protobuf 编码与 Tippecanoe 调优、MapLibre GL 渲染管线与框架选型、DEM 坡度通视与水文分析。',
    questions: [
      {
        id: 'gsa-01',
        question: '全国行政区划表和 500 万建筑面表做空间连接极慢，单个 MultiPolygon 有几十万顶点，怎么用 ST_Subdivide 优化？为什么要 COUNT(DISTINCT)？',
        tags: ['PostGIS', 'ST_Subdivide', '空间连接', 'GiST'],
        difficulty: '进阶',
        answer: `### 参考答案
超大几何（几十万个顶点、外包矩形覆盖全省甚至全国）做空间连接慢的根源有两个：
1. **索引退化**：GiST 索引按最小外包矩形（MBR）过滤，超大面的 MBR 几乎与所有小建筑重叠，索引粗筛失效；而且 PostGIS 递归精判每条几何的顶点数量级大，GEOS 精确相交计算成本高。
2. **优化方案（ST_Subdivide 三步法）**：
   - 先用 \`ST_Subdivide(geom, 128)\` 把每个大多边形切分成不超过 128 个顶点的小几何块（切分结果合起来与原几何完全等价，无重叠无遗漏），物化成一张关联表（保存原行政区 \`admin_id\` 和切分后小块 \`geom\`）。
   - 给切分小块表的 \`geom\` 建 **GiST 空间索引**。
   - 用切分小块表去 JOIN 建筑表（先用 \`&&\` 外包框粗筛，再 \`ST_Intersects\` 精判），最后按 \`admin_id\` 分组统计。
3. **为什么必须 COUNT(DISTINCT b.id)**：切分后的多个小块属于同一个 \`admin_id\`。如果一栋跨切分边界的建筑同时与同一行政区的 3 个小块相交，它会在 JOIN 结果中出现 3 次，直接 \`COUNT(b.id)\` 会把它算成 3 栋，导致统计严重虚高。所以要么 \`COUNT(DISTINCT b.id)\` 统计栋数，要么先按 \`admin_id\` 聚合再算面积交集。

### 原理剖析
ST_Subdivide 本质是把「大包围盒、高顶点复杂度」的几何分解为一系列「紧凑包围盒、低顶点复杂度」的子集。切分后每个小块的 MBR 只覆盖一小块局部区域，GiST 索引重新具备高度选择性；同时单个小块只有 128 个顶点，GEOS 的精判算法在局部子问题上耗时从毫秒级降到微秒级。这等价于在数据库侧手工做了一次「空间局部性加密」。

### 代码示例
\`\`\`sql
-- 1. 生成切分物化表（128 顶点/块，常用 64~256）
CREATE TABLE admin_subdiv AS
SELECT id AS admin_id, name, (ST_Subdivide(geom, 128)).geom AS geom
FROM admin_divisions;
CREATE INDEX idx_admin_subdiv_geom ON admin_subdiv USING GIST (geom);
VACUUM ANALYZE admin_subdiv;

-- 2. 走切分索引做连接统计，COUNT(DISTINCT) 防止跨块重复计数
SELECT s.admin_id, MAX(s.name) AS name, COUNT(DISTINCT b.id) AS cnt
FROM admin_subdiv s
JOIN buildings b
  ON s.geom && b.geom
 AND ST_Intersects(s.geom, b.geom)
GROUP BY s.admin_id;
\`\`\`
`
,
        relatedPointIds: ['gis-postgis', 'gis-spatial-index-analysis', 'postgresql-basics'],
        relatedDocs: [
          { text: 'PostGIS 拓扑约束与超大几何优化', link: '/gis/postgis-spatial-analysis#postgis-topology' },
          { text: 'PostGIS 基础查询与索引', link: '/gis/tools-data#postgis' }
        ]
      },
      {
        id: 'gsa-02',
        question: 'GiST 和 BRIN 空间索引有什么区别？上亿条轨迹点表什么时候用 BRIN 反而比 GiST 快得多？',
        tags: ['BRIN', 'GiST', '空间索引', 'PostgreSQL'],
        difficulty: '进阶',
        answer: `### 参考答案
- **GiST（R-Tree）**：每个树节点存子项的最小外包矩形，按树结构逐层过滤。支持任意范围查询和 \`<->\` KNN 最近邻查询，适合增删改频繁的业务表。缺点是**体积大**（常占表数据 30%～80%）、索引随机页访问多。
- **BRIN（Block Range Index）**：不存每条记录的位置，只记录**每连续 N 个物理磁盘页块（默认 128 页）内所有几何的最小外包矩形**。查询时先看每个块的总 MBR 是否与查询框相交，不相交整块跳过。
- **什么时候 BRIN 碾压 GiST**：当数据**物理存储顺序与空间位置强相关**（例如轨迹点按车辆 ID 或航线顺序写入、点云按 LAS 分块顺序导入）且数据量达到**数千万～数亿行**时。BRIN 索引体积只有几 MB～几百 MB（GiST 可能是几十 GB），能 100% 放进内存缓存，顺序扫描过滤极快，写入维护开销也极小。
- **注意限制**：BRIN **不支持 KNN 最近邻（ORDER BY geom <-> point）**；若数据是随机乱序写入（物理位置与空间无关），每个页块 MBR 都会覆盖全图，BRIN 会完全失效退化为全表扫描。此时可以先建一张按 \`ST_GeoHash(geom, 10)\` 或 Hilbert 曲线**空间排序后的物化表**，再建 BRIN，并调小 \`pages_per_range\`（如 16～32）。

### 原理剖析
B 树/GiST 是按逻辑键值组织指针，BRIN 是按**物理页号范围**做有损摘要（Lossy Index）。BRIN 命中候选块后，回表仍需对块内所有行做条件重检查（Recheck），所以它的效率完全取决于「每个页块内数据的空间聚集程度」。空间排序（GeoHash 字符串排序近似 Z 曲线，Hilbert 曲线空间局部性更好）可以把原本分散的几何压缩到极少的连续物理页块内，使 BRIN 的摘要矩形最小化。

### 代码示例
\`\`\`sql
-- 1. 按 GeoHash 空间排序物化新表（把二维空间相近点聚到相邻物理页）
CREATE TABLE track_pts_sorted AS
SELECT * FROM track_points_raw
ORDER BY ST_GeoHash(geom, 10);

-- 2. 建 BRIN 索引，pages_per_range 设为 32（比默认 128 更细粒度）
CREATE INDEX idx_track_brin ON track_pts_sorted
USING BRIN (geom) WITH (pages_per_range = 32);

-- 3. 对比两者索引体积
SELECT indexrelname, pg_size_pretty(pg_relation_size(indexrelid)) AS size
FROM pg_stat_user_indexes
WHERE relname = 'track_pts_sorted';
\`\`\`
`,
        relatedPointIds: ['gis-postgis', 'gis-spatial-index-analysis', 'postgresql-basics'],
        relatedDocs: [
          { text: '空间索引选型：GiST、SP-GiST 与 BRIN', link: '/gis/postgis-spatial-analysis#index-selection' }
        ]
      },
      {
        id: 'gsa-03',
        question: 'PostGIS Topology 拓扑模式解决什么问题？和普通 geometry 比代价是什么？',
        tags: ['Topology', '拓扑', '数据质量', 'PostGIS'],
        difficulty: '进阶',
        answer: `### 参考答案
- **解决的问题**：普通 \`geometry\` 独立存坐标串，两个相邻行政面或宗地边界各自数字化时容易出现公共边不完全重合导致的**重叠（Overlap）或缝隙（Gap）**，移动一个面公共边时另一个面不会跟着动。
- **Topology 核心模型**：把空间抽象为 **节点（node）、边（edge）、面（face）** 三种拓扑基元，拓扑面由一组有向边围成。相邻两个面的公共边在拓扑层**只存一份**，改这条边两个面同步变化，从数据结构上保证了平面无重叠无缝隙（拓扑一致性）。
- **工程代价**：\`postgis_topology\` 的写入和编辑需要维护节点-边-面关系表（触发器更新拓扑表），入库和几何修改开销比普通 geometry 高 **5～20 倍**；读取时需要把 TopoGeometry 重建为 Geometry 再输出给前端。拓扑适合国土宗地、管网拓扑维护等专业编辑场景；纯可视化展示和查询库用普通 geometry 更划算。

### 原理剖析
拓扑一致性遵循欧拉示性数关系（面数 - 边数 + 节点数满足平面图拓扑约束）。PostGIS Topology 基于 SQL/MM 拓扑规范，用独立的 Schema（如 \`parcel_topo.node\`、\`parcel_topo.edge\`、\`parcel_topo.face\`）记录底层拓扑原语，业务表中的 \`TopoGeometry\` 字段只保存「拓扑图层 ID + 元素类型 + 元素 ID 列表」引用，实现「改公共边不破坏相邻多边形」。

### 代码示例
\`\`\`sql
CREATE EXTENSION IF NOT EXISTS postgis_topology;
SELECT topology.CreateTopology('cadastre_topo', 4526, 0.05);

-- 给业务表添加拓扑列（最后一个参数 1 表示拓扑中第 1 个图层，返回 layer_id）
SELECT AddTopoGeometryColumn('cadastre_topo', 'public', 'parcels', 'topo_geom', 'MULTIPOLYGON');

-- 将暂存几何转为 TopoGeometry 入库（重叠公共边自动复用同一条 edge）
INSERT INTO parcels (name, topo_geom)
SELECT name, topology.toTopoGeom(geom, 'cadastre_topo', 1, 0.05)
FROM staging_parcels;

-- 查询时还原为普通几何
SELECT id, name, geometry(topo_geom) FROM parcels WHERE ST_Area(geometry(topo_geom)) > 100;
\`\`\`
`,
        relatedPointIds: ['gis-postgis', 'gis-spatial-index-analysis', 'postgresql-basics'],
        relatedDocs: [
          { text: 'PostGIS 拓扑约束与超大几何优化', link: '/gis/postgis-spatial-analysis#postgis-topology' }
        ]
      },
      {
        id: 'gsa-04',
        question: '用 pgRouting 算 15 分钟等时圈（Isochrone）的完整流程是什么？为什么直接缓冲边集可能不准，立交桥的坑怎么处理？',
        tags: ['pgRouting', '等时圈', 'Dijkstra', '路网分析'],
        difficulty: '高频',
        answer: `### 参考答案
等时圈（如 15 分钟生活圈）标准四步：
1. **拓扑建网**：确保路网表有 \`source\` 和 \`target\` 节点字段，执行 \`pgr_createTopology('roads', tolerance, 'geom', 'id')\` 给线段赋起止节点 ID。容差注意单位：SRID 4326 下 0.00001 度约 1.1 米。
2. **最近点吸附**：用 KNN 运算符 \`geom <-> start_point\`（需 GiST 索引）找到离起点最近的路网节点作为 \`start_vid\`。
3. **成本阈值扩散**：调用 \`pgr_drivingDistance(sql, start_vid, 900, directed := true)\`，sql 里 \`cost\` 和 \`reverse_cost\` 用通行时间（秒）而不是长度，返回累计成本 \`agg_cost <= 900\` 的所有边和节点。
4. **生成等时圈面**：把可达边的几何收集起来，做适度缓冲（Buffer）再合并取外轮廓；推荐用 **ST_ConcaveHull（凹包）** 而不是简单 ST_ConvexHull（凸包会把两江之间未覆盖的凹湾也包进去），也可在可达范围内对缓冲区做平滑和简化。

**常见坑**：
- **立交桥假连通**：\`pgr_createTopology\` 只看平面坐标相交，上下层立交跨线桥在二维投影上相交但不会真正设成同一个节点——**立交跨线必须在路网预处理时按高程层断开或不打断**，否则导航会「原地起飞」跨桥。
- **起点没吸附到路上**：直接拿行政区划质心或偏移 500 米的坐标当起点，吸附后可能落到河对岸单行道；用 \`pgr_findCloseEdges\` 吸附到最近边上并在边上插值生成临时虚拟节点更准确。

### 原理剖析
pgr_drivingDistance 本质是限制成本上限的 Dijkstra（最短路径树截断）。边权 \`cost\` 代表正方向耗时，\`reverse_cost\` 代表逆方向耗时（单行道设成 -1 或极大值禁用反向）。返回的是可达边集，还不是闭合多边形，所以后处理缓冲（沿道路两侧外扩步行可达距离，如 15 分钟步行约 1000 米，缓冲半径取 50～100 米覆盖道路两侧步行街区）再用凹包/凸包合并成面。

### 代码示例
\`\`\`sql
WITH sn AS (
  SELECT id FROM roads_vertices_pgr
  ORDER BY geom <-> ST_SetSRID(ST_MakePoint(114.305, 30.593), 4326) LIMIT 1
),
dd AS (
  SELECT * FROM pgr_drivingDistance(
    'SELECT id, source, target, time_cost AS cost, time_cost AS reverse_cost FROM roads',
    (SELECT id FROM sn), 900, true
  )
)
-- 凹包生成紧凑真实的 15 分钟等时圈（容差 0.2，仅保留外环）
SELECT ST_ConcaveHull(ST_Buffer(ST_Collect(r.geom), 0.0008), 0.2, true) AS isochrone
FROM roads r
WHERE r.id IN (SELECT edge FROM dd WHERE edge IS NOT NULL);
\`\`\`
`,
        relatedPointIds: ['gis-postgis', 'gis-spatial-index-analysis', 'gis-vector-raster'],
        relatedDocs: [
          { text: 'PostGIS 栅格分析与 pgRouting 网络分析', link: '/gis/postgis-spatial-analysis#raster-pgrouting' }
        ]
      },
      {
        id: 'gsa-05',
        question: 'ST_ClusterDBSCAN 怎么用？eps 和 minpoints 怎么调？窗口函数的坑是什么？',
        tags: ['DBSCAN', '空间聚类', 'ST_ClusterDBSCAN', 'PostGIS'],
        difficulty: '进阶',
        answer: `### 参考答案
- **原理**：DBSCAN（基于密度的带噪声空间聚类）无需预先指定簇数量 K，能发现任意形状的簇并自动标记离群噪声点（cluster_id 为 NULL）。两个核心参数：\`eps\`（邻域搜索半径）与 \`minpoints\`（构成簇的最少邻居点数）。
- **语法特征**：在 PostGIS 中 \`ST_ClusterDBSCAN\` 是**窗口函数（Window Function）**，必须写 \`OVER ()\`（或 \`OVER (PARTITION BY district_id)\`），**不能出现在 WHERE 子句中**，要用它筛选必须先包一层 CTE 子查询。
- **编号规则**：返回整数簇编号从 0 开始（0, 1, 2...），噪声点返回 NULL。
- **参数调优**：
  - 单位：\`eps\` 单位与几何 SRID 一致，**强烈建议先把几何转米制投影（如 ST_Transform(geom, 4526)）再聚类**，否则 4326 下 150 度能绕地球一圈半。
  - \`eps\` 选值：画 **K-距离曲线**（每个点到第 \`minpoints\` 近邻的距离排序画图），曲线明显拐弯（肘部）处的距离就是最优 \`eps\`。
  - 海量数据内存：一次全表窗口函数把所有点放进内存聚类容易撑爆 work_mem，按城市或网格 \`PARTITION BY\` 分区聚类。

### 原理剖析
算法从任一未访问点开始，检索其 eps 半径内的邻居：若邻居数 ≥ minpoints，则该点成为核心点并形成一个簇，递归把密度可达的点全部吸收进簇；若邻居数不足则暂时标为噪声（后续若落入其他簇的邻域仍可能被吸收为边界点）。相比 K-Means（假设簇是球状且大小相近），DBSCAN 更适合发现呈条带状、环状分布的城市热力聚集区。

### 代码示例
\`\`\`sql
-- 按投影后的米制几何做 DBSCAN 聚类，再算每簇中心与面积
WITH clustered AS (
  SELECT id, geom,
         ST_ClusterDBSCAN(ST_Transform(geom, 4526), eps := 150, minpoints := 15) OVER () AS cid
  FROM incidents
)
SELECT cid, COUNT(*) AS cnt,
       ST_AsText(ST_Centroid(ST_Collect(ST_Transform(geom, 4526)))) AS center_proj
FROM clustered
WHERE cid IS NOT NULL
GROUP BY cid
HAVING COUNT(*) >= 15
ORDER BY cnt DESC;
\`\`\`
`,
        relatedPointIds: ['gis-postgis', 'gis-spatial-index-analysis', 'gis-vector-raster'],
        relatedDocs: [
          { text: '空间聚类：ST_ClusterDBSCAN 与热点分析', link: '/gis/postgis-spatial-analysis#spatial-clustering' }
        ]
      },
      {
        id: 'gsa-06',
        question: 'MVT（Mapbox Vector Tiles）二进制结构是什么样的？为什么 extent 是 4096，为什么要设置 buffer 参数？',
        tags: ['MVT', 'Protobuf', '矢量瓦片', 'Tippecanoe'],
        difficulty: '高频',
        answer: `### 参考答案
- **结构本质**：MVT 是基于 **Protocol Buffers（Protobuf）** 的二进制协议。最外层是 \`Tile\`，包含多个 \`Layer\`（图层名 name、版本 version、extent）；每个 Layer 内包含去重后的字符串/数值字典（keys 表和 values 表）以及一组 \`Feature\`。
- **Feature 编码紧凑**：
  - \`tags\` 数组存的是 key/value 字典的索引对（如 \`[0, 0, 1, 1]\` 表示 keys[0]=values[0], keys[1]=values[1]），属性字段名不用每个要素重复存一遍。
  - \`geometry\` 用命令流整数编码：MoveTo / LineTo / ClosePath 后跟随相对前一个顶点的**增量偏移（Delta）**，再经过 **ZigZag** 编码把小负数变成小正数，最后按 Varint 变长字节压缩，一两个字节就能存一个坐标。
- **extent = 4096 的意义**：瓦片内坐标统一量化映射到 \`0～4096\` 整数网格（约 0.024% 瓦片宽度的分辨率），z16 级对应地面精度约几厘米，远小于屏幕像素，完全足够且全部是整数，比存 float64 经纬度省 4～8 倍字节。
- **buffer（外扩缓冲）**：如 \`ST_AsMVTGeom\` 设 buffer=64（即瓦片外多切 64/4096 宽度的几何），**防止跨瓦片的道路、多边形在瓦片拼接边界被硬切断产生白缝**；尤其是开圆角线帽（round cap）和粗线宽描边时，没有 buffer 边界处会断线或出现接缝暗线。

### 原理剖析
MVT 相比 GeoJSON 的高效来自三点：① 二进制 Protobuf 免去了 JSON 大量的引号、括号、冒号和浮点小数点字符；② 键值字典索引复用消除字符串重复；③ 整数增量编码把空间相邻坐标转化为小整数差值，配合熵编码后体积比 GeoJSON 小 5～10 倍（gzip 后依然优势明显），且 Worker 解码成 TypedArray 直接上传 WebGL 顶点缓冲，无需在主线程构建大量 JS 对象。

### 代码示例
\`\`\`sql
WITH bounds AS (
  SELECT ST_TileEnvelope(14, 13522, 6243) AS geom
)
SELECT ST_AsMVT(m, 'roads_layer') FROM (
  SELECT id, name,
         ST_AsMVTGeom(
           ST_Transform(geom, 3857),
           (SELECT geom FROM bounds),
           4096,  -- extent 精度
           64,    -- 边界外扩 64 像素防接缝
           true   -- 裁剪
         ) AS geom
  FROM roads
  WHERE geom && ST_Transform((SELECT geom FROM bounds), 4326)
) m WHERE m.geom IS NOT NULL;
\`\`\`
`,
        relatedPointIds: ['gis-postgis', 'gis-tiling-terrain', 'gis-ogc-services'],
        relatedDocs: [
          { text: '矢量切片进阶：MVT Protobuf 与 Tippecanoe', link: '/gis/postgis-spatial-analysis#vector-tiles-mvt' },
          { text: 'PostGIS 与地理数据切片基础', link: '/gis/tools-data#tiling' }
        ]
      },
      {
        id: 'gsa-07',
        question: 'Tippecanoe 切点线面瓦片时，-zg、-B、-d 和 --drop-densest-as-needed 分别干什么？为什么有的城市密集区在地图上变空了？',
        tags: ['Tippecanoe', '矢量切片', '参数调优', 'MBTiles'],
        difficulty: '高频',
        answer: `### 参考答案
核心参数作用：
- **\`-zg\`**：自动计算「在不丢弃任何要素的前提下所需的最小最大缩放级别」作为最大层级 z。相比手动写死 \`-z 14\`，\`-zg\` 能避免因为 z14 装不下海量数据而被强制抽稀丢要素。
- **\`-B\`（base zoom，如 \`-B 10\`）**：细节基数级别。低于该级别（z < 10）时允许更激进的几何简化和同名要素合并以减小瓦片体积；高于等于该级别保持精细。
- **\`-d\`**：瓦片内坐标量化分辨率位数（\`2^-d\` 精度），默认 \`-d 12\` 即 4096；设为 \`-d 14\` 精度更高但坐标字节数变大。
- **\`--drop-densest-as-needed\`**：当某个瓦片体积超过上限（默认 500KB）时，**优先丢弃最密集处的要素**而不是一刀切平均随机丢弃。

**为什么市中心密集区在地图上「变空」**：
1. Tippecanoe 默认单瓦片解压后上限 **500KB**、单瓦片要素上限 **20 万个**。市中心写字楼/POI/道路最密集，恰恰超过限制，触发了默认 \`--drop-densest-as-needed\`（丢最密的）——结果越繁华的核心区被丢得越干净，郊区反而保留下来了！
2. **解决办法**：点位数据用 \`-zg --extend-zooms-if-still-dropping\` 自动升级最大级别直到装得下；或放宽 \`--maximum-tile-bytes=1000000\`、用 \`--cluster-distance\` 聚合点，或在图层样式/服务端用网格聚合（聚合点）替代海量原始点；不要靠丢要素来强行塞瓦片。
3. **MBTiles 的 Y 轴坑**：MBTiles 内部 \`tile_row\` 按 **TMS（左下原点）** 存，用 Nginx 或自写接口对外提供 \`{z}/{x}/{y}\` XYZ 瓦片时必须转换 \`y = 2^z - 1 - y\`，否则瓦片南北颠倒（可用 martin / tileserver-gl 自动处理）。

### 原理剖析
Tippecanoe 的设计哲学是「**在不损失数据的前提下**通过分层和合并让瓦片适配渲染能力」，所以它的默认保护机制（500KB/瓦片）本质是在逼你把最大级别提高（用 -zg 自动做到）。理解「要素丢弃优先级」是控制低层级概览效果（稀疏抽稀）与高层级完整性之间平衡的关键。

### 代码示例
\`\`\`bash
# 防止核心城区丢点的典型切图命令
tippecanoe -o city_poi.mbtiles -l poi -Z 4 -zg \
  -B 10 -d 12 \
  --extend-zooms-if-still-dropping \
  --drop-densest-as-needed \
  --generate-ids \
  --maximum-tile-bytes=800000 \
  --coalesce-densest-as-needed \
  poi.geojson

# 若 MBTiles 需要手工按 XYZ 导出，SQL 注意 Y 翻转
sqlite3 city_poi.mbtiles "SELECT hex(tile_data) FROM tiles WHERE zoom_level=12 AND tile_column=3371 AND tile_row=( (1<<12)-1-1552 );"
\`\`\`
`,
        relatedPointIds: ['gis-tiling-terrain', 'gis-postgis', 'gis-ogc-services'],
        relatedDocs: [
          { text: 'MVT 与 Tippecanoe 参数调优实战', link: '/gis/postgis-spatial-analysis#vector-tiles-mvt' }
        ]
      },
      {
        id: 'gsa-08',
        question: 'MapLibre GL JS 的渲染管线是怎样的？和 OpenLayers、Leaflet 选型怎么选？feature-state 有什么好处？',
        tags: ['MapLibre', 'OpenLayers', 'Leaflet', 'WebGL'],
        difficulty: '高频',
        answer: `### 参考答案
- **MapLibre 渲染管线**：
  1. 主线程计算相机（中心点、缩放、俯仰角、旋转角）矩阵，根据当前视口算出需要的瓦片 \`(z, x, y)\` 并请求/调度缓存。
  2. 下载到的 PBF 瓦片交给 **Web Worker 池**解析：Protobuf 解码、按图层拆出几何、进行线/面三角形化、生成符号（文字、图标）布局与标注碰撞检测，结果打包成 TypedArray（ArrayBuffer）通过 **Transferable 零拷贝**传回主线程。
  3. 主线程将顶点数组上传为 GPU **VBO / VAO**（显存驻留，后续平移缩放不需要重新解析数据，只更新 MVP 矩阵），按样式 bucket 合并 Draw Call，用 GLSL 渲染符号（文字采用 **SDF 有向距离场**保证任意缩放清晰），样式表达式在编译期转成 GLSL 着色器分支或 uniform。
- **feature-state 好处**：把「鼠标悬停高亮、选中状态」这类临时 UI 状态存到渲染器的 state 表里（key 为 \`feature.id\`），通过 \`map.setFeatureState\` 只更新一个 uniform/状态贴图。相比用 \`setData\` 修改整个 GeoJSON 或改 \`setPaintProperty\` 触发全图层样式重编译，feature-state **不重新请求瓦片、不重新解析几何，毫秒级触发局部重绘**。前提是要素必须有稳定唯一的 \`id\`（Tippecanoe 加 \`--generate-ids\`）。
- **三框架选型口诀**：
  - **编辑与专业 GIS 选 OpenLayers**：proj4 任意投影、WFS/GML 原生支持、Draw/Modify/Snap 编辑交互完善。
  - **炫酷大屏与海量矢量样式选 MapLibre GL JS**：WebGL 原生管线、数据驱动表达式强、性能上限高；短板是非墨卡托投影支持弱、原生编辑需第三方库。
  - **轻量移动 H5 选 Leaflet**：API 简单生态老，但 DOM Marker 超过几千个就卡（需开 L.canvas 且 circleMarker）。

### 原理剖析
MapLibre 把「数据」与「样式」彻底分离并下沉到 WebGL：GeoJSON 改一次属性颜色在 Canvas 方案里要遍历重绘所有路径，而在 MapLibre 里颜色只是属性缓冲区的一个 attribute 或 uniform，改颜色只需改着色器里的 uniform 值，GPU 一帧全量像素重算即可，所以百万级矢量要素变色丝滑。

### 代码示例
\`\`\`js
// 数据驱动表达式：无需自定义着色器即可按 zoom 与属性控制线宽和颜色
map.addLayer({
  id: 'road-highlight',
  type: 'line',
  source: 'roads-src',
  'source-layer': 'roads',
  paint: {
    'line-width': ['interpolate', ['linear'], ['zoom'], 5, 1, 14, 6],
    'line-color': [
      'case',
      ['boolean', ['feature-state', 'selected'], false],
      '#ff5722',
      '#38bdf8'
    ]
  }
});

// 仅更新单个要素状态（id 来自瓦片要素的 id 字段）
map.setFeatureState(
  { source: 'roads-src', sourceLayer: 'roads', id: 1024 },
  { selected: true }
);
\`\`\`
`,
        relatedPointIds: ['gis-tiling-terrain', 'gis-ogc-services', 'gis-vector-raster'],
        relatedDocs: [
          { text: 'MapLibre 样式表达式、渲染管线与框架选型', link: '/gis/postgis-spatial-analysis#webgis-frameworks' }
        ]
      },
      {
        id: 'gsa-09',
        question: 'DEM 坡度坡向计算为什么经纬度数据直接算结果会错？水文分析提取汇水线的标准五步流程是什么？',
        tags: ['DEM', '坡度坡向', '水文分析', '汇水线'],
        difficulty: '高频',
        answer: `### 参考答案
- **坡度计算单位坑**：坡度由水平距离与垂直高差之比决定（\`slope = atan(sqrt((dz/dx)^2 + (dz/dy)^2))\`）。如果 DEM 是 EPSG:4326 经纬度坐标，像元间距 dx/dy 单位是**度**（数值约 0.0003），而高差 dz 单位是**米**（数值约几十米），直接相除比值会放大 30 万倍，算出全是接近 90° 的悬崖！**必须先把 DEM 重投影到当地米制投影（如高斯 3 度带 EPSG:4526 或 Albers 等积投影）**，或者工具显式指定像元大小与纬度缩放系数。
- **水文分析标准五步（D8 算法体系）**：
  1. **填洼（Fill Sinks）**：消除 DEM 噪声造成的虚假闭合洼地，保证水流能一路向下游流动不中断（用 Priority-Flood 算法）。
  2. **流向计算（Flow Direction）**：对每个像元比较周围 8 邻域的高程下降坡度，取最大坡降方向作为流向，用 2 的幂编码（东 1、东南 2、南 4、西南 8、西 16...）。
  3. **汇流累积量（Flow Accumulation）**：按流向拓扑排序累计每个像元上游的汇水像元数，汇流累积值高的线状像元带就是天然河网。
  4. **河网提取与分级**：设定汇流阈值（如 >500 像元）提取二值河网并矢量化，按 Strahler 分级（两条同级汇合加 1）。
  5. **汇水区（流域边界）提取**：指定出口断面点（Pour Point，先吸附到附近流量累积最大的河道像元，防止放在山坡上提取出错误的流域），反向追溯所有流向汇入该点的上游像元集合，合并成多边形即汇水边界。

### 原理剖析
D8 算法假设「水往局部最陡的方向流」，计算简单高效，但在平坦洼地或平行坡面处容易产生单线平行的「平行河道」假象（真实河网是分汊汇合的）；更高精度的算法有 D∞（在相邻两方向间按坡降比例分流）与 MFD（多流向算法）。通视分析同理，大距离（>20km）需考虑地球曲率下沉 \`d^2 / (2R)\` 与大气折射修正。

### 代码示例
\`\`\`bash
# GDAL 命令行：先投影到米制坐标系（按经度选对应高斯带号），再算坡度与山体阴影
gdalwarp -t_srs EPSG:4526 -tr 10 10 -r bilinear -overwrite raw_dem.tif dem_meter.tif
gdaldem slope dem_meter.tif slope.tif
gdaldem hillshade -az 315 -alt 45 -z 1.5 dem_meter.tif hillshade.tif

# PostGIS Raster 中做坡度前先裁剪并检查投影
SELECT ST_Slope(ST_Clip(rast, ST_MakeEnvelope(114.1,30.5,114.3,30.7,4326)), 1, 'DEGREE')
FROM dem_meter_tiles WHERE rast && ST_MakeEnvelope(114.1,30.5,114.3,30.7,4326);
\`\`\`
`,
        relatedPointIds: ['gis-vector-raster', 'gis-qgis-gdal', 'gis-tiling-terrain'],
        relatedDocs: [
          { text: 'DEM 地形分析与水文分析', link: '/gis/postgis-spatial-analysis#terrain-hydro-analysis' }
        ]
      },
      {
        id: 'gsa-10',
        question: 'PostGIS 栅格（Raster）分析常用在哪些场景？为什么查询时必须先按 ST_Intersects 过滤栅格块？',
        tags: ['PostGIS Raster', '栅格分析', 'ST_Slope', '性能'],
        difficulty: '进阶',
        answer: `### 参考答案
- **典型场景**：DEM 高程裁剪、坡度/坡向/山体阴影批量计算（\`ST_Slope\`、\`ST_Aspect\`、\`ST_HillShade\`）、重分类提取特定高程带（如海拔 2000～3000 米且坡度 <15° 的适宜建设用地选址叠加）、NDVI 等遥感波段运算（\`ST_MapAlgebra\`）、栅格值转点（\`ST_DumpAsPolygons\` 提取等值区多边形）。
- **为什么必须先过滤栅格块**：用 \`raster2pgsql -t 256x256\` 导入的栅格在数据库里不是一个整体大对象，而是**切成成千上万条 256×256 的小栅格记录**存放在表里。如果对全表直接 \`SELECT ST_Slope(rast, ...) FROM dem\` 或 \`ST_Union\`，数据库会把所有行（可能覆盖全国上百 GB 的像元）全部读出来做昂贵像元运算。
- **正确做法**：WHERE 条件里先用 \`rast && ST_Transform(bbox, rast_srid)\`（走栅格的 **GiST 索引**，栅格同样可以给 rast 列建 GiST 索引）或 \`ST_Intersects(rast, bbox)\` 筛出与视口相交的少量 256×256 小块，只对命中的十几块做 \`ST_Union\` 和 \`ST_Clip\`。
- **out-db 栅格注意**：大 TIFF 常使用 out-db 模式（库里只存路径与元数据，像元在外部 GeoTIFF 文件）。要保证 PostgreSQL 数据库进程的操作系统用户（如 \`postgres\`）**对 TIFF 文件所在路径有读权限**，否则查询返回空或报 IO 权限错误；生产环境文件路径变更后必须同步更新表里的文件路径记录。

### 原理剖析
PostGIS Raster 的每个单元是 \`raster\` 数据类型（包含头部地理参考仿射矩阵、SRID、波段元数据以及可选的内联像素数据）。它把「面向对象的关系表行」和「二维像素矩阵」统一起来，使 SQL 的空间索引、属性过滤（例如只查某行政区）和栅格代数算子能够混合在一条查询计划里执行。开启 \`postgis.gdal_enabled_drivers\` 配置才能启用 GDAL 的 TIFF 导出/读取格式。

### 代码示例
\`\`\`sql
CREATE EXTENSION IF NOT EXISTS postgis_raster;

-- 建栅格 GiST 空间索引（很多慢查询是忘了给 rast 列建索引！）
CREATE INDEX idx_dem_rast_gist ON dem_tiles USING GIST (rast);

-- 1) rast && envelope 先粗筛块；2) ST_Union 拼接小块；3) ST_Clip 裁切；4) 算坡度
WITH roi AS (
  SELECT ST_MakeEnvelope(114.10, 30.50, 114.30, 30.70, 4326) AS env
),
clipped AS (
  SELECT ST_Union(t.rast) AS r
  FROM dem_tiles t, roi
  WHERE t.rast && ST_Transform(roi.env, 4526) -- 若 dem_tiles 是 4526 投影
)
SELECT ST_AsGDALRaster(ST_Slope(ST_Clip(r, ST_Transform(env, 4526), true), 1, 'DEGREE'), 'GTiff') AS slope_bytes
FROM clipped, roi;
\`\`\`
`,
        relatedPointIds: ['gis-postgis', 'gis-vector-raster', 'gis-tiling-terrain'],
        relatedDocs: [
          { text: 'PostGIS Raster 栅格空间分析', link: '/gis/postgis-spatial-analysis#raster-pgrouting' }
        ]
      }
    ]
  },
  {
    slug: 'gis-3d-frontier',
    title: '三维前沿数据、3DGS 与 BIM 工程',
    category: 'gis-cesium',
    description: '覆盖 3DGS 高斯泼溅原理与 SPZ/CesiumJS 1.148 接入、COPC 点云流式加载、I3S/SLPK 互操作、CZML 时间动态、BIM 元数据与 featureLayers、版本 Diff 与精确捕捉、模型单体化、空间分析引擎、3D Tiles 2.0 与 RTC_CENTER 精度、WebGL2/WebGPU 与 CPU/GPU 性能瓶颈定位。',
    questions: [
      {
        id: 'g3f-01',
        question: '3D Gaussian Splatting（3DGS）用哪四个属性表示一个高斯？它的渲染为什么比 NeRF 快？和传统倾斜摄影 Mesh 比优劣是什么？',
        tags: ['3DGS', '高斯泼溅', 'NeRF', '协方差'],
        difficulty: '高频',
        answer: `### 参考答案
- **四个核心属性**：
  1. **位置 μ（Position）**：三维中心坐标 (x, y, z)。
  2. **协方差 Σ（Covariance）**：描述椭球的形状与朝向，工程上用旋转四元数 q（转矩阵 R）和缩放向量 s（对角矩阵 S）分解存储，计算公式 \`Σ = R · S · S^T · R^T\`。
  3. **不透明度 α（Opacity）**：高斯中心的吸收概率，混合时乘上二维高斯权重。
  4. **球谐系数 SH（Spherical Harmonics）**：一组基底系数，代入当前视线方向向量后可计算出**视角相关颜色**（所以金属反光、镜面高光随视角变化能逼真表现）。
- **为什么比 NeRF 快**：NeRF 把场景藏在 MLP 神经网络权重里，渲染时每根像素视线要采样几十上百个点、反复做神经网络前向推理做体渲染积分，计算量巨大。3DGS 是**显式图元光栅化思想（Splatting）**：把 3D 高斯椭球投影成 2D 椭圆（协方差经透视雅可比矩阵 \`Σ_2D = J·Σ'·J^T\` 投影），按深度排序后直接做 Alpha Blending 混合。没有循环采样 MLP，纯 GPU 并行光栅化分块排序，因此能跑到 **30～100+ FPS 实时渲染**。
- **对比倾斜摄影 Mesh 优劣**：
  - 优点：重建快（十分钟～小时级）、植被/玻璃反光/透明物体/复杂细碎构件效果远超倾斜摄影（倾斜摄影玻璃幕墙拉丝、树叶成糊团）。
  - 缺点：**没有显式三角网格拓扑与封闭表面**，难以直接做精确几何量测、碰撞检测、物理仿真和单体建筑边界切割；删掉一个高斯会露出背后未建模空间；原始数据（带高阶 SH）体积大。

### 原理剖析
Splatting 混合公式为 \`C = Σ (α_i · G_2D_i(x) · T_i) · c_i\`，其中透射率 \`T_i = Π(1 - α_j·G_2D_j)\` 代表光线穿过前面高斯后剩余的通过率。3DGS 训练用随机梯度下降不断调整高斯的位置、协方差、透明度与 SH，并做自适应分裂与剪枝使渲染图逼近真实拍摄照片（光度损失 L1 + SSIM）。由于高斯数量可达数百万，不压缩的高斯 PLY 文件体积非常庞大，因此 Web 端必须依赖 \`KHR_gaussian_splatting\` 标准 glTF 扩展与 SPZ 压缩。

### 代码示例
\`\`\`python
import numpy as np

def covariance_from_quat_scale(q, s):
    # q: [w, x, y, z] 四元数；s: [sx, sy, sz] 三轴半径尺度
    w, x, y, z = q / np.linalg.norm(q)
    R = np.array([
        [1 - 2*(y*y + z*z), 2*(x*y - w*z),     2*(x*z + w*y)],
        [2*(x*y + w*z),     1 - 2*(x*x + z*z), 2*(y*z - w*x)],
        [2*(x*z - w*y),     2*(y*z + w*x),     1 - 2*(x*x + y*y)]
    ])
    S = np.diag(s)
    M = R @ S
    return M @ M.T  # Σ = R S S^T R^T，保证对称正定

print(covariance_from_quat_scale(np.array([1,0,0,0]), np.array([2,1,0.5])))
\`\`\`
`,
        relatedPointIds: ['3d-photogrammetry-reconstruction', 'cesium-3dtiles-gltf', '3d-formats-pipeline'],
        relatedDocs: [
          { text: '3DGS 原理与数学机制', link: '/gis/spatial-3d-formats#gaussian-splatting-theory' }
        ]
      },
      {
        id: 'g3f-02',
        question: 'KHR_gaussian_splatting 和 KHR_gaussian_splatting_compression_spz_2 分别解决什么问题？CesiumJS 接入 3DGS 用什么加载方式，1.148 新能力是什么？',
        tags: ['KHR_gaussian_splatting', 'SPZ', 'CesiumJS 1.148', 'CustomShader'],
        difficulty: '进阶',
        answer: `### 参考答案
- **\`KHR_gaussian_splatting\`**：Khronos 制定的 **glTF 扩展标准**，规定在 glTF 里用 **\`POINTS\`（点图元）** 承载高斯椭球属性（位置 POSITION、旋转、缩放、不透明度、球谐系数等）。因为 3D Tiles **1.1 的瓦片内容就是原生 glTF**，这个扩展让高斯泼溅能直接作为 3D Tiles 瓦片内容封装，复用空间树、LOD、包围体剔除与流式加载。
- **\`KHR_gaussian_splatting_compression_spz_2\`**：高斯数据的**压缩扩展**，采用 Niantic **SPZ v2** 格式（位置/旋转/缩放/不透明度/SH 量化降精度 + Gzip 或 NGSP 容器压缩）。原始高斯 PLY 里高阶 SH 浮点数极占体积，SPZ 能把体积压到原始的 **1/10～1/15**，是 Web 传输落地的关键。
- **CesiumJS 支持现状（截至 2026 年 12 月）**：CesiumJS 自 **2026 年 3 月**起支持 \`KHR_gaussian_splatting\` 和 SPZ 压缩；截至 2026 年 12 月最新版本 **1.148.1** 中，已支持对高斯泼溅 tileset 使用 **\`CustomShader\`**（此前不能给高斯泼溅自定义着色器，现在可写自定义 GLSL 做调色/高亮等效果）。
- **加载方式**：入口仍是标准 \`tileset.json\`，直接用 \`Cesium3DTileset.fromUrl(url)\` 加载并 \`viewer.scene.primitives.add(tileset)\`。

### 原理剖析
把高斯数据放进 glTF POINTS 图元，本质上把高斯看成「具有位置、颜色及额外属性向量的点精灵（Point Sprite）」，每个高斯在渲染时不再画成一个小圆点，而是根据协方差属性计算出 2D 屏幕椭球四边形（Quad）进行泼溅。接入 Cesium 的 3D Tiles 管线后，需要注意 **RTC/局部原点偏移**（高斯局部坐标也受 float32 精度限制）以及**与周边不透明 Mesh 的深度遮挡关系**（高斯 Alpha 混合若与地形/建筑重叠混放容易出现穿帮，工程上常让高斯负责近景精细片区、Mesh 负责大场景）。

### 代码示例
\`\`\`js
import * as Cesium from 'cesium'

const tileset = await Cesium.Cesium3DTileset.fromUrl(
  '/data/3dgs-city/tileset.json',
  { maximumScreenSpaceError: 8 } // 高斯场景 SSE 适当调大减少碎点闪烁
)
viewer.scene.primitives.add(tileset)
await viewer.zoomTo(tileset)

// CesiumJS 1.148 起支持高斯泼溅 CustomShader
tileset.customShader = new Cesium.CustomShader({
  uniforms: {
    u_mixColor: { type: Cesium.UniformType.VEC3, value: new Cesium.Cartesian3(0.1, 0.8, 1.0) }
  },
  fragmentShaderText: [
    'void fragmentMain(FragmentInput fsInput, inout FragmentOutput fsOutput) {',
    '  float l = dot(fsOutput.color.rgb, vec3(0.299, 0.587, 0.114));',
    '  fsOutput.color = vec4(mix(fsOutput.color.rgb, u_mixColor, l * 0.3), fsOutput.color.a);',
    '}'
  ].join('\\n')
});
\`\`\`
`,
        relatedPointIds: ['3d-formats-pipeline', 'cesium-3dtiles-gltf', '3d-lightweight', 'cesium-material-effect'],
        relatedDocs: [
          { text: 'KHR_gaussian_splatting 与 SPZ 压缩', link: '/gis/spatial-3d-formats#gaussian-formats-spz' },
          { text: 'CesiumJS 接入 3DGS 实战', link: '/gis/spatial-3d-formats#cesium-3dgs-integration' }
        ]
      },
      {
        id: 'g3f-03',
        question: 'COPC 是什么？为什么 COPC 能把点云做成单个 .laz 文件却能像瓦片一样流式加载？点云渲染为什么要用 ADD 细化和 EDL？',
        tags: ['COPC', '点云', 'LAZ', 'EDL', '八叉树'],
        difficulty: '进阶',
        answer: `### 参考答案
- **COPC（Cloud Optimized Point Cloud）**：一种**针对 HTTP Range 流式访问优化的标准 LAZ 1.4 文件格式**。对比传统 LAS/LAZ（点按扫描时间顺序排列、无空间索引，想取一小块只能下载全文件），COPC 在文件内部：
  1. 把所有点按**八叉树（Octree）节点空间分块**组织，每个节点的数据压缩成独立的 LAZ chunk 块。
  2. 在 LAZ 头部可变长记录（VLR）里嵌入**分页表（Chunk Table / EBE）和空间/属性索引**，记录每个八叉树节点数据在文件中的字节偏移量（offset）和长度（byte length）。
- **流式原理**：COPC 不需要拆成几千个物理碎文件。放在支持 HTTP Range 的 Nginx/OSS/S3 上，客户端先下载几 KB 的文件头获取八叉树索引表，用户看哪个空间位置、需要哪个层级的点密度，就只发 HTTP Range 请求拉取那几个八叉树节点的字节片段解压。这和 COG（Cloud Optimized GeoTIFF）原理一模一样。
- **为什么用 ADD 细化**：点云在 3D Tiles 八叉树里采用 \`refine: ADD\`（加性细化）——父节点存抽稀后的稀疏点，子节点加载后**在父节点基础上补充更密的点**而不隐藏父节点，保证拉远时只有少量代表点不重叠，拉近时密度平滑增加，屏幕点密度始终合理。
- **EDL（Eye Dome Lighting）作用**：海量点云重叠成一片时没有面与法线，肉眼分不清轮廓和凹凸。EDL 利用深度缓冲计算屏幕邻域的**深度差（深度梯度）**，在结构边缘/物体轮廓处压暗提亮，不用三角形网格就能让墙角、管线、树冠的立体感瞬间清晰。

### 原理剖析
COPC 之所以能单文件随机访问而不必像普通 LAZ 那样解压全流，是因为 LAZ 允许按 chunk（压缩块）独立压缩编码，每个 chunk 有独立的压缩上下文；COPC 把每个八叉树节点映射为一个或多个完整 chunk，并通过 VLR 索引表记录 chunk 边界，HTTP Range 拉回来的字节段恰好是若干个完整可独立解码的 LAZ chunk。

### 代码示例
\`\`\`json
{
  "pipeline": [
    "raw_airborne.las",
    { "type": "filters.outlier", "method": "statistical", "mean_k": 12, "multiplier": 2.0 },
    {
      "type": "writers.copc",
      "filename": "output.copc.laz",
      "forward": "all",
      "vlr": true
    }
  ]
}
\`\`\`
\`\`\`js
// Cesium 中按分类码给点云着色（classification 字段按 3D Tiles 实际元数据名调整）
tileset.style = new Cesium.Cesium3DTileStyle({
  color: {
    conditions: [
      ['\${Classification} === 2', 'color("#d2b48c")'],
      ['\${Classification} === 6', 'color("#38bdf8")'],
      ['true', 'color("#e2e8f0")']
    ]
  }
});
\`\`\`
`,
        relatedPointIds: ['3d-formats-pipeline', '3dtiles-spec-lod-sse', 'cesium-3dtiles-gltf'],
        relatedDocs: [
          { text: 'COPC 与激光点云八叉树流式加载', link: '/gis/spatial-3d-formats#copc-pointcloud' }
        ]
      },
      {
        id: 'g3f-04',
        question: 'I3S / SLPK 和 3D Tiles 有什么区别？项目里拿到 Esri 的 SLPK 包怎么在 Cesium 里用？',
        tags: ['I3S', 'SLPK', '3D Tiles', '格式互操作'],
        difficulty: '高频',
        answer: `### 参考答案
- **定位差异**：**3D Tiles** 是 Cesium 发起、现为 OGC 国际标准的三维流式瓦片规范，1.1 版本直接用 glTF 2.0 封装瓦片内容，生态开放、静态 HTTP 即可服务。**I3S（Indexed 3D Scene Layer）** 是 Esri 主导的 OGC 三维场景规范，配套离线交付包格式为 **SLPK（Scene Layer Package）**，深度绑定 ArcGIS Pro、ArcGIS Enterprise Scene Service 与 SceneView JS API。
- **结构与组织差异**：3D Tiles 用 \`tileset.json\`（或 1.1 隐式细分 subtree）+ 独立瓦片文件；I3S 用场景服务 JSON + \`nodepages\`（节点分页元数据）+ \`nodes\`（压缩几何、纹理与属性二进制页）。SLPK 则是把这套节点页打包封装在单个压缩归档包里。
- **拿到 SLPK 在 Cesium 用的路径**：CesiumJS 核心**不原生直接加载 SLPK**，标准做法是**先转换为 3D Tiles**：
  - 用转换工具（如 CesiumLab、i3s 转 3dtiles 开源转换器、或写 Python 脚本按 SLPK 规范解包节点二进制并转 glTF 再构建 3D Tiles）输出 \`tileset.json\`。
  - 用 Nginx/OSS 静态托管 3D Tiles 目录，前端 \`Cesium3DTileset.fromUrl\` 加载。
- **转换必查三坑**：① **法线方向与纹理 UV 翻转**（导致模型黑面或背面镂空）；② **坐标系与单位转换**（SLPK 内部常是投影米制局部坐标 + 变换矩阵，转成 3D Tiles 时要核对 \`transform\` 和椭球高度）；③ **业务属性保留**（SLPK 要素属性要转成 \`EXT_structural_metadata\` 属性表，否则点选建筑查不到属性）。

### 原理剖析
I3S 和 3D Tiles 的思想同源（空间节点树 + LOD + 按需流式节点二进制），差异在于历史包袱和宿主生态：I3S 为兼容 ArcGIS 的场景图层类型定义了 3D Object、Integrated Mesh、Point Cloud、Building Scene Layer 等多种专用图层 Schema；3D Tiles 1.1 走向统一 glTF 2.0 标准，借助整个游戏与三维建模行业的 glTF 工具链获得扩展（Draco、KTX2、EXT_structural_metadata）优势。

### 代码示例
\`\`\`bash
# 1. 用 PDAL / 转换工具处理前检查 SLPK 包内文件结构（SLPK 本质是 ZIP 归档）
unzip -l district.slpk | head -30

# 2. 转换完成后用 Nginx 托管 3D Tiles 目录，开启跨域与 gzip/br 压缩，无需专用瓦片服务
# nginx.conf 片段：
# location /tiles3d/ {
#     alias /data/converted-3dtiles/;
#     add_header Access-Control-Allow-Origin *;
#     gzip_static on;
# }
\`\`\`
`,
        relatedPointIds: ['3d-formats-pipeline', 'cesium-3dtiles-gltf', '3dtiles-spec-lod-sse'],
        relatedDocs: [
          { text: 'I3S 与 SLPK 格式详解及与 3D Tiles 对比', link: '/gis/spatial-3d-formats#i3s-slpk' }
        ]
      },
      {
        id: 'g3f-05',
        question: 'Cesium 中实现轨迹回放（无人机/车辆/船舶）用什么数据结构？SampledPositionProperty 的时间区间、插值和外推怎么处理？',
        tags: ['CZML', 'SampledPositionProperty', '轨迹回放', '时间动态'],
        difficulty: '高频',
        answer: `### 参考答案
- **核心数据结构**：轨迹回放用 \`SampledPositionProperty\`（位置采样属性，配合 \`viewer.clock\` 时钟驱动）+ Entity 的 \`position\`、\`orientation\`（姿态，可由位置自动计算或用 VelocityOrientationProperty）、\`path\`（轨迹线，\`trailTime\` 控制尾迹时长）和 \`availability\`（有效时间区间）。数据交换格式可用 **CZML**（JSON 格式，\`position.cartographicDegrees\` 直接存 \`[偏移秒, 经度, 纬度, 高度, ...]\`）或直接程序构造。
- **采样与插值**：按时间点 \`JulianDate\` 添加 \`addSample(time, position)\`，Cesium 内部用二分查找定位当前时刻所在区间再做插值。默认线性插值在飞机急转弯处生硬折线，应设置 \`setInterpolationOptions({ interpolationAlgorithm: Cesium.HermitePolynomialApproximation, interpolationDegree: 5 })\` 做平滑曲线插值。
- **时间区间（Interval）**：给实体设置 \`availability\`（\`TimeIntervalCollection\`），让实体只在有数据的时间范围内出现，避免在起点或终点定格停留造成「假飞机」。
- **外推（Extrapolation）**：当 \`currentTime\` 超出所有采样点的最大/最小时间时，默认 \`getValue\` 返回 \`undefined\`（实体消失）。如果希望飞机飞到终点后**停在终点不动**，调用 \`positions.setExtrapolationType(Cesium.ExtrapolationType.HOLD)\`（也可分别设置 forward/backward 外推类型）。
- **动态 3D Tiles（4D）扩展**：施工进度模拟等场景，优先用元数据字段记录构件施工时间 + 瓦片分组/Style 条件筛选，或未来 3D Tiles 2.0 时间动态扩展的瓦片时间可用性调度，不要在每一帧重建几万个 Entity。

### 原理剖析
SampledProperty 支持线性、拉格朗日（LagrangePolynomialApproximation）和埃尔米特（HermitePolynomialApproximation）插值。拉格朗日高阶插值在采样不均匀时容易出现 Runge 振荡（弯道处轨迹甩出去），工程中更推荐 Hermite 插值（结合位置与速度导数，曲线平滑且不过冲）。另外所有时间计算用 Cesium 的 \`JulianDate\` 而不是 JS \`Date\` 毫秒数，精度高且不受夏令时影响。

### 代码示例
\`\`\`js
const start = Cesium.JulianDate.fromIso8601('2026-12-30T00:00:00Z');
const posProp = new Cesium.SampledPositionProperty();

for (let i = 0; i <= 120; i += 10) {
  const t = Cesium.JulianDate.addSeconds(start, i, new Cesium.JulianDate());
  posProp.addSample(t, Cesium.Cartesian3.fromDegrees(116.39 + i * 0.001, 39.91 + i * 0.0005, 500 + i * 2));
}
posProp.setInterpolationOptions({
  interpolationAlgorithm: Cesium.HermitePolynomialApproximation,
  interpolationDegree: 3
});
// 超出最后采样时间后保持终点位置（不外推飞走也不消失）
posProp.forwardExtrapolationType = Cesium.ExtrapolationType.HOLD;
posProp.forwardExtrapolationDuration = 999999;

viewer.entities.add({
  position: posProp,
  availability: new Cesium.TimeIntervalCollection([
    new Cesium.TimeInterval({ start, stop: Cesium.JulianDate.addSeconds(start, 120, new Cesium.JulianDate()) })
  ]),
  point: { pixelSize: 10, color: Cesium.Color.RED },
  path: { trailTime: 30, width: 3, material: Cesium.Color.ORANGE }
});
viewer.clock.shouldAnimate = true;
\`\`\`
`,
        relatedPointIds: ['cesium-entity-primitive', 'cesium-datasource-imagery-terrain', 'cesium-arch-scene'],
        relatedDocs: [
          { text: '时间动态数据：CZML 与采样属性插值', link: '/gis/spatial-3d-formats#temporal-dynamic-3d' }
        ]
      },
      {
        id: 'g3f-06',
        question: 'BIM（IFC/Revit）模型转 3D Tiles 时，为什么不能把整栋楼合并成一个大 Mesh？EXT_structural_metadata 是如何兼顾渲染性能与构件查询的？',
        tags: ['BIM', 'IFC', 'EXT_structural_metadata', '单体化'],
        difficulty: '进阶',
        answer: `### 参考答案
- **不能整栋楼合并成大 Mesh 的原因**：① 一个模型 20 万个构件如果一构件一个 Draw Call，Web 端每帧提交 20 万次绘制指令必卡死；② 但如果全部合并成一个没有索引区分的 Mesh，点击一栋楼里的某根梁或某面墙时，前端无法单独把那一根梁高亮，也无法单独隐藏某根构件。
- **EXT_structural_metadata 解决方案**：
  1. **几何合批**：按「空间瓦片（如 50m×50m 网格或楼层分区）+ 材质类型」把相邻构件的三角面合并成少量 Primitive，大幅降低 Draw Call。
  2. **Feature ID 关联**：合并后的每个顶点带上 Feature ID（配合 \`EXT_mesh_features\`），拾取到瓦片时 Cesium 根据 Feature ID 找到对应构件行，只对**那一个 Feature** 修改 \`color\` 高亮。
  3. **列式二进制属性表**：\`EXT_structural_metadata\` 把属性存成类似数据库表的 **Property Table**（每列是紧凑的 TypedArray 二进制缓冲或字符串偏移表），相比 1.0 b3dm 把几 MB 属性塞在 BatchTable JSON 字符串里 \`JSON.parse\`，内存更小、读取更快；且相同类型的重复构件（如 1000 扇同型号窗户）可共享一行属性定义。
- **CesiumJS 1.148 新特性配合**：1.148 引入实验性 \`featureLayers\`：\`Cesium3DTileset.featureLayers\` 基于 3D Tiles 1.1 groups（隐藏图层对应瓦片直接不请求不渲染），\`MVTDataProvider.featureLayers\` 对应每个 MVT 源图层；\`GeoJsonFeatureLayerProvider\` 用 \`await GeoJsonFeatureLayerProvider.fromUrl(url, { name })\` 创建，一个 GeoJSON 对应一个 FeatureLayer。集合用 \`featureLayers.getByName(name)\` 查找图层并设置 \`layer.show\` 独立开关显隐，与构件属性筛选互补。

### 原理剖析
BIM 渲染的核心矛盾是「工程语义颗粒度（构件级）」与「GPU 渲染颗粒度（批次级）」不一致。\`EXT_structural_metadata\` + Feature ID 本质是**把构件 ID 编码进顶点属性（attribute）**，GPU 着色器拿到的片元可以附带构件索引，CPU 端 draw call 合并成一个，逻辑上却仍保留了几十万个独立构件的可寻址性。

### 代码示例
\`\`\`js
// 构件级拾取并读取属性表字段
const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);
let last = null;
handler.setInputAction((e) => {
  if (last) { last.color = Cesium.Color.WHITE; last = null; }
  const picked = viewer.scene.pick(e.position);
  if (picked instanceof Cesium.Cesium3DTileFeature) {
    const props = {};
    for (const id of picked.getPropertyIds()) props[id] = picked.getProperty(id);
    console.log('构件属性:', props); // GlobalId / Mark / FireRating 等
    picked.color = Cesium.Color.CYAN; // 只给这一个 Feature 着色，同瓦片其他构件不受影响
    last = picked;
  }
}, Cesium.ScreenSpaceEventType.LEFT_CLICK);
\`\`\`
`,
        relatedPointIds: ['3d-formats-pipeline', 'cesium-3dtiles-gltf', '3dtiles-spec-lod-sse', 'cesium-coords-camera-pick'],
        relatedDocs: [
          { text: 'EXT_structural_metadata 元数据机制详解', link: '/gis/bim-digital-twin-frontier#ext-structural-metadata' },
          { text: 'BIM / CAD 生产级工作流转 3D Tiles', link: '/gis/bim-digital-twin-frontier#bim-cad-pipeline' }
        ]
      },
      {
        id: 'g3f-07',
        question: '倾斜摄影模型「单体化」有哪四种方案？为什么给倾斜摄影瓦片改色会把旁边的马路一起变色？',
        tags: ['单体化', '倾斜摄影', 'ClippingPlane', 'BatchId'],
        difficulty: '高频',
        answer: `### 参考答案
四种主流单体化方案对比：
1. **矢量裁剪 / 反选高亮（Clipping）**：用建筑基底多边形做裁剪体或 CustomShader 区域过滤，把选中区域外的模型裁掉或压暗。优点是不需要改模型、视觉保留真实纹理；缺点是框选边缘依赖裁剪精度。
2. **语义单体化（建模切片时按建筑切分）**：生成 3D Tiles 时按建筑矢量底面把每栋楼的网格独立切分为一个瓦片或独立节点。效果是**最标准、最彻底的单体化**——每栋楼可独立 \`show = false\`（模拟拆迁）、独立飞行定位、独立查属性；代价是瓦片文件变多。
3. **ID 属性筛选（BatchId / Feature ID）**：切片转换工具给同一栋楼的所有三角形赋予同一个 BatchId（或 Feature ID）和 BatchTable/元数据行。前端拾取时只对这一批三角形改色，同一空间瓦片里的马路和树因为 BatchId 不同所以不受影响。这是最经济高效的方式，但**前提是切片软件真正按建筑轮廓拆分了三角形**。
4. **独立三维矢量模型叠加（套壳棱柱）**：根据建筑轮廓矢量拉伸半透明棱柱体（Polygon extrusion）盖在倾斜摄影上方，倾斜摄影整体调暗作背景，点击棱柱体交互。适合规划指标分析，但棱柱体没有真实照片立面纹理。

**为什么给瓦片改色会把马路一起变色**：倾斜摄影切片默认按**空间四叉树机械切块**，一个瓦片里包含「半栋楼 + 半条马路 + 几棵树」的几何混合体。如果直接改 \`tileset\` 样式或拾取瓦片改色，作用单位是**整个瓦片内所有内容**，自然会把不属于目标楼的马路、地面一起染色。解决路径：开启转换工具的「按建筑 footprint 单体化拆分三角形并分配 BatchId」，或退回方案 4 叠加独立建筑棱柱。

### 原理剖析
3D Tiles 调度单位是「瓦片（Tile）」，渲染着色单位可以是「瓦片」「图元（Feature/Batch）」或「片元（Fragment Shader）」。单体化本质上是**把渲染着色单位从空间瓦片粒度缩小到业务构件粒度**，或者干脆**在几何上用独立业务多边形重建一层轻量表达**。Cesium3DTileStyle 条件高亮和 CustomShader 都是实现「瓦片内局部着色」的手段。

### 代码示例
\`\`\`js
// 按 Feature/Batch 属性单体化着色（要求切片已带 building_id 字段）
tileset.style = new Cesium.Cesium3DTileStyle({
  color: {
    conditions: [
      ["\${building_id} === 'B_202601'", 'color("#00e5ff")'],
      ["\${building_id} === 'B_202602'", 'color("#f59e0b")'],
      ['true', 'color("white")']
    ]
  }
});

// 只想高亮鼠标点中的一栋楼（实例级 feature.color，不用改全局 style）
const picked = viewer.scene.pick(movement.position);
if (picked instanceof Cesium.Cesium3DTileFeature) {
  picked.color = Cesium.Color.fromCssColorString('#00e5ff');
}
\`\`\`
`,
        relatedPointIds: ['3dtiles-spec-lod-sse', 'cesium-3dtiles-gltf', '3d-formats-pipeline', 'cesium-material-effect'],
        relatedDocs: [
          { text: '模型单体化四种方案横向对比', link: '/gis/bim-digital-twin-frontier#monomerization-methods' }
        ]
      },
      {
        id: 'g3f-08',
        question: 'BIM 模型版本对比（Diff）和精确捕捉（Snapping）在 Cesium 里怎么实现？前端顶点逐个比对为什么不可取？',
        tags: ['BIM Diff', '精确捕捉', 'Snapping', 'pickPosition'],
        difficulty: '进阶',
        answer: `### 参考答案
- **版本对比 Diff（后端预计算 + 前端高亮）**：不要在前端对百万顶点做逐点比对。标准流程：
  1. 后端以构件稳定唯一标识（IFC \`GlobalId\`、Revit \`UniqueId\`）匹配 V1 与 V2 构件集合，算出 \`addedIds\`（新增）、\`removedIds\`（删除）。
  2. 对两边都存在的构件比对「几何签名」（包围盒尺寸、三角面数、顶点哈希）与「属性哈希」（材料、标高参数），不一致的归入 \`modifiedIds\`（修改）。注意 ElementId 在构件复制重建后可能变，需辅以「空间包围盒 IoU + 构件类型」模糊匹配兜底。
  3. 前端拿 \`addedIds\` / \`modifiedIds\` 用 Feature ID 或 CustomShader 高亮（如新增绿、修改黄）；\`removedIds\` 单独加载一份旧版「已删除构件图层」显示成蓝色半透明幽灵轮廓叠在原处。
- **精确捕捉 Snapping**：
  - **面吸附**：用 \`scene.pickPosition(position)\`（读取屏幕深度缓冲反算世界坐标）获取鼠标所在模型表面的精确三维位置，比 \`globe.pick\`（只打椭球或地形）准确得多。
  - **端点/中点/交点吸附**：预先从模型提取**特征点与特征边**存入空间索引（PostGIS 存几何，前端或 Worker 内建空间哈希网格缓存）。鼠标移动时找光标屏幕坐标 **8px 像素半径内最近的特征点投影**，距离小于阈值就显示吸附图标并把绘制点强制设为该特征点坐标；中点捕捉则用命中位置投影到相邻两边端点连线中点。

### 原理剖析
Web 端性能瓶颈在于顶点数据的量级：顶点级 Diff 是 O(N) 浮点对比且网格拓扑重排后顶点顺序完全不同（即使几何没变顶点数组也不同），根本无法用数组 \`===\` 判断。构件语义级 Diff（O(K) 字典哈希对比，K 为构件数）配合几何签名哈希，把对比工作放到服务端离线做。而 Snapping 本质上是「屏幕空间最近邻搜索 + 几何语义优先级」：同一半径内优先捕捉端点，其次中点，最后才是任意面点。

### 代码示例
\`\`\`js
// 鼠标移动时的屏幕空间特征点吸附（核心逻辑简化）
function findSnapPoint(cursorScreenPos, featurePointsProjected, thresholdPx = 10) {
  let best = null;
  let minDistSq = thresholdPx * thresholdPx;
  for (const p of featurePointsProjected) {
    // 只看当前深度接近且未被遮挡的点（可由 scene.pickPosition 距离过滤）
    const dx = p.screen.x - cursorScreenPos.x;
    const dy = p.screen.y - cursorScreenPos.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < minDistSq) { minDistSq = d2; best = p.worldPos; }
  }
  // 有吸附特征点返回特征点精确坐标，否则退回场景深度拾取坐标
  return best || scene.pickPosition(cursorScreenPos);
}
\`\`\`
`,
        relatedPointIds: ['cesium-coords-camera-pick', 'cesium-3dtiles-gltf', '3d-crs-model-transform'],
        relatedDocs: [
          { text: '模型版本对比（Diff）与精确捕捉（Snapping）', link: '/gis/bim-digital-twin-frontier#version-diff-snapping' }
        ]
      },
      {
        id: 'g3f-09',
        question: '3D Tiles 2.0（截至 2026 年 12 月）进展如何？方向有哪些？为什么 ECEF 坐标直接转 Float32 传给 GPU 会导致模型抖动（float32 精度问题）？',
        tags: ['3D Tiles 2.0', 'glTF 2.1', 'RTC_CENTER', '双精度'],
        difficulty: '进阶',
        answer: `### 参考答案
- **3D Tiles 2.0 状态（2026 年 12 月）**：基于 **glTF 2.1** 构建，目前在 Cesium ion Tilers 中为 **Tech Preview（技术预览）**；CesiumJS、Cesium for Unreal、Cesium for Unity 已支持加载。官方计划在 OGC 批准后于 **2027 年 1 月 GA（正式发布）**。新方向包含：矢量瓦片 \`3DTILES_tileset_vectors\`、非地球/自定义椭球 \`3DTILES_shape_ellipsoid_region\`（解决火星/月球/异形空间包围体）、时间动态 3D Tiles、高斯泼溅等。
- **float32 抖动根因**：
  - CPU 端 JS 的 \`Number\` 是 64 位双精度（Float64），在地球半径 6,378,137 米量级时精度可达亚毫米。
  - GPU 顶点缓冲和默认矩阵计算常用 **32 位单精度（Float32）**，只有 **24 位有效二进制尾数**（约 7 位十进制有效数字）。在数值 \`6,378,137\`（约 2^22.6）处，两个相邻可表示浮点数的间隔（ULP）达到 **0.5～1 米**！
  - 于是模型上相距 0.3 米的两个顶点转成 Float32 世界坐标后被舍入成同一个点；相机移动时顶点舍入位置以 0.5～1 米为单位跳变，产生「筛糠抖动」，瓦片接缝错位。
- **解决方案（RTC_CENTER / 原点偏移）**：每个瓦片选一个局部原点 \`O_local\`（放在模型附近的 ECEF 中心），CPU 端用 Float64 算每个顶点相对原点的偏移 \`P_rel = P_world - O_local\`（数值只有几十～几百米，Float32 精度达 **0.1 毫米级**），把 \`P_rel\` 存进 Float32 顶点缓冲；同时把平移矩阵 \`Translate(O_local)\` 乘进 \`modelMatrix\`（模型矩阵在 CPU 先与 viewMatrix 做高精度相减/相乘），GPU 收到的矩阵元素也是小数位偏移量，彻底消除精度损失。

### 原理剖析
这本质上利用了**浮点数舍入误差取决于数值数量级**的性质：Float32 在 ±500 米附近的精度是 \`2^9 × 2^-23 ≈ 0.00006 米\`（60 微米）。3D Tiles 根节点的 \`transform\` 和局部顶点坐标、glTF 的 \`CESIUM_RTC\`（旧扩展）或现代瓦片局部变换，做的都是同一件事：**大数相减放在 CPU 的 Float64 阶段做，GPU 只处理小量级相对坐标**。同理，如果写自定义 Primitive 时直接把 \`Cartesian3\` 分量填进 \`Float32Array\` 而不做原点偏移，模型近看必抖。

### 代码示例
\`\`\`js
// 手写 Primitive 顶点缓冲时正确的原点偏移做法
const center = Cesium.BoundingSphere.fromPoints(worldPoints).center; // Float64 精确中心
const positions = new Float32Array(worldPoints.length * 3);
const scratch = new Cesium.Cartesian3();
for (let i = 0; i < worldPoints.length; i++) {
  // CPU Float64 下先相减得到小数值偏移
  Cesium.Cartesian3.subtract(worldPoints[i], center, scratch);
  positions[i * 3] = scratch.x;       // 只有几百米量级，转 Float32 精度无损
  positions[i * 3 + 1] = scratch.y;
  positions[i * 3 + 2] = scratch.z;
}
// modelMatrix 负责把局部原点搬回真实地球 ECEF 位置
const modelMatrix = Cesium.Matrix4.fromTranslation(center);
\`\`\`
`,
        relatedPointIds: ['3d-crs-model-transform', '3dtiles-spec-lod-sse', '3d-formats-pipeline', 'gis-coord-transform'],
        relatedDocs: [
          { text: '3D Tiles 2.0 与 RTC_CENTER 双精度问题', link: '/gis/bim-digital-twin-frontier#3dtiles-20-non-earth' },
          { text: '模型坐标与地理坐标转换基础', link: '/gis/cesium-advanced#model-transform' }
        ]
      },
      {
        id: 'g3f-10',
        question: 'Cesium 场景卡顿怎么定量区分是 CPU 瓶颈还是 GPU 瓶颈？各自常见根因和优化手段是什么？Web Worker 和 WebGL2/WebGPU 有什么关系？',
        tags: ['性能优化', 'CPU瓶颈', 'GPU瓶颈', 'WebGPU', 'Cesium Inspector'],
        difficulty: '高频',
        answer: `### 参考答案
**第一步：快速定性（两个实验）**
1. **缩小窗口 / 降分辨率实验**：窗口缩小一半后帧率明显上升 → **GPU 填充率/像素着色器（Fill-rate / Overdraw）瓶颈**；帧率不变 → **CPU 瓶颈**或 **Draw Call 提交/顶点数瓶颈**。
2. **Cesium Inspector 的 Suspend LOD Update（暂停 LOD 更新）**：冻结瓦片加载后转动镜头不卡了 → 卡顿来自瓦片下载/解析/上传；冻结后依然卡 → 纯渲染压力过大。Spector.js 抓一帧可直接看 draw call 次数（超 1000～2000 次需警惕）、纹理显存占用和 Overdraw 叠加来源。

**CPU 瓶颈根因与对策**：
- Entity 回调（CallbackProperty）每帧重建几何 → 大量动态目标改用 Primitive / Model 实例化合批。
- 瓦片树遍历与 SSE 精度过细 → 调大 \`maximumScreenSpaceError\`、开启 \`skipLevelOfDetail: true\`（跳过中间 LOD 直接加载目标精度，减少遍历节点数和请求数）。
- 每帧 \`new Cartesian3()\` 造成 GC 尖峰 → 复用对象传 result 参数；空间数据解析/Protobuf 解码放到 **Web Worker** + Transferable（Float32Array 零拷贝传输）避免阻塞主线程。
- CesiumJS 1.148（及最新 1.148.1）已修复 Viewer/CesiumWidget destroy 时 WebGL context 未释放与 Cesium3DTileset destroy 后瓦片树驻留内存的泄漏；切页时正确 destroy 或开启 \`requestRenderMode\`。

**GPU 瓶颈根因与对策**：
- **Draw Call 过多** → 合并 Primitive 几何实例（GeometryInstance 批处理）、用 BillboardCollection/LabelCollection。
- **Overdraw 过度绘制 / 半透明叠加** → 十几层半透明 Entity 面叠加、后处理阶段（Bloom/FXAA/景深）叠太多导致全屏重复着色 → 合并后处理为一个自定义 PostProcessStage、减少大面积半透明叠层。
- **纹理与三角形过重** → KTX2/BasisU 压缩纹理省显存带宽、Draco/Meshopt 减面、LOD 与 distanceDisplayCondition。

**WebGL2 / WebGPU 与 Cesium 关系**：CesiumJS 生产主流管线基于 **WebGL2**（VAO、纹理数组）；WebGPU 的优势是 Compute Shader 和 PSO 低状态切换开销，适合 3DGS 深度排序和大规模并行空间计算，Cesium 社区有原型探索但生产未全面切换。

### 原理剖析
GPU 流水线是并行的：CPU 准备 DrawCommand 提交给驱动，GPU 异步执行顶点着色、图元装配、光栅化、片元着色。当 CPU 耗时 > GPU 耗时，瓶颈在 CPU（表现为 CPU 主线程满负荷、GPU 空闲等活）；当 GPU 像素着色过重，CPU 提交完命令后阻塞在 swapBuffer/驱动同步点，此时 CPU 火焰图会显示「大量时间花在 GL 绘制调用上」，极易被误判为 CPU 瓶颈，所以必须用「缩小窗口改变像素数」交叉验证。

### 代码示例
\`\`\`js
// 性能诊断与按需渲染配置示例
const scene = viewer.scene;
scene.debugShowFramesPerSecond = true;     // 右上角显示帧率与帧耗时
scene.requestRenderMode = true;            // 静止不重绘，大屏省 GPU 利器（改属性后手动 requestRender）
scene.maximumRenderTimeChange = Infinity;

// 3D Tiles LOD 调度参数调整
const tileset = viewer.scene.primitives.get(0);
if (tileset) {
  tileset.maximumScreenSpaceError = 32;     // 默认 16，适度调大减少精细节点加载
  tileset.skipLevelOfDetail = true;         // 跳过中间 LOD 级别
}

// 程序主动请求一帧重绘（开启 requestRenderMode 后必须）
viewer.camera.changed.addEventListener(() => scene.requestRender());
\`\`\`
`,
        relatedPointIds: ['cesium-perf-preload-offline', '3dtiles-spec-lod-sse', 'cesium-arch-scene', '3d-lightweight'],
        relatedDocs: [
          { text: 'CPU 与 GPU 瓶颈定量分析方法论', link: '/gis/web-spatial-perf#cpu-vs-gpu-profiling' },
          { text: 'Cesium 性能工具链实操', link: '/gis/web-spatial-perf#profiling-tools' },
          { text: 'WebGL2、WebGPU 与渲染管线关系', link: '/gis/web-spatial-perf#webgl2-webgpu-pipeline' }
        ]
      }
    ]
  }
]
