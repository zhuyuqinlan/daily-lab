---
title: 第 2 课：GIS 数据工具链与空间数据库实战
description: 零基础跟着做 QGIS 缓冲区与裁剪、GDAL/OGR 命令行、Docker 一键起 PostGIS、常用空间 SQL 与 GiST 索引、GeoServer 发布 WMS/XYZ 服务与 CORS 排错，串起完整数据流水线。
updated: '2026-12-30'
---

# 第 2 课：GIS 数据工具链与空间数据库实战

在 [第 1 课：地理信息基础与坐标系通关](/gis/geo-zero-start) 里，我们搞懂了经纬度、投影、GeoJSON 和瓦片。现在你可能会问：**「这些数据平时用什么软件打开？格式不对怎么转？几百万个点存在哪里查得快？处理完怎么发布成地图服务？」**

这一课我们沿着真实工作流水线动手走一遍：

```text
QGIS 做空间处理（可视化、核对坐标）
    ↓
GDAL/OGR 做格式转换与重投影（批量、自动化）
    ↓
PostGIS 存进数据库并写空间 SQL（存储、查询、索引）
    ↓
GeoServer 发布 WMS / 瓦片服务（对外提供标准地图服务）
    ↓
导出 GeoJSON 交给前端地图（第 3 课的内容）
```

全程只需要 Windows 电脑（macOS / Linux 操作同理，命令行参数一致），跟着复制执行就能看到结果。

## QGIS 零基础实操 {#qgis-start}

### 安装 LTR 版本与设置中文界面

QGIS 是免费开源的桌面 GIS 软件，地位相当于「地理数据界的 Photoshop + Excel」。

- **选 LTR 版本（Long Term Release，长期支持版）**：官网下载页通常给两个 Windows 安装包——最新版（功能新但迭代快）和 LTR 版。新手选 **LTR（站点多标为 Long Term Version）**，稳定、教程多、插件兼容性最好。如果 QGIS 官网直连慢，也可以通过 OSGeo4W 网络安装器（后面 GDAL 小节会讲）勾选 `qgis-ltr` 安装。
- **设置中文界面**：第一次打开默认是英文。点击菜单 `Settings` → `Options` → 左侧 `General`（常规），勾选 `Override System Locale`（覆盖系统区域设置），把 `User interface translation`（用户界面翻译）下拉框改成 **`简体中文`**（如果列表里显示中文代码则是 `中文(简体)`），**点 OK 后完全退出 QGIS 再重新打开**，界面就变成中文了。

| 区域 | 位置 | 干什么用 |
| --- | --- | --- |
| 图层管理器（Layers）与浏览器（Browser） | 左侧面板 | 加载进来的图层都列在这里，**排在越上面的图层画得越高**（会盖住下面的图层）；复选框控制显示/隐藏，右键图层能改属性、导出、缩放至图层 |
| 地图画布（Map Canvas） | 中间大块区域 | 鼠标滚轮缩放，按住左键拖动平移；**右下角状态栏显示当前工程坐标系（CRS）和鼠标所在经纬度**，看到 `EPSG:4326` 且鼠标放北京附近显示 `116.xx, 39.xx` 就说明坐标读对了 |
| 工具栏与菜单栏 | 顶部 | 「添加图层」按钮（加矢量、加栅格）、「新建工程」、保存工程（保存的是 `.qgz` 工程文件，**只记录图层路径和样式，不是把数据本身拷进去**——换电脑时要连数据文件一起拷，或存成自包含 GeoPackage） |
| 处理工具箱（Processing Toolbox） | 右侧或按 `Ctrl + Alt + T` 呼出 | 几百个空间算法都在这：缓冲区、裁剪、合并、重投影、叠加求交……在搜索框输入中文名（如「缓冲区」「裁剪」「重投影」）就能找到 |

**实战素材准备**：先保存两份 GeoJSON。

