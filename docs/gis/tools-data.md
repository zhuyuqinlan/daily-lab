---
title: GIS 工具链：QGIS、GDAL、GeoServer 与 PostGIS
updated: '2026-12-29'
description: 用一条完整的数据处理与发布流水线掌握 QGIS、GDAL/OGR 命令、矢量与栅格数据处理、GeoServer 发布 WMS/WMTS、PostGIS 空间查询与 GiST 索引、矢量/地形数据切片。
---

# GIS 工具链：QGIS、GDAL、GeoServer 与 PostGIS

如果只会前端 Cesium 画图，你的角色很容易被定位为「可视化外包」。掌握这条**「原始数据 → 清洗转换 → 空间入库 → 服务发布 → 瓦片切片」全链路**，你才真正具备 GIS 工程师（特别是 GIS 后端/全栈工程师）的含金量。

## QGIS 与 GDAL / OGR 基础 {#qgis-gdal}

### QGIS：开源桌面 GIS 瑞士军刀

QGIS 是跨平台免费开源桌面 GIS（GPL 协议），可视化检查数据的第一利器：
- **拖拽看数据**：直接拖 `.shp`、`.geojson`、`.tif` 到 QGIS 画布就能看数据落在哪、属性表内容、`.prj` 投影定义。拿到别人给的一份不知坐标系的数据，**第一件事永远是拖进 QGIS 并加载一个天地图/OSM 底图看是否严丝合缝叠加**——叠不上十有八九是源数据坐标系声明错误或做过火星坐标（GCJ-02）偏移。
- **中国坐标「偏移动魂」补充（面试与工程都会遇到）**：
  - 国外 GPS 与标准地图：WGS84（真实坐标）。
  - **GCJ-02（火星坐标系，国测局坐标）**：中国境内 GPS 坐标经过非线性加偏算法加密后的坐标（高德、腾讯地图使用），与 WGS84 偏差在 50～500 米不等且不同位置偏移方向不同，无法用一个固定平移量纠正。
  - **BD-09（百度坐标）**：在 GCJ-02 基础上再做了一次加密偏移，与 GCJ-02 差几百米到上千米。
  - 把 WGS84 数据直接放到高德底图上会整体偏几百米；放到天地图（国家地理信息公共服务平台，CGCS2000 坐标系）上**不需要纠偏**（CGCS2000 与 WGS84 差异厘米级可忽略）。商业地图合规发布使用 GCJ-02 需具备测绘资质，内部项目与非商业演示常见用开源 `coordtransform` 库做近似互转（精度约 1～5 米），**测绘工程级项目严禁用非线性近似公式做正式纠偏**。

### GDAL / OGR：地理数据的「瑞士军刀 C 库」

**GDAL（Geospatial Data Abstraction Library）** 主要处理**栅格数据**，**OGR**（OGR Simple Features Library）最初处理**矢量数据**，两者早已深度整合统一称为 GDAL/OGR（库和命令行都在一起）。GeoServer、QGIS、GDAL Python 包底层都是调用这一套 C/C++ 核心库——这也是面试时的高光认知点：**你用的很多 GIS 软件底层读坐标转换、切瓦片、读写 GeoTIFF 的引擎其实都是 GDAL/OGR + PROJ**。

常用命令行（Windows 下安装 QGIS 后在 `C:\Program Files\QGIS x.x\bin\` 或 `OSGeo4W Shell` 中直接可用）：

**1. `ogrinfo`：查看矢量数据的元数据与空间参考**
```bash
# 查看 shp 的坐标系 EPSG、范围、要素数量、字段类型（不用把全部坐标打出来加 -so）
ogrinfo -so -al roads.shp
```
输出关键行：`Layer SRS WKT: PROJCRS["China Geodetic Coordinate System 2000", ...]`（告诉你数据的 EPSG 编码）、`Extent: (114.0, 29.9) - (115.2, 31.1)`、`Feature Count: 5320`、字段定义（如 `name: String (50.0)`）。

**2. `ogr2ogr`：矢量格式互转、坐标系重投影、导出 PostgreSQL**
```bash
# 把 Shapefile 转为 UTF-8 编码 GeoJSON，并强制转换坐标系从 EPSG:4490 到 EPSG:4326
ogr2ogr -f GeoJSON -t_srs EPSG:4326 -lco RFC7946=YES roads_wgs84.geojson roads.shp

# 把一个未知投影的数据声明源坐标系（-s_srs）再转目标坐标系（-t_srs）
# 注意 -s_srs 只用于源数据 .prj 丢失且你确认它是什么坐标系的情况
ogr2ogr -f GeoJSON -s_srs EPSG:3857 -t_srs EPSG:4326 out.geojson in.geojson

# 把 Shapefile 导入 PostGIS 数据库（PG: 连接串，-nln 指定表名，-overwrite 覆盖，-lco GEOMETRY_NAME 指定几何列名）
ogr2ogr -f PG "PG:host=localhost port=5432 dbname=spatial user=postgres password=123456" \
  -nln public.roads -nlt MULTILINESTRING -overwrite -lco GEOMETRY_NAME=geom -lco FID=fid roads.shp

# 按属性条件筛选部分要素导入（-where 支持 SQL 条件）
ogr2ogr -f PG "PG:host=localhost dbname=spatial user=postgres" \
  -nln roads_main -where "road_level IN ('expressway', 'trunk')" -append roads.shp
```
常用参数速记：`-f`（输出驱动格式，如 `GeoJSON`、`ESRI Shapefile`、`GPKG`、`PG`）、`-t_srs`（目标坐标系，内部自动重投影）、`-s_srs`（源坐标系声明）、`-where`（SQL 过滤）、`-sql`（自定义 OGR SQL 查询，如 `SELECT name, ST_Area(geometry)`）、`-lco`（图层创建选项 Layer Creation Options，如坐标精度、编码等）、`-progress`（大数据量显示进度）。

**3. 栅格处理：`gdalinfo`、`gdal_translate`、`gdalwarp`**
```bash
# 查看 GeoTIFF / DEM 分辨率、波段数、NoData 值、地理范围、坐标系、影像金字塔级别
gdalinfo -stats dem.tif

# 格式转换与压缩（GeoTIFF 很占空间，DEFLATE 无损压缩 + TILED=YES 分块存储减少读取开销）
gdal_translate -of GTiff -co COMPRESS=DEFLATE -co TILED=YES input.tif output_compressed.tif

# 影像重投影到 EPSG:4326 或 EPSG:3857（-tr 指定输出分辨率，单位随目标坐标系变化！）
gdalwarp -t_srs EPSG:3857 -tr 10 10 -r bilinear -co TILED=YES -co COMPRESS=LZW dem_4326.tif dem_3857_10m.tif

# 按矢量范围裁剪栅格（clip by shapefile）
gdalwarp -cutline study_area.shp -crop_to_cutline big_satellite.tif clipped_area.tif

# 生成影像金字塔（大幅加快大影像在 QGIS / 服务端的缩放浏览速度）
gdaladdo -r average output_compressed.tif 2 4 8 16
```
**`-r` 重采样方法选型（细节题）**：连续物理量如 DEM 高程、气温、连续光谱用 **`bilinear`（双线性插值）或 `cubic`（三次卷积）**，值更平滑；分类栅格（如土地利用类型编码 1=耕地、2=林地，类别是离散整数标签）必须用 **`near`（最近邻法）**，否则双线性插值会插出一个「1.6 = 耕地和林地生的新物种」这种不存在的类别！这个细节在面试「栅格处理」题里非常加分。

Python 调用 GDAL/OGR（批量自动化脚本）：
```python
from osgeo import gdal, ogr, osr