我们把下面两份文件分别保存到新建文件夹 `D:\gis-lab\data\` 下（用 VS Code 或记事本另存为，**编码选 UTF-8**，文件名别被记事本偷偷加 `.txt` 后缀）：

文件一：`cities.geojson`（中国部分城市示例点，坐标为 WGS84 经纬度，人口为示意值单位万人，仅用于练习）：

```json
{
  "type": "FeatureCollection",
  "name": "cities",
  "features": [
    { "type": "Feature", "properties": { "name": "北京市", "pop_wan": 2185, "tier": "一线" }, "geometry": { "type": "Point", "coordinates": [116.4074, 39.9042] } },
    { "type": "Feature", "properties": { "name": "天津市", "pop_wan": 1364, "tier": "直辖" }, "geometry": { "type": "Point", "coordinates": [117.2000, 39.1333] } },
    { "type": "Feature", "properties": { "name": "石家庄市", "pop_wan": 1123, "tier": "省会" }, "geometry": { "type": "Point", "coordinates": [114.5149, 38.0428] } },
    { "type": "Feature", "properties": { "name": "唐山市", "pop_wan": 771, "tier": "地级" }, "geometry": { "type": "Point", "coordinates": [118.1802, 39.6305] } },
    { "type": "Feature", "properties": { "name": "保定市", "pop_wan": 924, "tier": "地级" }, "geometry": { "type": "Point", "coordinates": [115.4648, 38.8739] } },
    { "type": "Feature", "properties": { "name": "济南市", "pop_wan": 941, "tier": "省会" }, "geometry": { "type": "Point", "coordinates": [117.0009, 36.6758] } }
  ]
}
```

文件二：`aoi.geojson`（一块京津冀局部研究区多边形，用来练习裁剪）：

```json
{
  "type": "FeatureCollection",
  "name": "aoi",
  "features": [
    {
      "type": "Feature",
      "properties": { "name": "京津冀核心研究区" },
      "geometry": { "type": "Polygon", "coordinates": [[[114.5, 38.0], [118.8, 38.0], [118.8, 40.5], [114.5, 40.5], [114.5, 38.0]]] }
    }
  ]
}
```

**第一步：加载图层、改符号颜色、加标注、按属性筛选**
1. **加载**：菜单「图层」→「添加图层」→「添加矢量图层」，数据源选文件，浏览选中 `cities.geojson` 和 `aoi.geojson` 添加。你会看到 6 个点和右下角一个大方框（如果第一眼看不到点，**右键图层名 →「缩放至图层」**，一秒飞到数据位置，这是新手最该会的救命按钮）。
2. **改符号颜色**：双击 `cities` 图层打开「图层属性」→「符号系统」，点符号色块把填充色改成红色、大小改为 4；如果想按人口多少自动分大小或颜色，把顶部下拉框从「单一符号」改为「**分级**」（Graduated），值选 `pop_wan`，方法选「大小」，点「分类」，人口多的城市圆圈自动变大。
3. **加文字标注**：切到左侧「标注」（Labels）选项卡，顶部开关从「无标注」改为「**单一标注**」，值（Value）下拉选择字段 `"name"`，往下翻到「字体」可以把字号设成 10、字体选微软雅黑，点「文本遮罩/缓冲区」勾选「绘制文本缓冲区」让白边文字在地图上更清晰。
4. **属性表筛选**：右键 `cities` 图层 →「打开属性表」，点左上角「按表达式选择要素」（黄色魔方图标），在表达式框输入 `"pop_wan" > 1000` 点确定——人口大于 1000 万的城市（北京、天津）会被高亮选中。想只保留筛选结果导出，右键图层 →「导出」→「另存为要素为」，勾选「仅保存选中的要素」即可。

**第二步：用处理工具箱做缓冲区与裁剪（避开经典坐标系大坑）**
**任务**：求「人口大于 1000 万的城市周边 50 公里缓冲区」，并且只保留落在研究区 `aoi` 范围内的部分。

**先看经典翻车现场**：如果你直接在 `EPSG:4326` 图层上运行「缓冲区」，把「距离」填成 `50`，画出来的缓冲区会**覆盖半个地球**！因为在 `4326` 下距离单位是「**度**」，50 度能绕地球大半圈；如果改填 `0.5`（以为代表 50 公里），实际上高纬度 0.5 度经度和 0.5 度纬度的长度也不一样，缓冲区会变成歪斜的椭圆而不是正圆。

**正确步骤（先转米制投影，再做缓冲）**：

1. 打开处理工具箱，搜索「**重投影图层**」（Reproject layer）：
   - 输入图层选 `cities`。
   - 目标 CRS 点击右侧浏览按钮，搜索 **`EPSG:32650`**（WGS84 / UTM zone 50N，中央经线东经 117°，正好穿过京津冀，单位是米，投影变形极小）。选定后点「运行」，生成一个新图层 `Reprojected`。
   - 验证一下：双击新图层看图层属性里的 CRS，确认「单位」写的是「米」（不是「度」）。
2. 把刚才筛选出的「人口大于 1000 万」选中状态同步到新图层：选中 `Reprojected` 图层 → 打开属性表 →「使用空间关系选择」或直接运行「按属性值选择」→ 表达式 `"pop_wan" > 1000`（表达式里的字段会自动随重投影保留）。
3. 搜索并打开「**缓冲区**」（Buffer）工具：
   - 输入图层：`Reprojected`。
   - 距离：`50000`（50 公里 = 50,000 米，**现在单位确定是米了**）。
   - 段数：默认 5（圆边由多少段折线逼近，做分析足够，要求圆滑可填 24）。
   - 合并结果（Dissolve result）：如果勾选，重叠的缓冲区会合并成一块大面；不勾选则每个城市各保留一条缓冲区面。这里先不勾，方便按城市看。点「运行」。
4. **裁剪（Clip）**：先要把研究区 `aoi` 也转到同一坐标系（处理工具箱里再跑一次「重投影图层」，把 `aoi` 也转成 `EPSG:32650`，得到 `Reprojected_2`）。然后搜索并打开「**裁剪**」（Clip）工具：
   - 输入图层：刚才生成的 `缓冲区` 图层。
   - 覆盖图层（Overlay layer）：`Reprojected_2`（裁剪边界）。
   - 点「运行」，超出一级行政区边界的长方形余料就被裁掉了，只剩方框内的圆弧块。
   - **注意区分「裁剪 Clip」和「交集 Intersection」**：裁剪只用裁剪图层的边界切一刀，输出属性只保留输入图层的；交集会把两个图层重叠区域的属性拼在一起，面也会被分割成重叠块。只想切形状用 Clip。

**第三步：导出 GeoJSON / GeoPackage 并正确设置 CRS**
右键处理完的图层 →「导出」→「另存为要素为…」：

- **存成 `.gpkg`（推荐）**：格式选 `GeoPackage`，点「…」选保存路径并给图层命名（比如 `city_buffer_50km`），CRS 可选 `EPSG:4326`（QGIS 导出时会自动帮你重投影回经纬度）。GeoPackage 单文件就能装下这次练习的所有图层，下次直接拖进 QGIS 就行。
- **存成 `.geojson`**：格式选 `GeoJSON`，CRS 设为 **`EPSG:4326`**（尤其准备发给网页前端 MapLibre / Leaflet 用时必须是 4326，不要给前端发 32650 投影坐标）。在高级选项里确认坐标精度 `COORDINATE_PRECISION` 设为 6（6 位小数约 0.1 米精度，文件体积比默认十几位小数小一半）。
- **常见坑**：导出的 GeoJSON 在 QGIS 里看着正常，放到网页地图里全飞到天外——90% 是导出时 CRS 选成了米制投影，前端默认只按 `EPSG:4326` 经纬度解释 GeoJSON。

## GDAL / OGR 命令行入门 {#gdal-ogr}

`ogr2ogr` 转一遍，Shapefile、GeoJSON、GeoPackage、CSV、Excel、GeoParquet、PostGIS 表、Oracle Spatial 表几百种格式互转；`gdalwarp` 和 `gdal_translate` 处理 GeoTIFF、DEM、卫星影像。**QGIS 处理工具箱里 70% 的格式转换和投影按钮，底层调用的其实就是 GDAL/OGR。** 学会命令行，你就能把处理步骤写进脚本定时跑，不用每天开鼠标点界面。

**Windows 安装与免安装环境**
- **方式一（推荐，Windows 本地）**：安装 **OSGeo4W**。从 QGIS 官网或 `osgeo.org` 下载 `osgeo4w-setup.exe`，选「高级安装（Advanced Install）」，搜索并勾选 `gdal`（如果还要 QGIS 就一起勾 `qgis-ltr`）。装完后开始菜单会多出一个 **OSGeo4W Shell** 终端——**所有 GDAL 命令都在这个特定终端里运行**（直接用 Windows 普通 cmd/PowerShell 运行会提示「不是内部或外部命令」，因为环境变量 `PATH` 和 `PROJ_LIB` 是由 OSGeo4W Shell 启动脚本配好的）。如果你之前是用独立安装包装的 QGIS，开始菜单 QGIS 目录下自带的 **OSGeo4W Shell** 或 **QGIS 命令行（OSGeo4W 命令提示符）** 也能直接用。
- **方式二（Docker 免安装）**：本机装了 Docker Desktop，直接在 PowerShell 里运行官方维护的镜像（进入交互容器后 `ogr2ogr`、`gdalinfo` 全部可用）：

```bash
# PowerShell 下挂载当前目录到容器的 /data（这样容器生成的结果文件就保存在你当前文件夹里）
docker run --rm -it -v "${PWD}:/data" ghcr.io/osgeo/gdal:ubuntu-small-latest bash
```

- **方式三（在线体验，仅限无敏感公开数据）**：网上有一些「Online GDAL」或提供 GDAL 环境的在线 Jupyter/终端沙盒，把文件传上去就能试命令。但**涉密、内部、含坐标敏感数据严禁上传到第三方在线网站处理**，日常正式工作还是本地 OSGeo4W Shell 或自己的 Docker 最稳。

下面命令默认在 `D:\gis-lab\data` 目录下执行（PowerShell 用户注意：多行命令换行符是反引号 `` ` `` 而不是 Linux 的 `\`，建议初学时一行写完或复制到 bash 终端）。

**ogrinfo：先看清楚图层再动手**
不要拿到数据就转格式，先用 `ogrinfo` 体检：

```bash
ogrinfo -so -al cities.geojson
```

- `cities.geojson`：输入文件路径。
- `-al`（All Layers）：输出文件里所有图层的信息（GeoPackage 里可能有多个图层）。
- `-so`（Summary Only，只看摘要）：只显示坐标系、范围 `Extent`、要素个数 `Feature Count`、每个属性字段的名字与类型（如 `name: String`、`pop_wan: Integer`），**不把每个点的坐标明细刷满屏幕**。去掉 `-so` 会连每条要素的 WKT 几何和属性值全部打印出来。

重点看输出里的三行：`Feature Count`（是不是预期数量）、`Geometry: Point`（几何类型）、`PROJCRS` / `GEOGCRS` 段里的 `ID["EPSG",4326]`（坐标系对不对）。中文属性如果显示成问号或乱码，在 OSGeo4W Shell 里先执行 `set PGCLIENTENCODING=UTF8` 与 `chcp 65001`（仅影响 Windows 终端显示编码，不是数据坏了）。

**ogr2ogr：格式转换与重投影一把梭**
需求 1：把 `cities.geojson`（EPSG:4326）转成 GeoPackage，同时重投影到 Web Mercator（EPSG:3857），图层名改成 `cities_3857`，几何字段名设为 `geom`：

```bash
ogr2ogr -f GPKG cities_3857.gpkg cities.geojson -nln cities_3857 -t_srs EPSG:3857 -s_srs EPSG:4326 -lco GEOMETRY_NAME=geom -lco SPATIAL_INDEX=YES -overwrite
```

逐个参数拆解：

| 参数 | 含义与注意事项 |
| --- | --- |
| `-f GPKG` | 指定输出格式为 GeoPackage（Format）。常用格式名：`GeoJSON`（注意大小写规范为 `GeoJSON`）、`ESRI Shapefile`、`GPKG`、`PostgreSQL`。忘了 `-f` 时 GDAL 会按输出文件后缀猜测 |
| `cities_3857.gpkg` 与 `cities.geojson` | **位置参数顺序固定是：目标文件在前，源文件在后！** 新手最常把顺序写反，结果报错或把源文件覆盖掉（配合 `-overwrite` 更危险） |
| `-nln cities_3857` | `-nln` = New LaYeR Name，指定输出图层名称。写进 GeoPackage 或数据库时很有用（例如导入 PostGIS 时指定表名 `-nln poi`） |
| `-t_srs EPSG:3857` | `-t_srs` = Target Spatial Reference System，**目标坐标系**，会做真正的坐标换算（重投影） |
| `-s_srs EPSG:4326` | `-s_srs` = Source SRS，**声明源数据的坐标系**。源文件 `.prj` 丢失或 GeoJSON 坐标不是 4326 而你明知真实坐标系时才用它纠正；源数据本身已带正确 CRS 时不必加，否则会导致二次投影错位 |
| `-lco KEY=VALUE` | Layer Creation Option（图层创建选项）。例如 `GEOMETRY_NAME=geom` 把数据库里的几何列命名为 `geom`；`SPATIAL_INDEX=YES` 顺手建好空间索引；导出 GeoJSON 时可加 `-lco RFC7946=YES` 保证完全符合 RFC 7946 标准 |
| `-overwrite` | 如果目标文件或目标图层已存在，先删掉旧的再写入。**不加它遇到同名会报错退出**；加了就要确认路径别写错 |
| 其他常用参数 | `-where "pop_wan > 1000"` 只导符合条件的要素；`-t_srs` 之外还可加 `-simplify 0.0001` 简化几何（**单位随源/目标 CRS 变化**） |

需求 2：转成前端直接用的 GeoJSON（注意格式名是 `GeoJSON`，建议加 `-lco RFC7946=YES`）：

```bash
ogr2ogr -f GeoJSON -lco RFC7946=YES -t_srs EPSG:4326 out_cities.geojson cities_3857.gpkg -overwrite
```

需求 3：直接把 GeoJSON 导入 PostGIS 数据库（后面 PostGIS 环境起好后即可运行）：

```bash
ogr2ogr -f PostgreSQL PG:"host=127.0.0.1 port=5432 dbname=gislab user=gisuser password=gis123456" cities.geojson -nln ogr_city -nlt POINT -lco GEOMETRY_NAME=geom -t_srs EPSG:4326 -overwrite
```

其中 `-nlt POINT` 强制指定几何类型为 Point（`-nlt PROMOTE_TO_MULTI` 在多部件混合数据时也很有用，避免「MultiPolygon 插进 Polygon 表报错」）。

**gdalinfo、gdalwarp、gdal_translate：处理栅格与影像**
**1. gdalinfo 查看栅格元信息**：

```bash
gdalinfo -stats dem.tif
```

重点看这几项：`Driver`（格式，如 GeoTIFF）、`Size is 1200, 1100`（宽 1200 像素、高 1100 像素）、`Coordinate System is:`（坐标系 EPSG 码）、`Origin`（左上角原点坐标）、`Pixel Size = (30.0,-30.0)`（**像素大小即分辨率，注意 Y 是负数，因为图像行号从上往下走，而坐标 Y 往北是正方向**，高程一格 30 米宽 × 30 米高）、`Band 1` 里的 `NoData Value=-9999`（无效值标记，-9999 代表「这里没有数据」，不是海拔负 9999 米！算平均海拔前必须排除 NoData）和 `Overviews`（有没有金字塔缩略层）。

**2. gdalwarp：重投影 + 矢量裁剪栅格**（例如把 30 米 DEM 投影到 EPSG:4326，并用上面的 `aoi.geojson` 裁出研究区地形）：

```bash
gdalwarp -t_srs EPSG:4326 -tr 0.0003 0.0003 -r bilinear -cutline aoi.geojson -crop_to_cutline -dstnodata -9999 -of GTiff dem.tif dem_aoi_4326.tif -overwrite
```

参数解释：

- `-t_srs EPSG:4326`：目标坐标系。**千万注意 `-tr` 分辨率的单位跟着 `-t_srs` 走**：转成 4326 后 `-tr` 单位就是「度」了！这里 `0.0003` 度约等于地面 `0.0003 × 111 km ≈ 33` 米；如果你习惯性填 `-tr 30 30` 还指定了 `EPSG:4326`，会生成一张只有 0.0000 几个像素的废图（或者提示输出尺寸为 0）。而转 `EPSG:3857` 时填 `30 30` 就是投影米。
- `-r bilinear`：重采样算法。重投影像素中心对不齐时需要插值：连续物理量（高程、温度）用 `bilinear`（双线性）或 `cubic`，分类数据（土地利用类型编号 1=耕地、2=林地）**必须用默认 `near`（最邻近）**，否则会把 1 和 2 平均成 1.5「耕地林地混合体」。
- `-cutline aoi.geojson`：用矢量边界去裁剪栅格；`-crop_to_cutline` 让输出栅格的外接矩形紧贴裁剪边界，而不是保留原影像的大矩形黑边。
- `-dstnodata -9999`：把裁剪线外被挖空区域的像素值设为 `-9999`（NoData），在 QGIS 里才不会显示一圈黑框或 0 值高程。

**3. gdal_translate 格式转换与生成 COG**：

```bash
gdal_translate -of GTiff -co TILED=YES -co COMPRESS=DEFLATE dem_aoi_4326.tif dem_tiled.tif
gdal_translate -of COG -co COMPRESS=DEFLATE -co BLOCKSIZE=512 dem_aoi_4326.tif dem_cog.tif
```

- `-of GTiff`：输出普通 GeoTIFF（TILED=YES 改为内部按块存储便于局部读取；`-co` 是 CreateOption 创建参数）。
- `-of COG`：直接输出云优化 GeoTIFF。COG 驱动在生成文件时会**自动按合适策略构建内部金字塔概况（Overviews）**（例如缩小 2、4、8、16 倍的缩略图），压缩方式 `COMPRESS=DEFLATE` 是无损压缩。
- **为什么一定要配 Overviews（概况金字塔）？** 一张 50000×50000 像素的原始影像，如果你缩到全球尺度浏览，屏幕上只显示 1000×800 个像素。如果没有 Overviews，软件为了画这 80 万个像素，得从硬盘把 25 亿个原始像素全读出来再算平均——又慢又卡。有了金字塔，软件直接读取预先算好的 1/16 缩略层，浏览速度提升几个数量级。如果手里是老 GeoTIFF 想补建金字塔，单独运行 `gdaladdo -r average dem_tiled.tif 2 4 8 16` 即可（高程/影像用平均值 `average`，分类土地利用用 `nearest`）。转完用 `gdalinfo dem_cog.tif` 确认输出里有 `Overviews` 字段。

想深入更多 GDAL 参数（如 `-tr` 仿射六参数细节、坐标轴顺序 `always_xy`、MVT 切片），参考进阶笔记 [GIS 工具链：QGIS、GDAL、GeoServer 与 PostGIS](/gis/tools-data#qgis-gdal) 与 [经纬度与平面坐标转换](/gis/fundamentals#coord-convert)。

## Docker 一键启动 PostGIS 环境 {#postgis-start}

PostGIS 不是一个独立软件，而是装在 **PostgreSQL 数据库里的空间扩展插件**——装上它，普通关系数据库立刻就能存点线面几何、建空间索引、跑 `ST_Distance` 空间分析。

**一行命令启动（带持久化卷）**
确保本机已安装并启动 Docker Desktop（Windows 任务栏右下角小鲸鱼图标在转），在 PowerShell 或终端执行：

```bash
docker run -d --name postgis-lab -e POSTGRES_USER=gisuser -e POSTGRES_PASSWORD=gis123456 -e POSTGRES_DB=gislab -p 5432:5432 -v pgdata-lab:/var/lib/postgresql/data postgis/postgis:16-3.4
```

参数说明：

- `-d`：后台运行（detached）。
- `--name postgis-lab`：容器名字叫 `postgis-lab`，以后停启用 `docker stop postgis-lab` 和 `docker start postgis-lab` 即可，**数据还在**。
- `-e POSTGRES_USER / POSTGRES_PASSWORD / POSTGRES_DB`：超级用户名、密码、初始化时自动创建的业务数据库名（PostGIS 镜像默认只在指定的 `POSTGRES_DB` 库里帮你启用好了 PostGIS 扩展；如果你自己新建了别的库，需要到新库里手动执行 `CREATE EXTENSION postgis;`）。
- `-p 5432:5432`：冒号左边是**你电脑本机的端口**，右边是**容器内部的端口**。只改冒号左边的，比如本机 5432 被本地装的 PostgreSQL 占了，就改成 `-p 5433:5432`，之后连接时填端口 5433。
- `-v pgdata-lab:/var/lib/postgresql/data`：把数据库数据文件存到名为 `pgdata-lab` 的 **Docker 命名数据卷**里。这样即使你删了容器重新 `docker run` 再挂这个卷，之前建的表和数据也**不会丢**！（如果裸跑不加 `-v`，容器一删数据全没。）
- 镜像版本说明：`postgis/postgis:16-3.4` 代表 **PostgreSQL 16 + PostGIS 3.4**。当前 PostGIS 最新稳定线已有更新版本（如 3.5/3.6），初学选 16-3.4 最成熟，网上教程兼容性最好。

**连接与验证（psql 或 DBeaver）**
**用命令行 psql 连**（在 Docker 里直接执行最省事，不用本机装 PostgreSQL 客户端）：

```bash
docker exec -it postgis-lab psql -U gisuser -d gislab
```

进入 `gislab=#` 提示符后执行下面两句验证：

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
SELECT PostGIS_Version();
```

看到返回类似一行 `3.4.0 c19ce56 | GEOS: 3.12... | PROJ: 8...`（具体小版本号随镜像构建略有差异），就说明空间引擎就绪了。退出 psql 输入 `\q` 回车。

**用图形界面 DBeaver 连**：下载社区免费版 DBeaver，新建连接选 `PostgreSQL`，填主机 `127.0.0.1`（**不要用 `localhost` 的 IPv6 解析问题折腾自己，写 `127.0.0.1` 更稳**）、端口 `5432`、数据库 `gislab`、用户名 `gisuser`、密码 `gis123456`。首次连接会提示下载 PostgreSQL 驱动，点下载即可。连上后在左侧数据库列表双击 `gislab` 激活，打开 SQL 编辑器（`Ctrl+]` 或菜单 SQL → 新建 SQL 编辑器）执行上面的验证 SQL。

**连不上时排查 Checklist**：

1. `docker ps` 看看 `postgis-lab` 状态是不是 `Up`？如果刚创建 3 秒内就连，镜像还在初始化数据库目录，等 5~10 秒再试。
2. 如果 `docker ps` 里没有，`docker ps -a` 找状态 `Exited` 的它，执行 `docker logs postgis-lab` 看日志。最常见报错是 `port is already allocated`——说明 5432 被占了，删掉容器（`docker rm -f postgis-lab`）换 `-p 5433:5432` 重跑。
3. DBeaver 报 `FATAL: password authentication failed`：检查密码是不是改过小写/大写；如果是改了 `docker run` 的 `-e POSTGRES_PASSWORD` 重新跑但**沿用了旧的 `pgdata-lab` 卷**，密码还是第一次初始化卷时的旧密码（环境变量只在空数据卷第一次初始化时生效）！要么用旧密码，要么删掉旧卷 `docker volume rm pgdata-lab`（会清空数据，确认卷里没重要东西再删）。
4. Windows 防火墙/代理软件拦截：临时关掉系统代理再连 `127.0.0.1`。

## PostGIS 入门到能写业务 SQL {#postgis-sql}

以下 SQL 全部在 DBeaver 或 `psql` 的 `gislab` 库里直接执行。

**建表、插数据与两种坐标构造方式**
建一张城市 POI 点表，**几何列定义里写死类型 Point 与 SRID 4326**（SRID 即 Spatial Reference ID，就是 4326 这种空间参考编号）：

```sql
CREATE TABLE poi (
  id serial PRIMARY KEY,
  name text NOT NULL,
  city text,
  geom geometry(Point, 4326) NOT NULL
);
```

插入数据有两种标准写法，**坐标顺序都是先经度、后纬度**：

```sql
-- 写法一：WKT 文本转几何（适合从文本、日志里读坐标）
-- 注意 SRID 写在函数第二个参数里
INSERT INTO poi (name, city, geom) VALUES
  ('天安门广场', '北京', ST_GeomFromText('POINT(116.3974 39.9087)', 4326));