# 读取 GeoTIFF 仿射变换六参数计算中心经纬度
ds = gdal.Open('dem.tif')
transform = ds.GetGeoTransform()  # (originX, pixelWidth, 0, originY, 0, -pixelHeight) 注意第6项通常为负！
cols, rows = ds.RasterXSize, ds.RasterYSize
center_x = transform[0] + transform[1] * cols / 2
center_y = transform[3] + transform[5] * rows / 2
# 坐标系转换
src_srs = osr.SpatialReference(wkt=ds.GetProjection())
src_srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER) # 强制传统 lon,lat 顺序
target_srs = osr.SpatialReference()
target_srs.ImportFromEPSG(4326)
target_srs.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
ct = osr.CoordinateTransformation(src_srs, target_srs)
lon, lat, _ = ct.TransformPoint(center_x, center_y)
```

## GeoServer 服务发布 {#geoserver}

**GeoServer** 是用 Java 开发的开源地图服务器，实现了 OGC 的 WMS、WFS、WMTS、WCS（栅格覆盖服务）标准。你可以把它理解成「GIS 界的 Tomcat」：你在 Tomcat 里部署 Java Web 服务发布业务接口，在 GeoServer 里发布空间图层服务给前端访问。

### GeoServer 核心概念层级

必须按这个四步顺序发布图层，缺一不可：
1. **工作区（Workspace）**：逻辑命名空间（Namespace），用于隔离不同项目/部门的图层并生成命名空间 URI，如 `gis`（图层全名就是 `gis:roads`，在 WMS 请求里 `LAYERS=gis:roads`）。
2. **数据存储（Data Store）**：告诉 GeoServer 数据放在哪里。常用类型：`Shapefile`（本地文件目录）、`PostGIS`（连接你的 PostgreSQL/PostGIS 数据库，填连接参数和 schema `public`）、`Directory of spatial files`（GeoTIFF 栅格或切片目录）。生产环境**矢量优先连 PostGIS**（稳定、支持空间索引、支持并发和事务，避免 Shapefile 锁文件与中文乱码问题）。
3. **图层（Layer）**：发布数据存储中的某张具体表或文件，设置**坐标系声明（Declared SRS，建议从数据自动读取或强制设为 EPSG:4326 / 3857）**，点击 **Bounding Box 的「Compute from data / 计算原生边界」和「Generate / 生成 Lat/Lon 边界」按钮**（不生成边界 GeoServer 不知道图层范围，加载不出来或报错）。
4. **样式（Style）**：GeoServer 用 **SLD（Styled Layer Descriptor，一种 XML 格式）** 描述点线面颜色、线宽、注记字体、分级设色规则（如按属性 `road_type` 不同值渲染不同颜色）。

### 常见服务请求 URL 模板与问题排查

- **WMS 出图请求**：
  `http://localhost:8080/geoserver/gis/wms?service=WMS&version=1.1.1&request=GetMap&layers=gis:roads&bbox=-20037508,-20037508,20037508,20037508&width=768&height=768&srs=EPSG:3857&format=image/png`
  注意 WMS 1.1.1 与 WMS 1.3.0 的一个重要差异：WMS 1.3.0 参数名是 `CRS` 且遵循 EPSG 官方轴顺序（4326 要求纬度在前导致 BBOX 经纬顺序反过来），Web 开发中很多人习惯显式指定 `version=1.1.1&srs=EPSG:3857` 避免踩轴顺序坑。
- **WFS 查询要素（返回 GeoJSON）**：
  `http://localhost:8080/geoserver/gis/ows?service=WFS&version=1.0.0&request=GetFeature&typeName=gis:roads&outputFormat=application/json&maxFeatures=1000&CQL_FILTER=road_type='highway'`
  GeoServer 支持强大的 `CQL_FILTER`（ECQL 过滤语言）过滤属性和空间条件，如 `INTERSECTS(geom, POLYGON((...)))`、`BBOX(geom, minLon, minLat, maxLon, maxLat, 'EPSG:4326')`。注意返回 GeoJSON 时加上 `srsName=EPSG:4326` 让 GeoServer 自动重投影输出经纬度，否则按数据库内部坐标系返回米制坐标，Cesium 直接读就会全错位。