-- 写法二：数值构造再设 SRID（适合从程序变量、CSV 数字列构造，性能更好）
INSERT INTO poi (name, city, geom) VALUES
  ('北京西站', '北京', ST_SetSRID(ST_MakePoint(116.3220, 39.8949), 4326)),
  ('王府井步行街', '北京', ST_SetSRID(ST_MakePoint(116.4118, 39.9136), 4326)),
  ('朝阳大悦城', '北京', ST_SetSRID(ST_MakePoint(116.5180, 39.9235), 4326)),
  ('五道口购物中心', '北京', ST_SetSRID(ST_MakePoint(116.3358, 39.9925), 4326)),
  ('中关村广场', '北京', ST_SetSRID(ST_MakePoint(116.3105, 39.9830), 4326)),
  ('天津之眼摩天轮', '天津', ST_SetSRID(ST_MakePoint(117.1809, 39.1534), 4326));
```

两条铁律再强调一遍：
1. `ST_MakePoint(x, y)` 第一个参数是 **x = 经度**，第二个是 **y = 纬度**。
2. `ST_SetSRID(geom, 4326)` **只贴标签，不改坐标数值**！如果 geom 本身是米制投影坐标（比如 `12958000, 4825000`），用 `ST_SetSRID` 改成 4326 只是谎称它是经纬度，点还是错的。真正改变坐标数值用 **`ST_Transform(geom, 目标SRID)`**。同样地，如果 `ST_MakePoint` 建出来的是 SRID 0（没有坐标系标签）的几何，插进 `geometry(Point, 4326)` 列前也必须先 `ST_SetSRID(..., 4326)`。

**按距离找最近 N 个点：KNN 与精确米制距离**
需求：给定「北京南站」（经纬度 `116.3789, 39.8652`），找出离它最近的 3 个 POI，返回真实距离（米）。

思路：先用 KNN 操作符 `<->` 借助索引快速捞出最近的 3 个，再用 `ST_DistanceSphere` 算精确球面距离（米）返回展示：

```sql
WITH ref AS (
  SELECT ST_SetSRID(ST_MakePoint(116.3789, 39.8652), 4326) AS geom
)
SELECT
  p.name,
  p.city,
  ROUND(ST_DistanceSphere(p.geom, ref.geom)::numeric, 1) AS dist_m
FROM poi p, ref
ORDER BY p.geom <-> ref.geom
LIMIT 3;
```

- `<->` 是 **KNN（K 近邻）距离操作符**。普通 `ORDER BY ST_Distance(...)` 会对每一行都算一遍复杂几何距离再排序（索引帮不上排序忙），而 `ORDER BY geom <-> 目标点` 能让数据库用 **GiST 索引按从近到远的顺序直接吐出点**，遇到 `LIMIT 3` 找到 3 个就提前收工，几百万行的表查询也能毫秒返回。
- **KNN `<->` 的坑**：在 `geometry(4326)` 上 `<->` 默认比较的是**经纬度数值的平面距离**（经度方向和纬度方向没按纬度折算），北京附近小范围粗排基本没问题；跨越大纬度差或要求严格米制近邻时，用 `geography` 列的 `<->`（例如 `p.geom::geography <-> ref.geom::geography`，`geography` 的 `<->` 在支持 spheroid 模式的 PostGIS 3.x 上按球面距离计算并走 geography GiST 索引），或者如上面对候选算完精确 `ST_DistanceSphere` 后再做外层排序兜底。
- `ST_DistanceSphere` 按球面算最短距离，单位米，简单直接；也可以用 `ST_Distance(p.geom::geography, ref.geom::geography)` 按椭球面精确计算。

**范围查询三兄弟：ST_Contains、ST_Intersects、ST_DWithin**
假设我们有一个多边形图层 `district`（面图层，字段 `geom`），来分清最常用的三个空间谓词：

| 函数 | 判断的几何关系 | 直观例子 |
| --- | --- | --- |
| `ST_Intersects(a, b)` | 两个几何只要有任何公共点（包括边界贴一下、相交、包含）就为 true | 查询「凡与本研究区边线有接触或落在区内的点」；最宽松 |
| `ST_Contains(a, b)` | `a` **完整包住** `b`（注意参数顺序！） | `ST_Contains(district.geom, poi.geom)`：找出落在行政区里面的 POI；边界上的点默认不算严格包含，业务上「在边界也算」用 `ST_Covers` 或 `ST_Intersects` |
| `ST_DWithin(a, b, distance)` | `a` 和 `b` 的距离是否**不超过** distance | 「离地铁口 3 公里以内的所有小区」；参数单位与 SRID 一致：`geometry` 是坐标单位，`geography` 是**米** |

**为什么 `ST_DWithin` 走索引比 `ST_Distance(geom, ref) < 3000` 快得多？**
建索引后可运行下面这条查看执行计划（慢写法 `ST_Distance(geom, ref) < 0.03` 则没有这个外扩框条件）：

```sql
-- 对比：ST_Distance(geom, ref) < 0.03 是对每行算距离后过滤（慢，难走索引）
-- 而 ST_DWithin(geom, ref, 0.03) 会把 ref 外扩一个矩形框先走 GiST 索引粗筛（快）：
EXPLAIN (COSTS OFF) SELECT * FROM poi
WHERE ST_DWithin(geom, ST_SetSRID(ST_MakePoint(116.3789, 39.8652), 4326), 0.03);
-- 执行计划里能看到 Bitmap Index Scan / Index Scan（条件含 geom && ...），说明索引生效
```

`ST_DWithin` 能直接调用 `&&` 外包矩形相交索引（扩大矩形半径即可把 3 公里邻域包进一个方形搜索框），走索引先砍掉 99% 不相干的点；而 `ST_Distance(...) < d` 函数包裹列的写法让 PostgreSQL 无法直接按距离做矩形索引定位，退化成逐行算距离（除非额外建了函数表达式索引）。

**做「半径 3 公里」这类业务查询最稳的标准写法**（直接以米为单位，不手工把米换算成经纬度度数，`geography` 单位就是米，且 `ST_DWithin` 自动走 geography 的 GiST 索引）：

```sql
SELECT name, city FROM poi
WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(116.3789, 39.8652), 4326)::geography, 3000);
```

`geom::geography` 是把 `geometry` 类型显式转换成 `geography` 类型（前提是坐标数值确实是经纬度）。`geography` 上的 `ST_DWithin` 同样走 GiST 索引，而且单位直接就是米，彻底避开「0.03 度到底是 2.5 公里还是 3.3 公里」的换算问题。范围大到跨全球时不建议套大缓冲区几何去查（跨 180° 经线会切坏面），直接用上面 `geography` 版 `ST_DWithin`。

**坐标转换、GiST 空间索引与 EXPLAIN ANALYZE 验证**
**1. 用 `ST_Transform` 做坐标转换与米制面积计算**：`ST_Area` 对经纬度直接算单位是「度²」。对比同一个 0.01°×0.01° 小方格（约 856 米 × 1112 米，约 95 万平方米）的两种面积结果：

```sql
SELECT ST_Area(geom) AS wrong_deg2, -- 约 0.0001，单位是「度²」
       ST_Area(ST_Transform(geom, 32650)) AS proj_m2, -- UTM 50N 米制投影平面面积，约 9.4e5 平方米
       ST_Area(geom::geography) AS sphere_m2 -- geography 椭球面面积，约 9.5e5 平方米