- **GWC 切片缓存（GeoWebCache）**：GeoServer 内置 GeoWebCache 模块，支持 WMTS 和 TMS 接口，能把图层按金字塔提前切好存到硬盘（`data_dir/gwc-layers`）。访问 `http://localhost:8080/geoserver/gwc/service/wmts?REQUEST=GetCapabilities` 能看到标准 WMTS 能力文档。
- **典型生产问题与优化**：
  - 跨域报错（CORS）：GeoServer 默认跨域配置有时被注释，需在 GeoServer 的 `web.xml` 里开启跨域 Filter，或通过 Nginx 将 GeoServer 反向代理到与前端相同的域名下（推荐 Nginx 统一代理，如 `/geoserver/` → `http://localhost:8080/geoserver/`，后端服务再套一层鉴权保护 GeoServer 管理后台，生产环境务必改掉默认账号密码 `admin/geoserver` 并禁止公网直接访问 GeoServer 后台管理路径）。
  - 矢量图层加载很慢：优先检查是否用 WMS 在很卡的机器上现画大图，或者 WFS 一次拉了 10 万条复杂多边形。**超过 1 万个要素的渲染优先改用矢量切片 MVT 或预切 WMTS**；如果是 PostGIS 数据源，确保表上建了 **GiST 空间索引**（没有空间索引 GeoServer 每次渲染都全表扫描，百万级图层必卡）。

## PostGIS 空间查询与空间索引 {#postgis}

**PostGIS** 是 PostgreSQL 数据库的空间扩展插件（装上扩展后，普通关系型数据库就具备了存储几何对象、执行空间索引、计算空间距离面积与拓扑关系的能力）。你在 GIS 公司面试 Java 后端，SQL 基本都会落到 PostGIS。

### geometry 与 geography 类型区别（面试高频）

| 对比 | `geometry` 类型 | `geography` 类型 |
| --- | --- | --- |
| 底层计算坐标系 | **投影平面坐标系（笛卡尔平面）** | **地理坐标系（球面/椭球经纬度，SRID 固定为 4326）** |
| 距离/面积单位 | 取决于 SRID 的单位（EPSG:4326 下单位是**度**！`ST_Distance` 算出来是 0.05 这种角度差，极易看错成米） | 始终以**米（m）**为单位（自动按椭球模型计算球面距离，更真实准确） |
| 支持的函数与索引 | **支持几乎所有空间函数和空间关系**（ST_Buffer 精细、拓扑操作丰富），空间函数最全 | 支持的函数相对少一些（如部分复杂拓扑函数不支持），空间索引同样用 GiST 但经纬范围包管理略特殊 |
| 速度 | 平面计算快 | 椭球面计算稍慢一些 |
| 使用建议 | **国内城市级项目最常见做法**：表存 `geometry(MultiPolygon, 4326)` 等原始经纬度，需要算真实米距离/缓冲半径时用 `ST_Transform(geom, 4526)` 或投影到本地高斯投影算，或在 `ST_Distance` 前 `::geography` 强转算米 | 全球尺度范围或需要快速获取精确米级距离且不想管投影带号时直接用 `geography` |

### 空间表建模与 GiST 索引

启用扩展：`CREATE EXTENSION IF NOT EXISTS postgis;`

建一张带空间字段的表并创建空间索引（强烈建议加类型与 SRID 约束）：
```sql
CREATE TABLE pois (
    id          BIGSERIAL PRIMARY KEY,
    name        VARCHAR(128) NOT NULL,
    category    VARCHAR(32),
    -- 显式指定类型为 Point、坐标系为 EPSG:4326，写错类型或 SRID 时数据库直接拦截
    geom        geometry(Point, 4326) NOT NULL
);

-- 创建空间索引（默认就是 GiST 索引，等价于 USING GIST(geom)）
CREATE INDEX idx_pois_geom ON pois USING GIST (geom);
CREATE INDEX idx_pois_category ON pois (category);

-- 插入数据：ST_SetSRID(ST_MakePoint(lon, lat), 4326) 显式声明 SRID，最安全
INSERT INTO pois (name, category, geom)
VALUES ('武汉东站', 'railway', ST_SetSRID(ST_MakePoint(114.427, 30.488), 4326));
```

### 高频空间查询 SQL 与原理（含性能优化关键技巧）