FROM (
  SELECT ST_GeomFromText('POLYGON((116.38 39.90, 116.39 39.90, 116.39 39.91, 116.38 39.91, 116.38 39.90))', 4326) AS geom
) t;
```

这里 `ST_Transform(geom, 32650)` 是真正把坐标数值重投影到 UTM 50N 带（中央经线 117°E），算出来的 `area` 单位就是平方米。日常小范围业务直接用更省心的 `geom::geography` 即可。

**2. 建 GiST 空间索引并用 EXPLAIN ANALYZE 验证**：

```sql
-- 对几何列创建 GiST 索引（索引名自定义，表数据量大时创建会稍等几秒）
CREATE INDEX IF NOT EXISTS idx_poi_geom ON poi USING GIST (geom);

-- 写完大批量数据后顺手刷新统计信息，帮助优化器选对执行计划
ANALYZE poi;
```

执行下面这句看执行计划（注意 SQL 末尾要执行，不是只写在文本里）：

```sql
EXPLAIN ANALYZE
SELECT id, name FROM poi
WHERE ST_Intersects(
  geom,
  ST_GeomFromText('POLYGON((116.30 39.85, 116.45 39.85, 116.45 40.00, 116.30 40.00, 116.30 39.85))', 4326)
);
```

看输出顶部的节点名：

- 出现 `Index Scan using idx_poi_geom on poi` 或 `Bitmap Heap Scan on poi`（下面子节点带 `Bitmap Index Scan on idx_poi_geom`）——**说明空间索引被用上了**。小表或查询条件命中表内一半以上数据时，优化器认为顺序扫一遍全表反而比回表跳读便宜，所以**出现 `Bitmap Heap Scan`（位图堆扫描，批量收集索引命中的磁盘页再一次读表）或甚至小表走 `Seq Scan` 都是完全正常且正确的，不要死记「必须只走 Index Scan」**。
- 如果数据量大（比如 100 万行）且查询范围很小（只命中几十条）却依然 `Seq Scan`：先检查两边 SRID 是否一致（`WHERE` 条件里如果为了对齐硬套了 `ST_Transform(geom, ...)`，列上的普通索引就失效了，应把常量点转换一次，不要转换列）；再检查是否开启了索引并执行了 `ANALYZE poi;`。学习阶段想强制看一眼索引效果，可在当前会话临时执行 `SET enable_seqscan = off;`（**仅限本地调试，线上代码千万别写**）。

**从 CSV 导入经纬度生成几何**
假设手头有个 `stores.csv`，第一行表头为 `name,city,lon,lat`（坐标列是数字）：

```csv
name,city,lon,lat
星巴克望京店,北京,116.4812,39.9967
喜茶三里屯店,北京,116.4540,39.9370
```

最稳妥的导入方式是**先导进临时文本表，再用 SQL 转换入库**（可以避免 CSV 里有空行、脏字符串直接把几何插入搞崩）：

```sql
CREATE TEMP TABLE stage_store (name text, city text, lon text, lat text);

-- psql 本地客户端可用 \copy 从本机路径导入；DBeaver 里可用界面「导入数据」选 CSV 导入到临时表
-- 在 psql 里执行（注意路径反斜杠或正斜杠，编码确保 UTF-8）：
-- \copy stage_store FROM 'D:/gis-lab/data/stores.csv' WITH (FORMAT csv, HEADER true, ENCODING 'UTF8')

INSERT INTO poi (name, city, geom)
SELECT
  name,
  city,
  ST_SetSRID(ST_MakePoint(lon::double precision, lat::double precision), 4326)
FROM stage_store
WHERE lon ~ '^[0-9.+-]+$' AND lat ~ '^[0-9.+-]+$'; -- 正则过滤非纯数字的脏行，防止强转报错

DROP TABLE stage_store;
```

在 DBeaver 里更简单：右键数据库连接 →「工具」→「数据传输（Data transfer）」→ 选 CSV 文件 → 导入到一张新建的暂存表 → 再执行上面的 `INSERT INTO ... SELECT ...`。

**用 ST_AsGeoJSON 输出标准 FeatureCollection 给前端**
很多接口只需要直接吐出前端地图能 `fetch().json()` 的 GeoJSON，不必在 Java/Node 代码里手拼 JSON：

```sql
SELECT jsonb_build_object(
  'type', 'FeatureCollection',
  'features', COALESCE(jsonb_agg(ST_AsGeoJSON(t)::jsonb), '[]'::jsonb)
) AS geojson
FROM (
  SELECT id, name, city, geom FROM poi
  WHERE ST_DWithin(geom::geography, ST_SetSRID(ST_MakePoint(116.3789, 39.8652), 4326)::geography, 15000)
) t;
```

解析这段 SQL 的设计点（也是最容易踩的坑）：

1. **`ST_AsGeoJSON(t)` 传的是整行记录 `t`（表别名）**，而不只是 `ST_AsGeoJSON(t.geom)`。传整行记录时，PostGIS 会自动生成标准的 `Feature` 结构：`{"type":"Feature","geometry":{...},"properties":{"id":1,"name":"...","city":"..."}}`——**除了 geom 之外的列自动进 `properties`**。如果你只传 `t.geom`，返回的只是光秃秃的 `{"type":"Point","coordinates":[...]}`，没有 properties。
2. **外层必须自己包 `FeatureCollection`**：新手常直接 `SELECT ST_AsGeoJSON(geom) FROM poi` 得到 10 行独立的 Feature，前端加载一个 GeoJSON 只能认一个对象，不认 10 行裸 JSON。用 `jsonb_build_object('type', 'FeatureCollection', 'features', ...)` 把它们组装进 `features` 数组。
3. **`COALESCE(..., '[]'::jsonb)` 防空结果变 NULL**：如果半径内一个点都没有，`jsonb_agg` 会返回 SQL `NULL`，导致整个 `features` 字段变成 `null`，前端 `forEach` 遍历直接报错。`COALESCE` 保证空结果输出 `"features": []`。
4. **坐标顺序**：`ST_AsGeoJSON` 输出的 `coordinates` 严格按几何内部存储顺序 `[x, y]`，即 `[lon, lat]`，不用自己调换；但前提是源几何本来就是 `4326` 经纬度。如果你的表存的是 `3857` 投影坐标，导出前用 `ST_AsGeoJSON(ST_Transform(geom, 4326))` 转换——注意此时在子查询里要做成 `ST_Transform(geom, 4326) AS geom` 后再交给 `ST_AsGeoJSON(t)`。

想继续进阶空间数据库（`ST_Subdivide` 切超大面、BRIN 索引、pgRouting 路网等时圈、PostGIS 直出 MVT 矢量瓦片），接着看 [PostGIS 空间查询与空间索引](/gis/tools-data#postgis) 与 [空间数据库与 WebGIS 空间分析进阶](/gis/postgis-spatial-analysis#index-selection)。

## 发布地图服务：GeoServer 入门 {#geoserver}

当你的矢量数据有几百万行，或者前端需要标准 WMS 专题图、WMTS/XYZ 预切片底图时，光导静态 GeoJSON 就不够用了，需要一台 GIS 地图服务器。**GeoServer** 是 Java 写的开源 GIS 服务器，地位相当于「地图界最通用的 Tomcat 服务发布器」。

**Docker 启动 GeoServer 与工作区、数据源概念**
```bash
docker run -d --name geoserver -p 8080:8080 -e GEOSERVER_ADMIN_USER=admin -e GEOSERVER_ADMIN_PASSWORD=GeoServer@123 -v geoserver-data:/opt/geoserver_data docker.osgeo.org/geoserver:2.28.2
```

镜像下载并启动后等 30~60 秒（可执行 `docker logs -f geoserver` 看到 `Server startup in ...` 即就绪），浏览器打开 `http://localhost:8080/geoserver`，右上角点「登录」，用上面环境变量设置的 `admin` / `GeoServer@123` 登录（官方镜像默认账号也常为 `admin` / `geoserver`，若环境变量未生效可用默认密码登入后第一件事改密码）。

左侧菜单会出现三个高频概念，按层级关系理解：

1. **工作区（Workspace）**：就是一个命名空间（相当于数据库里的 schema 或项目分组）。比如建一个叫 `gislab` 的工作区，设置 URI 为 `http://localhost:8080/geoserver/gislab`（URI 只是唯一标识字符串，不要求能在公网打开），并勾选为「默认工作区」。之后 `gislab` 下的图层访问时都会带前缀 `gislab:poi`。
2. **数据存储（DataStore，图层存储仓库）**：告诉 GeoServer「数据放在哪里」。点左侧「存储仓库（Stores）」→「添加新的存储仓库」→ 选 **PostGIS**：
   - 工作区选 `gislab`。
   - 数据源名称填 `postgis_lab`，数据库填 `gislab`。
   - **主机（host）最容易填错**：如果 GeoServer 在 Docker 容器里，而 PostGIS 也在 Docker 里（甚至同一个 `postgis-lab` 容器），**不能填 `localhost`**！在容器里 `localhost` 指的是 GeoServer 自己。简单解法：host 填 `host.docker.internal`（Docker Desktop 在 Windows/Mac 上提供的特殊域名，指向你的宿主机本机），端口 `5432`，连接的就是映射到本机的 PostGIS。更正规的做法是把两个容器放进同一个 Docker 网络（`docker network create gis-net` 建网，两边都加 `--network gis-net`，然后 host 直接填容器名 `postgis-lab`），速度更快还不受宿主机端口映射影响。
   - 用户名 `gisuser`、密码 `gis123456`，点「保存」。下方会列出数据库里的表。
3. **图层发布（Layer）**：点「图层」→「添加新的资源」，选择上一步的存储 `gislab:postgis_lab`，找到 `poi` 表点「发布」：
   - **坐标参考系（CRS）**：源空间参考系会自动显示 `EPSG:4326`；「声明的 SRS」确认也是 `EPSG:4326`。
   - 点「从数据中计算」和「从 SRS 界限中计算」按钮，把经纬度范围自动填进去（**不填边界会导致预览地图定位不到数据或空白**）。
   - 点「保存」。点击顶部「Layer Preview（图层预览）」找到 `gislab:poi` 点 Common Formats 里的 `OpenLayers` 链接，就能看到一张交互预览图，所有 POI 点按默认圆点样式画了出来。

**找 WMS GetMap 与 WMTS / XYZ 瓦片 URL**
在「图层预览」页面点击任意图层右侧的 `GeoServer` 或图层链接到图层详情，或直接在「图层」列表点图层名打开编辑页，切换到 **「发布」（Publishing）** 选项卡往下翻，就能看到 GeoServer 自动生成的 WMS / WMTS 请求示例。

**1. WMS GetMap（动态画一张图片）**，最小可用 URL 模板如下（可直接粘进浏览器看一张 PNG 图）：

```text
http://localhost:8080/geoserver/wms?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&LAYERS=gislab:poi&STYLES=&SRS=EPSG:4326&BBOX=115.0,37.0,119.0,41.0&WIDTH=800&HEIGHT=800&FORMAT=image/png&TRANSPARENT=true
```

参数意思：`BBOX=最小经度,最小纬度,最大经度,最大纬度`（注意这里 1.1.1 版本 EPSG:4326 经度在前，**GeoServer 配 WMS 1.3.0 时 EPSG:4326 官方轴顺序会变成纬度在前 `lat,lon`**，新手遇到 WMS 1.3.0 图跑南半球去了，换成 `VERSION=1.1.1` 即可规避）、`WIDTH/HEIGHT` 图片像素宽高。前端 MapLibre / OpenLayers 里配 WMS 时库会自动根据屏幕视野帮你算 BBOX 和宽高拼 URL。

**2. XYZ 瓦片 URL（GeoServer 内置 GeoWebCache 缓存瓦片，加载比 WMS 快得多）**：

GeoServer 自带 GeoWebCache（GWC）瓦片缓存，它的内置默认 EPSG:900913（等同于 EPSG:3857）网格 TMS 地址模板是：

```text
http://localhost:8080/geoserver/gwc/service/tms/1.0.0/gislab:poi@EPSG:900913@png/{z}/{x}/{y}.png
```

注意最后这个 URL 虽然长得像 XYZ，**但 GeoServer GWC 的这个 TMS 端点默认 Y 是从南到北递增的（TMS 规范）**，直接填进 MapLibre 会上下颠倒！在 MapLibre / Leaflet 里使用它时：

- Leaflet 需设置 `tms: true`；
- 或者在 MapLibre 里不使用这个 TMS 地址，而使用 GWC 的 **WMTS KVP / RESTful 接口**（WMTS 规范本身就是从上到下 Y 递增，与 XYZ 一致），地址例如：
  `http://localhost:8080/geoserver/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=gislab:poi&STYLE=&TILEMATRIXSET=EPSG:900913&TILEMATRIX=EPSG:900913:{z}&TILEROW={y}&TILECOL={x}&FORMAT=image/png`
  （部分 GeoServer 版本瓦片矩阵集名显示为 `EPSG:900913` 或 `EPSG:3857`，去 `http://localhost:8080/geoserver/wmts?SERVICE=WMTS&REQUEST=GetCapabilities` 返回的 XML 里搜 `<TileMatrixSet>` 就能确认本机准确名称）。