**1. 空间范围查询（BBOX 矩形框查询，地图加载核心）**
```sql
-- 推荐写法：先用 && 外包框重叠操作符走 GiST 索引粗筛，再做精确 ST_Intersects
SELECT id, name,
       ST_X(geom) AS lon, ST_Y(geom) AS lat
FROM pois
WHERE geom && ST_MakeEnvelope(114.20, 30.45, 114.45, 30.62, 4326)
  AND ST_Intersects(geom, ST_MakeEnvelope(114.20, 30.45, 114.45, 30.62, 4326))
LIMIT 5000;
```
**`&&` 与 `ST_Intersects` 的区别（PostGIS 必懂底层）**：
- `&&` 判断两个几何体的**最小外包矩形（MBR）是否重叠**，这个操作**能直接高效利用 GiST 空间索引**（R 树节点本身就存 MBR），筛选极快，但多边形的外包矩形大于多边形本身（凹多边形外包矩形包含很多实际不重叠的地方），所以可能多选出候选记录。
- `ST_Intersects` 判断**真实几何形状是否相交**，它对空查询条件 `geom` 本身**默认不会走 GiST 索引**（除非是 `ST_DWithin` 或 `ST_Intersects` 内部优化器自动展开；实际上 PostgreSQL 对 `ST_Intersects` 等部分函数在 planner 层面做了 `&&` 隐式展开支持，但加上显式 `&&` 条件是最稳妥、任何复杂函数组合下都确保走索引的写法）。
- 面试讲出「**先 `&&` 走空间索引做外包框粗筛，再精判**」的完整机制，比背「建个空间索引就好」深刻得多。

**2. 缓冲区 / 附近 5 公里查询**
```sql
-- 查询距离某点 5 公里以内的 POI，并按真实米距离从近到远排序（用 ::geography 避免 4326 下距离单位是度）
-- 注意：直接用 ST_DWithin(geom::geography, ...) 索引利用可能受限，建议先把点做投影再查询
WITH target AS (
  SELECT ST_Transform(ST_SetSRID(ST_MakePoint(114.305, 30.593), 4326), 4547) AS geom_proj
)
SELECT id, name,
       ST_Distance(ST_Transform(geom, 4547), t.geom_proj) AS dist_meters
FROM pois, target t
WHERE ST_DWithin(ST_Transform(geom, 4547), t.geom_proj, 5000)
   -- 下面这句保证先用未投影的经纬索引框粗筛（0.05 度约 5 公里余量），再精确算距离
   AND geom && ST_Buffer(ST_SetSRID(ST_MakePoint(114.305, 30.593), 4326), 0.06)
ORDER BY dist_meters ASC
LIMIT 20;
```
更简洁实用的米级测距写法（直接 geography 类型算距离）：
```sql
SELECT id, name,
       ST_Distance(geom::geography, ST_SetSRID(ST_MakePoint(114.305, 30.593), 4326)::geography) AS dist_m
FROM pois
WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(114.305, 30.593), 4326)::geography, 5000)
ORDER BY dist_m
LIMIT 20;
```
> 注：对 `geography` 列做 `ST_DWithin` 在 PostGIS 中如果 `geom::geography` 是表达式转换，默认 GiST(geometry) 索引不一定命中，若表是高频查询表，可以直接将列定义为 `geography(Point, 4326)` 或建立函数索引 `CREATE INDEX idx_pois_geog ON pois USING GIST ((geom::geography));`，用 `EXPLAIN ANALYZE` 验证执行计划里出现 `Index Scan using ...`（Bitmap Heap Scan + Bitmap Index Scan 都是走了索引）。

**3. 空间包含与聚合统计（某街道内的 POI 数量统计）**
```sql
SELECT a.id, a.name, COUNT(p.id) AS poi_count
FROM streets a
LEFT JOIN pois p ON ST_Within(p.geom, a.geom) -- 点在面内
WHERE a.code = '420106'
GROUP BY a.id, a.name;
```
注意 `LEFT JOIN` + `COUNT(p.id)` 写左连接时即使某街道 POI 数为 0 也会保留该街道并统计为 0；若用 `COUNT(*)` 统计左连接会把无匹配的街道算成 1（左连接保留左表一行），写 `COUNT(p.id)` 才准确。