**3. WFS 取矢量要素**（前端想要 GeoJSON 直接查 WFS）：

```text
http://localhost:8080/geoserver/wfs?service=WFS&version=2.0.0&request=GetFeature&typeName=gislab:poi&outputFormat=application/json&count=100
```

`outputFormat=application/json` 让 WFS 直接返回 GeoJSON（若老版本不认这个格式名，可写 `outputFormat=json`）。

**GeoServer 跨域 CORS 问题与 web.xml 开启方法**
把上面的 GeoJSON / WMS 地址拿到本地前端（比如 `http://localhost:5173`）里 `fetch` 时，浏览器控制台大概率报红：

```text
Access to fetch at 'http://localhost:8080/...' from origin 'http://localhost:5173' has been blocked by CORS policy: No 'Access-Control-Allow-Origin' header is present...
```

**注意**：这不是 GeoServer 挂了，也不是代码写错了，而是**浏览器的同源安全策略**——前端网页在 5173 端口，接口在 8080 端口，服务器没在响应头里明确说「我允许 5173 跨域访问我」，浏览器就拦截响应不给 JS 读。

**最省事的方法（官方 Docker 镜像）**：官方镜像启动脚本原生支持环境变量 `CORS_ENABLED=true`，启动时会自动改写容器内的 Tomcat `web.xml` 开启 CORS！所以如果是新建容器，直接加环境变量即可：

```bash
docker run -d --name geoserver -p 8080:8080 -e GEOSERVER_ADMIN_USER=admin -e GEOSERVER_ADMIN_PASSWORD=GeoServer@123 -e CORS_ENABLED=true -e CORS_ALLOWED_ORIGINS="*" -e CORS_ALLOW_CREDENTIALS=false -v geoserver-data:/opt/geoserver_data docker.osgeo.org/geoserver:2.28.2
```

对于已经运行或不是官方脚本启动的 GeoServer，也可以手动取消 `web.xml` 里的 CORS 注释：

手动修改步骤（适用于独立二进制包、WAR 包或自定义 Tomcat/Jetty 部署）：

1. 进入 GeoServer 的 **全局 `web.xml`** 文件（注意路径是全局 Web 应用配置，不是某一个数据目录）：
   - 独立二进制包解压安装：`geoserver-2.xx.x/webapps/geoserver/WEB-INF/web.xml`。
   - Docker 官方镜像：进入容器修改 `/usr/local/tomcat/webapps/geoserver/WEB-INF/web.xml`（官方 Docker 镜像基于 Tomcat，挂载数据卷 `/opt/geoserver_data` 只持久化图层配置，不持久化 `web.xml`，因此**改完 web.xml 重建容器会还原**；官方镜像用上面的 `CORS_ENABLED=true` 最省心）。
2. 打开 `web.xml`，搜索关键字 `CORS` 或 `cross-origin`（GeoServer 官方默认在 `web.xml` 里**预置了一段被 XML 注释 `<!-- ... -->` 包起来的 CORS 过滤器配置**）。找到这两段被注释的代码，**把最外层的注释标记删掉（取消注释）**：
   - `<filter>` 块：里面引用 `org.apache.catalina.filters.CorsFilter`（新版 GeoServer 内置 Jetty 时类名为 `org.eclipse.jetty.servlets.CrossOriginFilter`，保持文件里原来自带的类名不要手改），初始化参数 `cors.allowed.origins` 默认是 `*`（允许所有来源，本地学习最省事；生产环境改成你的正式域名 `https://map.example.com`），`cors.allowed.methods` 包含 `GET,POST,PUT,DELETE,HEAD,OPTIONS`。
   - `<filter-mapping>` 块：`filter-name` 与上面一致，`url-pattern` 为 `/*`。
3. 保存文件，重启 GeoServer（Docker 下执行 `docker restart geoserver`）。
4. 用浏览器或 curl 带请求头验证：`curl -I -H "Origin: http://localhost:5173" "http://localhost:8080/geoserver/wfs?service=WFS&request=GetCapabilities"`，返回头里看到 `Access-Control-Allow-Origin` 就说明成功了。
5. 补充：如果外层还套了 Nginx 反向代理，且 Nginx 配了跨域头，要避免 GeoServer 和 Nginx **同时加 `Access-Control-Allow-Origin: *`**（响应里出现两个同名头浏览器一样报错），只在其中一层加即可。

**什么时候用 Martin / pg_tileserv 替代 GeoServer**
GeoServer 功能全面（WMS 制图、复杂 SLD 样式、权限管理、栅格发布），但它「重」，发布数据要先建图层、配样式、清缓存。如果你的需求非常聚焦——**「我数据库里有一张 PostGIS 矢量表，想让前端 MapLibre 直接像吃瓦片一样吃 MVT（Mapbox Vector Tile）矢量切片，图层样式完全由前端自己控制」**——用 **Martin**（Rust 编写，极轻量高性能）或 **pg_tileserv**（Go 编写）更合适：