**4. 验证是否走空间索引**
```sql
EXPLAIN ANALYZE
SELECT * FROM pois WHERE geom && ST_MakeEnvelope(114.2, 30.45, 114.45, 30.62, 4326);
-- 期望看到 Bitmap Index Scan on idx_pois_geom -> Bitmap Heap Scan (Recheck Cond: (geom && ...))
-- 如果看到 Seq Scan（全表顺序扫描）且表很大很慢，依次检查：
-- 1) SRID 是否一致（geom 是 4326 但传入了 3857 的坐标参数导致转换异常或索引不匹配）
-- 2) 执行 ANALYZE pois; 更新表统计信息（统计信息过旧优化器误判行数会放弃索引）
-- 3) 查询框是否包住了全国范围（返回 80% 全表数据时全表扫反而比回表快，优化器主动选 Seq Scan 是正常的！）
```

### Java 后端集成 PostGIS 注意事项

Java 连接 PostgreSQL 除了 `org.postgresql:postgresql` 驱动外，如果希望 MyBatis 直接映射 `geometry` 类型对象或操作 WKT，推荐加 **`net.postgis:postgis-jdbc`** 并在连接串或数据源配置中注册 PG 几何类型（Spring Boot 中注册 `SimpleTypeRegistryInitializer` / 执行连接初始化 `PGConnection.addDataType("geometry", PGgeometry.class)`）。
最省心的工程做法（很多项目常用）：不让 ORM 处理复杂几何 Java 对象，直接在 Mapper XML 里用 `ST_AsText(geom)` 或 `ST_AsGeoJSON(geom)` 把几何转成字符串返回给 Java `String`，Java 端做 GeoJSON 解析或用 jackson 拼装返回；插入时通过 `ST_GeomFromGeoJSON(#{geojson})` 或 `ST_SetSRID(ST_GeomFromText(#{wkt}), 4326)` 直接由数据库解析转换，**避免 Java 端几何对象映射一大堆类型转换异常**。写 SQL 时 `#{}` 占位符对 `ST_MakeEnvelope` 参数也完全支持。

## 地理数据切片与地形数据处理 {#tiling}

为什么要切片？因为地图有缩放级别 `z`（常见 0～22 级）与屏幕视口概念。当用户把地球缩到全览时，屏幕上没有位置画几百万栋楼的窗户和街道名称；切片就是将大范围地图按金字塔规则分级裁切成固定大小（256×256）的瓦片，让客户端**按需只下载视野内、当前级别精度的那几块瓦片**。

### 瓦片金字塔与像素坐标公式（必掌握）

在 Web Mercator（EPSG:3857）下，全球瓦片范围为 `[-20037508.342789244, 20037508.342789244]`（即 `π * 6378137`）：
- 第 `z` 级瓦片数量：横向 `2^z` 列，纵向 `2^z` 行，共 `4^z` 张瓦片；总分辨率像素宽为 `2^z * 256`。
- 第 `z` 级地面分辨率（米/像素）在赤道为：`resolution = 2 * π * 6378137 / (256 * 2^z)`，即第 0 级约 **156543.03 m/px**，第 18 级约 **0.597 m/px**。
- **经纬度转 XYZ 瓦片坐标公式（面试常考计算）**：
  ```javascript
  function lonLatToTileXY(lon, lat, z) {
    const n = Math.pow(2, z)
    const x = Math.floor((lon + 180) / 360 * n)
    const latRad = lat * Math.PI / 180
    // 墨卡托反算纬度：y 从左上角（北纬最大）往下递增
    const y = Math.floor((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2 * n)
    return [x, y, z]
  }
  // 北京 (116.397, 39.909) 在 z=12 级时计算：x ≈ 3371, y ≈ 1552（可自行验证）
  ```

### 栅格切片与矢量切片方案

- **栅格切片工具**：
  - GDAL 自带 `gdal2tiles.py`（`python gdal2tiles.py -z 0-14 --xyz input.tif out_tiles`）——小巧方便离线脚本批处理 GeoTIFF 输出 `{z}/{x}/{y}.png`（加 `--xyz` 保证 XYZ 方向）。
  - GeoServer GWC 在后台「Tile Layers → Seed/Truncate」手动提交预切任务或首次访问自动按需切片落盘。
  - 轻量化高性能瓦片服务可用 **Martin**（Rust 写的开源瓦片服务器，直接从 PostGIS 实时动态生成 MVT 矢量瓦片和从 GeoTIFF/COG 生成栅格瓦片）或 **TiTiler**（Python 的 COG/STAC 动态切片服务）。
- **矢量切片 MVT（Mapbox Vector Tiles）**：
  - PostGIS 原生提供 `ST_AsMVT` 聚合函数，SQL 一句就能把查询结果编码成 MVT 二进制瓦片，**配合 Java Spring Boot 接口直接出瓦片，甚至不需要 GeoServer！**（这在「Java + GIS」岗位面试中是极具说服力的工程实战点）：
  ```sql
  -- 给定 z, x, y 瓦片坐标，从 PostGIS 表直接生成 MVT 二进制（bytea）返回给前端
  WITH bounds AS (
      SELECT ST_TileEnvelope(14, 13522, 6243) AS geom -- z, x, y，计算该瓦片在 3857 的空间范围
  ),
  mvtgeom AS (
      SELECT
          name,
          ST_AsMVTGeom(
              ST_Transform(ST_Simplify(geom, 50), 3857), -- 投影到3857并做适度抽稀简化减少顶点数
              (SELECT geom FROM bounds),
              4096, -- 瓦片内像素精度 4096
              64,   -- 瓦片边界外多缓冲 64 像素，防止跨瓦片的道路/面在边缘被截断（必加！）
              true  -- 裁剪到瓦片范围
          ) AS geom
      FROM roads
      WHERE geom && ST_Transform((SELECT geom FROM bounds), 4326) -- 先用 4326 空间索引过滤
  )
  SELECT ST_AsMVT(mvtgeom, 'roads_layer') FROM mvtgeom WHERE geom IS NOT NULL;
  ```
  注意上述 SQL 用 PostGIS 3.0+ 的 `ST_TileEnvelope(z, x, y)`（默认返回 3857 坐标）。Java 后端返回这个接口时把响应 `Content-Type` 设为 `application/x-protobuf`（或直接字节流返回），前端用 Mapbox GL JS 或 OpenLayers VectorTile 图层加载该 URL 即可。`buffer=64` 很重要——不加 buffer 的话，一条横穿两块瓦片的长路在拼接边界处会被硬切断一个像素缝。

### 地形数据（DEM / DOM）与 Cesium 地形瓦片

- **DEM（Digital Elevation Model，数字高程模型）**：规则格网上每个格网值记录该位置**高程（米）**。常见格式 GeoTIFF、ASC、IMG。DEM 常用于计算坡度坡向、做地形三维拉伸（Terrain）、等高线提取与洪水淹没分析。
- **DOM（Digital Orthophoto Map，数字正射影像图）**：经过正射纠正（消除了相机倾斜和地形起伏导致的投影差）的航空/卫星影像图，每个像元都是正射投影平面位置，可作为地图底图叠加在 DEM 地形上。
- **Cesium 支持的地形服务格式**：
  1. **quantized-mesh 格式（Cesium 官方主流格式，推荐）**：基于三角网（TIN）的地形瓦片，在平坦地区顶点少、起伏地区加密网格，附带法线（支持山体光照阴影）和可用性瓦片标记，压缩率高加载快。常用开源工具 **CTB（Cesium Terrain Builder）** 把 GeoTIFF 高程数据切为 quantized-mesh 瓦片目录（包含 `layer.json` 元数据文件与 `z/x/y.terrain` 文件），用 Nginx 挂载目录并开启 gzip/对应 MIME 类型即可被 `CesiumTerrainProvider.fromUrl(url)` 直接加载。
  2. **heightmap-1.0（高程图格式）**：Cesium 早期支持，每像素存压缩高程值的瓦片格式，WebGL 端解码，不支持法线光照，逐渐被 quantized-mesh 替代。
  3. **离线高程服务**：如果内网项目没有外网 terrain 服务，可完全不接地形或本地部署 quantized-mesh 切片目录，Cesium 默认 `EllipsoidTerrainProvider` 是光滑的椭球平面（无起伏），零外部依赖。

工具链相关题目见 [GIS 基础与服务八股](/interview/gis-cesium/gis-basics)。