- 它们直接连 PostgreSQL 数据库连接串，**自动扫描所有含空间几何的表**生成 MVT 切片接口，URL 形如 `http://localhost:3000/poi/{z}/{x}/{y}`（MVT 扩展名可带可不带，Content-Type 是 `application/x-protobuf`）。
- 前端 MapLibre 加一个 `type: 'vector'` 数据源指向它，再写 `fill` / `circle` 图层样式就能直接渲染数据库实时矢量，表数据一改地图刷新就变，不需要预生成瓦片。
- 一句话选型：**要标准 OGC WMS 出图、复杂制图样式、多源异构数据发布选 GeoServer；要纯 PostGIS 实时 MVT 矢量切片轻量直出选 Martin / pg_tileserv。**（MVT 样式与前端着色原理见 [PostGIS 空间分析与 MVT 切片](/gis/postgis-spatial-analysis#webgis-frameworks)）

## 完整实战项目：从 QGIS 到 PostGIS 再到前端 GeoJSON {#end-to-end-project}

我们把这一课学到的所有环节串成一个真实迷你业务：**「找出北京市中心某点周边 3 公里范围内的服务设施（POI），生成带距离属性的 GeoJSON 供第 3 课的网页地图直接加载」。**

**第 1 步：QGIS 处理 AOI 并导入 PostGIS**
1. 在 QGIS 里加载第 1 步的 `cities.geojson`，或用「创建图层 → 新建 GeoPackage 图层 → 几何类型 Polygon」手画一个研究区 AOI 并加几个学校点图层（或者直接用我们现成的 `poi` 表在 QGIS 里加载验证：菜单「图层」→「添加图层」→「添加 PostGIS 图层」，新建连接填 `127.0.0.1 / gislab / gisuser / gis123456`，连上后双击 `poi` 图层，确认 QGIS 里看到的点位和坐标系完全正确——**QGIS 也是验证数据库空间数据有没有存对的最强肉眼工具**）。
2. 在 QGIS 里把处理结果右键导出为 GeoPackage（图层名如 `city_buffer_50km`，CRS `EPSG:4326`）。

**第 2 步：把图层搬进 PostGIS**
在 OSGeo4W Shell 里执行（假设文件在 `D:\gis-lab\data\result.gpkg`，里面的图层叫 `city_buffer_50km`）：

```bash
ogr2ogr -f PostgreSQL PG:"host=127.0.0.1 port=5432 dbname=gislab user=gisuser password=gis123456" "D:/gis-lab/data/result.gpkg" city_buffer_50km -nln city_buffer_50km -nlt PROMOTE_TO_MULTI -lco GEOMETRY_NAME=geom -lco PRECISION=NO -t_srs EPSG:4326 -overwrite
```

在 DBeaver 里给它补建空间索引：`CREATE INDEX idx_buffer_geom ON city_buffer_50km USING GIST (geom);`。

**第 3 步：写 SQL 查 3km 内 POI 并直接输出带 `dist_m` 的 GeoJSON**
把半径筛选与 `jsonb_build_object` 组装一次做完，子查询里带上 `dist_m` 列，`ST_AsGeoJSON(t)` 会自动把它放进 `properties`：

```sql
SELECT jsonb_build_object(
  'type', 'FeatureCollection',
  'features', COALESCE(jsonb_agg(ST_AsGeoJSON(t)::jsonb), '[]'::jsonb)
) AS geojson
FROM (
  SELECT p.id, p.name, p.city, ROUND(ST_Distance(p.geom::geography, ref.pt::geography)::numeric, 1) AS dist_m, p.geom
  FROM poi p
  CROSS JOIN (SELECT ST_SetSRID(ST_MakePoint(116.3974, 39.9087), 4326) AS pt) ref
  WHERE ST_DWithin(p.geom::geography, ref.pt::geography, 3000)
  ORDER BY dist_m
) t;
```

**第 4 步：保存成 GeoJSON 并交给前端**
在 DBeaver 里把查询结果的单个 JSON 单元格右键「另存为」保存为 `D:\gis-lab\web\public\poi.geojson`（或在 psql 里用 `\copy (上面的SQL) TO 'D:/gis-lab/web/public/poi.geojson'` 导出）。如果是后端接口，直接把查询返回的那行 `geojson` 字段作为 JSON 响应发给前端，前端 `const geojson = await fetch('/api/nearby').then((r) => r.json())` 即可直接交给地图库渲染。

保存好这个 `poi.geojson`，[第 3 课：二维 WebGIS 与 Cesium 三维开发入门](/gis/webgis-cesium-start) 会直接把它加载到网页地图和三维地球上。

## 动手练习与常见排错表 {#exercises-troubleshoot}

**动手练习 5 题**
1. **QGIS 缓冲练习**：把 `aoi.geojson` 在 QGIS 中分别用 EPSG:4326（距离填 `0.5`）和 EPSG:32650（距离填 `50000`）做缓冲区，把结果叠在一起截图观察两个缓冲区的形状与大小差异，说明为什么前者不是真正的 50 公里。
2. **GDAL 命令练习**：用 `ogr2ogr` 把 `cities.geojson` 中「`pop_wan` 大于 800 的城市」单独导出成 `big_cities.gpkg`（图层名 `big_cities`），CRS 转成 `EPSG:3857`，然后用 `ogrinfo -so -al big_cities.gpkg` 验证要素个数与坐标系。
3. **SQL 空间关系练习**：在 `poi` 表中查询落在「天安门以东（经度大于 116.3974）且纬度在 39.85 到 40.0 之间」的点，分别写出用 `ST_Intersects(geom, ST_MakeEnvelope(116.3974, 39.85, 117.0, 40.0, 4326))` 和直接数值比较 `ST_X(geom) > 116.3974 AND ST_Y(geom) BETWEEN 39.85 AND 40.0` 的两种写法。思考哪个能直接命中 `ST_MakeEnvelope` 的 bbox 索引粗筛？
4. **SRID 辨析练习**：解释下面两句 SQL 结果有什么不同：`SELECT ST_AsText(ST_SetSRID(ST_GeomFromText('POINT(116.39 39.9)', 3857), 4326));` 和 `SELECT ST_AsText(ST_Transform(ST_GeomFromText('POINT(116.39 39.9)', 3857), 4326));`
5. **GeoJSON 导出练习**：用 `ST_AsGeoJSON` 和 `jsonb_build_object` 写一段 SQL，导出 `poi` 表的前 5 个点为 GeoJSON，要求 `properties` 里**只包含 `name` 和 `id`**（不包含 `city`，也不包含裸几何列），且表查不到数据时 `features` 是 `[]` 而不是 `null`。

**常见排错表（背下来能少熬三个晚上）**
| 症状 / 报错 | 根本原因 | 怎么解决 |
| --- | --- | --- |
| 图层所有点都重叠在 `(0, 0)` 附近（西非几内亚湾「Null Island」一带） | ① 经纬度列是字符串解析失败默认赋 0；② 把原本几百万米的 `EPSG:3857` 投影坐标误声明成 `EPSG:4326` 经纬度，全地球视角下千万分之一比例挤成一个小点 | 打开属性表看 `x, y` 真实数值（在 QGIS 表达式里写 `x($geometry)`、`y($geometry)` 新建两列查看）。如果数值是几百万级，说明坐标本来就是投影米制，把图层 CRS 改回 `EPSG:3857`（或正确的原投影）再看 |
| 点和底图错开几百米（点偏北或偏东） | 坐标系混用：把高德 GCJ-02 火星坐标当 WGS84 画在了 OSM/Cesium 底图上，或经纬度顺序颠倒 | 先确认坐标来源（GPS/OSM=4326，高德/腾讯=GCJ-02，百度=BD-09）；按第 1 课讲的「谁的底图配谁的坐标」原则做坐标系对齐 |
| 报错 `Operation on mixed SRID geometries (Point, 4326) != (Polygon, 3857)` | 参与空间运算的两个图层坐标系编号不一致（如一个 4326 一个 3857） | 显式转换其中一边：`WHERE ST_Intersects(a.geom, ST_Transform(b.geom, 4326))`。建议建表时用 `geometry(Geometry, 4326)` 类型约束统一库内 SRID |
| 报错 `Geometry SRID (0) does not match column SRID (4326)` 或插入报 SRID 错误 | 用 `ST_MakePoint` 构造出来默认 SRID 是 0，或者 `ST_GeomFromText('POINT(...)')` 没传第二个 SRID 参数 | 补 `ST_SetSRID(geom, 4326)` 或 `ST_GeomFromText('POINT(...)', 4326)` |
| 报错 `ST_Transform` 相关：`could not find a function...` 或 `Unsupported SRS` / `AddToPROJ4SRSCache` | 库里的 PROJ 空间参考缓存损坏，或数据库是用老版本 PostGIS 建库后升级了 PostgreSQL 没升级扩展 | 执行 `ALTER EXTENSION postgis UPDATE;` 升级扩展；查询 `SELECT srid, auth_name, srtext FROM spatial_ref_sys LIMIT 5;` 确认 `spatial_ref_sys` 表里有数据；Docker 环境一般重拉匹配镜像最省事 |
| 面积算出来是 `0.0001`、长度算出来是 `0.01` | 对 `EPSG:4326` 的 `geometry` 直接做 `ST_Area` / `ST_Distance`，单位是「度」和「度²」 | 距离/长度/面积改走 `geom::geography`（单位米、平方米），或 `ST_Transform(geom, 当地米制投影SRID)` 后计算 |
| 缓冲区/范围查询特别慢，EXPLAIN 里全是 `Seq Scan` | ① 没建 GiST 索引；② 用了 `ST_Distance(col, pt) < d` 而不是 `ST_DWithin`；③ `WHERE` 里对列做了 `ST_Transform(geom, 4326)` 导致索引用不上；④ SRID 不匹配引发隐式转换 | 建 `USING GIST(geom)` 索引并 `ANALYZE`；改用 `ST_DWithin` 或 `&&`；把 `ST_Transform` 写到常量参数一侧而不是表列一侧 |
| 中文乱码（Shapefile 导出 `????` 或 GBK 乱码） | `.dbf` 文件默认老编码，或没写 `.cpg`；PostgreSQL 客户端编码不一致 | 生产交换改用 **GeoPackage (.gpkg)** 或 UTF-8 GeoJSON；非要发 Shapefile 时 GDAL 加 `-lco ENCODING=UTF-8`（会生成 `.cpg`）；连接 PostgreSQL 确认 `SHOW client_encoding;` 返回 `UTF8` |
| GeoServer 预览有图，前端 fetch 报 `CORS` / `Mixed Content` | 跨域未开，或页面是 `https://` 却请求了 `http://localhost:8080` | 开启 `web.xml` 的 CORS 过滤器（前文有完整步骤）；正式环境把 GeoServer 挂到 Nginx 同一域名反向代理下用 `/geoserver/` 路径转发（既免跨域又免 Mixed Content） |

---

**下一步阅读**：

- 马上把 `poi.geojson` 加载到网页里并画到三维地球上：[第 3 课：二维 WebGIS 与 Cesium 三维开发入门](/gis/webgis-cesium-start)。
- 进阶工具链与发布细节：[GIS 工具链：QGIS、GDAL、GeoServer 与 PostGIS](/gis/tools-data)。
- 进阶空间数据库与切片优化：[空间数据库与 WebGIS 空间分析进阶](/gis/postgis-spatial-analysis)。
- 返回模块导航：[GIS 与 Cesium 自学文档树](/gis/)。
