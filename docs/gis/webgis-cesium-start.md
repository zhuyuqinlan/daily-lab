---
title: 第 3 课：二维 WebGIS 与 Cesium 三维开发入门
updated: '2026-12-30'
description: 从第一行代码跑通网页地图开始：MapLibre 二维地图、CesiumJS 三维地球、坐标转换与鼠标拾取、3D Tiles 加载、手机 H5 适配与高频排错。
---

# 第 3 课：二维 WebGIS 与 Cesium 三维开发入门 {#webgis-cesium-intro}

前两课你已经理解了经纬度、投影、GeoJSON，也用 QGIS 和 PostGIS 处理、查询并导出过空间数据。这一课的目标很具体：**把这些数据真正画到网页上**——先做一个能在手机浏览器里流畅拖动的二维地图，再做出一个能倾斜旋转的三维地球场景。

不需要你提前懂图形学。你只需要会一点点前端基础：知道 HTML 里 `<div>` 是容器、`npm/pnpm install` 是装依赖、`import` 是引入库。如果完全没有写过网页，建议先花半小时看 [前端第 1 课 HTML 与 CSS](/frontend/html-css-start) 和 [前端第 2 课 JavaScript 与 DOM](/frontend/js-dom-start)，再回来跟做本课。

## 一、开始前准备：环境与包管理 {#prepare}

本课示例使用 **Vite + Vue 3** 组织项目（原因很实在：国内地图/GIS 企业项目大量是 Vue 技术栈，且 Vue 组件方便把地图容器和按钮面板拆开管理）。MapLibre 二维示例同样可以直接放在原生 JS 项目里运行。

先在终端执行以下命令创建项目并安装依赖：

```bash
# 1. 创建 Vue + TypeScript 项目，按提示一路回车默认即可
pnpm create vite gis-map-demo -- --template vue-ts
cd gis-map-demo

# 2. 安装项目依赖与地图库
pnpm install
pnpm add maplibre-gl cesium

# 3. 启动开发服务器（默认 http://localhost:5173）
pnpm dev
```

打开浏览器看到 Vite 欢迎页，说明开发环境就绪。后面每一节都是一个可以**直接替换 `src/App.vue` 运行**的完整单文件组件。

::: warning 地图库版本差异提醒
本课代码按 MapLibre GL JS v4/v5 与 CesiumJS 1.12x～1.14x 的现代 API 编写。Cesium 新版本里 `Cesium3DTileset.fromUrl()`、`Viewer` 的 `terrain` 选项是异步/Promise 风格的写法，不要照抄三四年前的旧教程（例如直接 `new Cesium3DTileset({ url })` 或 `viewer.terrainProvider = ...`），那样在新版本里会报错或拿到 undefined。
:::

## 二、二维地图第一课：MapLibre 跑通地图与图层 {#maplibre}

### 2.1 地图空白的第一大原因：容器没有高度

刚接触网页地图的人 80% 第一次运行都会遇到「控制台没报错，但页面一片空白」。

原因是：地图库生成的 `<canvas>` 画布是**绝对定位**铺在容器 `<div>` 里的，不会自己撑开父容器。如果外层 `<div id="map">` 没有写 `width` 和 `height`，它的高度就是 `0px`——地图其实已经渲染了，只是被画在一个高度为 0 的扁条里。

所以记住口诀：**给地图容器写明确高度（如 `height: 100vh` 或移动端 `height: 100dvh`），并引入地图库自带的 CSS 文件。**

### 2.2 完整可运行示例：第一个二维地图

把下面内容完整复制到 `src/App.vue`，替换原有全部内容，保存后浏览器就会自动热更新。

不需要申请任何商业地图 Token：我们先用 OpenStreetMap 公共栅格瓦片做底图，方便零成本看到效果。

```vue
<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import maplibregl from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

// 模板里的 ref="mapContainer" 会自动绑定到同名 ref 变量（Vue 3.5+），
// 老版本 Vue 也可以写 const mapContainer = ref<HTMLDivElement | null>(null)
const mapContainer = ref<HTMLDivElement | null>(null)
const currentLngLat = ref('点击地图任意位置查看经纬度')
let map: maplibregl.Map | null = null

onMounted(() => {
  if (!mapContainer.value) return

  map = new maplibregl.Map({
    container: mapContainer.value,
    // style 描述地图画什么：这里用 raster（栅格瓦片）类型接 OSM 底图
    style: {
      version: 8,
      sources: {
        osm: {
          type: 'raster',
          // {z}/{x}/{y} 是瓦片占位符，库会自动根据当前缩放级别 z 和行列号 x/y 替换
          tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
          tileSize: 256,
          attribution: '© OpenStreetMap contributors'
        }
      },
      layers: [
        {
          id: 'osm-layer',
          type: 'raster',
          source: 'osm' // 引用上面 sources 里的 key
        }
      ]
    },
    center: [116.391, 39.907], // 注意顺序：MapLibre 的 center 是 [经度, 纬度]，北京天安门附近
    zoom: 10 // 缩放级别：0 是全球，10 是城市级，18 是街区级
  })

  // 添加右上角缩放 +/- 和指南针控件
  map.addControl(new maplibregl.NavigationControl(), 'top-right')

  // 点击地图弹出 Popup 并更新文字
  map.on('click', (e) => {
    const { lng, lat } = e.lngLat
    currentLngLat.value = `经度 ${lng.toFixed(5)}，纬度 ${lat.toFixed(5)}`
    new maplibregl.Popup({ closeButton: false })
      .setLngLat([lng, lat])
      .setHTML(`<div style="font-size:12px">经度 ${lng.toFixed(4)}<br/>纬度 ${lat.toFixed(4)}</div>`)
      .addTo(map!)
  })

  // 当地图样式与数据源加载完成后，添加一个 GeoJSON 点图层和城市标记
  map.on('load', () => {
    if (!map) return
    // 示例：几个城市点数据（经度在前，纬度在后）
    map.addSource('cities', {
      type: 'geojson',
      data: {
        type: 'FeatureCollection',
        features: [
          { type: 'Feature', properties: { name: '北京', level: '一线' }, geometry: { type: 'Point', coordinates: [116.391, 39.907] } },
          { type: 'Feature', properties: { name: '天津', level: '二线' }, geometry: { type: 'Point', coordinates: [117.201, 39.085] } },
          { type: 'Feature', properties: { name: '保定', level: '三线' }, geometry: { type: 'Point', coordinates: [115.464, 38.874] } }
        ]
      }
    })

    // circle 图层把点数据画成圆点；表达式 ['get', 'level'] 读取属性做分支着色
    map.addLayer({
      id: 'cities-circle',
      type: 'circle',
      source: 'cities',
      paint: {
        'circle-radius': ['match', ['get', 'level'], '一线', 10, '二线', 7, 5],
        'circle-color': ['match', ['get', 'level'], '一线', '#ef4444', '二线', '#2563eb', '#16a34a'],
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff'
      }
    })
  })
})

// 组件卸载时必须销毁地图实例：释放 WebGL 上下文、取消瓦片请求、清理事件监听
onBeforeUnmount(() => {
  map?.remove()
  map = null
})

function flyToBeijing() {
  // flyTo 平滑飞行动画；移动端也能顺滑执行
  map?.flyTo({ center: [116.391, 39.907], zoom: 11, duration: 1500 })
}
</script>

<template>
  <div class="map-page">
    <div class="toolbar">
      <button type="button" @click="flyToBeijing">飞回北京</button>
      <span class="coord-text">{{ currentLngLat }}</span>
    </div>
    <div ref="mapContainer" class="map-box" />
  </div>
</template>

<style scoped>
.map-page {
  position: relative;
  width: 100%;
  height: 100dvh; /* 移动端动态视口高度，避免手机浏览器地址栏遮挡底部 */
  overflow: hidden;
}
.map-box {
  width: 100%;
  height: 100%;
}
.toolbar {
  position: absolute;
  top: 12px;
  left: 12px;
  right: 12px; /* 不用写死宽度，窄屏自动换行 */
  z-index: 10; /* 必须高于地图 canvas 层级，否则按钮点不到 */
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  pointer-events: none; /* 让工具条空白处不挡地图拖动 */
}
.toolbar button {
  pointer-events: auto;
  min-height: 40px;
  padding: 8px 14px;
  border: none;
  border-radius: 8px;
  background: #2563eb;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
}
.coord-text {
  padding: 8px 12px;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.92);
  color: #1e293b;
  font-size: 12px;
}
</style>
```

保存后你应该能看到：以北京为中心的地图、右上角缩放控件、红蓝绿三种颜色的城市圆点。点击地图任意位置会弹出经纬度气泡。

**关于公共瓦片地址的合规提醒**：`https://tile.openstreetmap.org/...` 是 OSM 社区公益服务，有严格流量限制，适合本地学习，**不要直接拿去做正式上线或大批量下载切片**。正式项目应使用自建瓦片服务（见第 2 课 GeoServer / Martin）或购买高德、天地图、Mapbox 等正式授权服务，天地图还需申请自己的 `tk` 密钥并在 URL 中拼接。

### 2.3 理解 Source 与 Layer 分离（Web 地图最重要的思维模型）

很多人会困惑：为什么加个圆点要分两步 `addSource` 和 `addLayer`？

- **Source（数据源）** 回答「数据在哪里」：可以是一份 GeoJSON、一组矢量瓦片 `{z}/{x}/{y}.pbf`、一张栅格瓦片服务。
- **Layer（图层样式）** 回答「画成什么样」：同一份城市点数据（Source），你可以画一个 `circle` 图层画圆点，再画一个 `symbol` 图层把 `name` 字段显示成文字标签，还可以再加一个 `heatmap` 图层画成热力图——**一份数据三种画法，互不干扰**。

而上面代码里的 `['match', ['get', 'level'], '一线', '#ef4444', ...]` 这种数组写法叫 **MapLibre 样式表达式**，它本质是一棵函数调用树：`['get', 'level']` 取属性值，`['match', 输入值, 匹配值1, 结果1, 匹配值2, 结果2, 默认值]` 做分支匹配。理解了这一点，后面所有复杂配色、按缩放级别隐藏小字号标签都是同一套语法。

## 三、从二维到三维：Cesium 第一个地球场景 {#cesium-first}

二维地图是「把世界投影到平面上」，Cesium 则是把整颗地球椭球放在三维空间里，你可以绕到地球背面看南极、贴着地表俯冲、查看珠穆朗玛峰的坡度，或者把整栋大楼的三维模型立在城市上。

### 3.1 让 Cesium 在 Vite 里跑起来的关键配置

Cesium 不只是一个 JS 文件，它运行时还需要在浏览器里加载自己的 **Web Worker（`Workers/` 目录下用于解码压缩网格/地形的后台线程脚本）、静态图片资源（`Assets/`）和第三方库（`ThirdParty/`）**。

打包工具默认不知道把这些静态目录放到哪里。最简单的方案是使用社区现成的 Vite 插件自动处理静态资源拷贝与环境变量 `CESIUM_BASE_URL`：

```bash
pnpm add -D vite-plugin-cesium
```

如果 `vite-plugin-cesium` 与你使用的最新版 Vite 存在兼容提示，也可以手动配置 `vite.config.ts`（使用官方 `vite-plugin-static-copy` 把 `node_modules/cesium/Build/Cesium` 下的四个目录拷到 `dist/cesium`，并在 `define` 里指定 `CESIUM_BASE_URL: JSON.stringify('/cesium')`）。对于学习和内网标准部署，`vite-plugin-cesium` 一行配置最省心：

```ts
// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import cesium from 'vite-plugin-cesium'

export default defineConfig({
  plugins: [vue(), cesium()],
  // 打包后如果有静态资源路径问题，内网部署在根路径用 '/' 即可
})
```

### 3.2 关于 Token、Ion 与离线底图（新手黑屏重灾区）

Cesium 背后有一家商业公司运营的在线数据云服务 **Cesium ion**（提供默认 Bing 卫星影像、全球地形等）。如果不配置 Token，新版 Cesium 默认会尝试去请求 ion 的默认底图，结果就是：

- 控制台报 `401 Unauthorized` 或 `An error occurred while accessing the asset`；
- 地球变成一颗光秃秃的蓝色或粉色球体，甚至直接黑屏报错。

**学习和内网开发最稳的做法是：初始化时显式关掉默认 Ion 底图，接上自己的瓦片地址**。下面这个完整示例接入了 OSM 瓦片作为地球表面贴图（当然也可以换成你自己第 2 课用 GeoServer 发布的 WMTS/XYZ 瓦片地址）。

### 3.3 完整代码：可自由旋转、点击拾取的三维地球

先替换 `src/App.vue`（如果第 2 课的二维示例想保留，可以新建一个路由或组件文件切换）：

```vue
<script setup lang="ts">
import { onMounted, onBeforeUnmount, ref } from 'vue'
import * as Cesium from 'cesium'
// 必须引入 Cesium 组件自带的样式，否则默认控件（如版权条）布局会乱
import 'cesium/Build/Cesium/Widgets/widgets.css'

const containerRef = ref<HTMLDivElement | null>(null)
const pickInfo = ref('在地球上左键单击，拾取经纬度与高程')
let viewer: Cesium.Viewer | null = null
let clickHandler: Cesium.ScreenSpaceEventHandler | null = null

onMounted(() => {
  if (!containerRef.value) return

  // 如果你有自己的瓦片服务（如 GeoServer），把 URL 替换为 'http://你的服务/tiles/{z}/{x}/{y}.png'
  const imageryProvider = new Cesium.UrlTemplateImageryProvider({
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    credit: '© OpenStreetMap contributors',
    maximumLevel: 18
  })

  viewer = new Cesium.Viewer(containerRef.value, {
    // 显式指定底图，彻底避开默认 Cesium Ion 外网鉴权失败问题
    baseLayer: new Cesium.ImageryLayer(imageryProvider),
    // 地形用光滑椭球（不请求 Ion 全球地形，保证离线/内网也能立刻看到地球）
    terrainProvider: new Cesium.EllipsoidTerrainProvider(),
    // 手机与小屏界面关掉默认的杂乱控件，用自己的 UI 面板控制
    animation: false,
    timeline: false,
    baseLayerPicker: false,
    geocoder: false,
    homeButton: false,
    fullscreenButton: false,
    sceneModePicker: false,
    navigationHelpButton: false,
    infoBox: false,
    selectionIndicator: false,
    shouldAnimate: true
  })

  // 开发期打开左下角帧率显示，方便观察拖动时是否卡顿
  viewer.scene.debugShowFramesPerSecond = true

  // 初始视角定位到北京上空 1200 公里（高度单位：米）
  viewer.camera.setView({
    destination: Cesium.Cartesian3.fromDegrees(116.391, 39.907, 1_200_000),
    orientation: {
      heading: Cesium.Math.toRadians(0),   // 偏航角：0 为正北
      pitch: Cesium.Math.toRadians(-55),   // 俯仰角：负数表示低头往下看
      roll: 0
    }
  })

  // 添加一个立体的「拉伸多边形」Entity（理解 Entity：描述“是什么”，Cesium 负责画）
  viewer.entities.add({
    name: '示例立体街区',
    polygon: {
      hierarchy: Cesium.Cartesian3.fromDegreesArray([
        116.38, 39.90,
        116.40, 39.90,
        116.40, 39.92,
        116.38, 39.92
      ]),
      extrudedHeight: 1800, // 拉伸高度（米），把平面四边形立成 1.8km 高的块体便于观察
      material: Cesium.Color.fromCssColorString('#38bdf8').withAlpha(0.65),
      outline: true,
      outlineColor: Cesium.Color.WHITE
    }
  })

  // 再画一条发光的弧线轨迹（polyline）
  viewer.entities.add({
    name: '示例航线',
    polyline: {
      positions: Cesium.Cartesian3.fromDegreesArrayHeights([
        116.39, 39.91, 20000,
        116.60, 40.05, 60000,
        117.20, 39.13, 20000
      ]),
      width: 4,
      material: new Cesium.PolylineGlowMaterialProperty({
        glowPower: 0.2,
        color: Cesium.Color.ORANGE
      })
    }
  })

  // 鼠标左键点击拾取：优先拾取模型表面（pickPosition），没打到模型则退回到椭球表面（pickEllipsoid）
  clickHandler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas)
  clickHandler.setInputAction((movement: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
    if (!viewer) return
    const scene = viewer.scene
    let cartesian = scene.pickPosition(movement.position)
    // 防止点在天空/太空或尚未生成深度的位置返回 undefined
    if (!cartesian || !scene.globe.contains(Cesium.Ellipsoid.WGS84.cartesianToCartographic(cartesian))) {
      cartesian = viewer.camera.pickEllipsoid(movement.position, scene.globe.ellipsoid) as Cesium.Cartesian3
    }
    if (cartesian) {
      const cartographic = Cesium.Cartographic.fromCartesian(cartesian)
      const lon = Cesium.Math.toDegrees(cartographic.longitude).toFixed(5)
      const lat = Cesium.Math.toDegrees(cartographic.latitude).toFixed(5)
      const height = cartographic.height.toFixed(1)
      pickInfo.value = `经度 ${lon}°，纬度 ${lat}°，高程 ${height} 米`
    }
  }, Cesium.ScreenSpaceEventType.LEFT_CLICK)
})

onBeforeUnmount(() => {
  clickHandler?.destroy() // 先销毁事件处理器，避免回调访问已销毁的 Viewer
  clickHandler = null
  viewer?.destroy()       // 释放 WebGL 上下文与全部 GPU 纹理/Buffer（非常重要）
  viewer = null
})

function resetView() {
  viewer?.camera.flyTo({
    destination: Cesium.Cartesian3.fromDegrees(116.391, 39.907, 300000),
    orientation: {
      heading: Cesium.Math.toRadians(0),
      pitch: Cesium.Math.toRadians(-45),
      roll: 0
    },
    duration: 1.5
  })
}
</script>

<template>
  <div class="cesium-page">
    <div class="hud">
      <div class="hud-title">Cesium 三维地球 · 第 3 课</div>
      <div class="hud-pick">{{ pickInfo }}</div>
      <div class="hud-btns">
        <button type="button" @click="resetView">飞抵示例区域</button>
      </div>
    </div>
    <div ref="containerRef" class="cesium-container" />
  </div>
</template>

<style scoped>
.cesium-page {
  position: relative;
  width: 100%;
  height: 100dvh;
  overflow: hidden;
  background: #000;
}
.cesium-container {
  width: 100%;
  height: 100%;
}
/* 防止 Cesium 默认版权条盖住自定义 HUD */
.cesium-page :deep(.cesium-viewer-bottom) {
  right: 8px;
  bottom: 4px;
  font-size: 10px;
}
.hud {
  position: absolute;
  top: 12px;
  left: 12px;
  z-index: 10;
  max-width: calc(100% - 24px);
  box-sizing: border-box;
  padding: 12px 14px;
  border-radius: 10px;
  background: rgba(15, 23, 42, 0.82);
  color: #f8fafc;
  backdrop-filter: blur(6px);
  font-size: 13px;
  line-height: 1.6;
}
.hud-title {
  font-weight: 700;
  margin-bottom: 4px;
}
.hud-pick {
  color: #93c5fd;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
.hud-btns {
  margin-top: 8px;
}
.hud-btns button {
  min-height: 40px;
  padding: 8px 14px;
  border: none;
  border-radius: 8px;
  background: #0d9488;
  color: #fff;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}
</style>
```

刷新后，你会看到深蓝色太空里一颗贴着真实地图纹理的三维地球，上面有一块半透明的蓝色立体多边形和一条发光的橙色航线，而且你可以直接拿鼠标左键拖动旋转、右键拖拽缩放、按住中键倾斜地球视角（手机端则对应单指旋转、双指捏合缩放与双指平移/倾斜）。

## 四、核心坐标与拾取机制彻底搞懂 {#cesium-coord}

很多 Cesium 新手被坐标搞晕，是因为 Cesium 同时用了三套坐标表示法，且单位不统一。这一节一次说透。

### 4.1 三套坐标各代表什么

| 类型 | 名字 | 数值含义与单位 | 典型使用场景 |
| --- | --- | --- | --- |
| `Cartesian3` | 三维空间直角坐标（笛卡尔坐标） | `x, y, z` 三个米制距离（地球半径约 6,371,000 米），原点在地球中心 | 相机位置、矩阵平移、模型世界位置、`fromDegrees` 的返回值 |
| `Cartographic` | 大地坐标（弧度制！） | `longitude` 经度**弧度**、`latitude` 纬度**弧度**、`height` 椭球高（米） | `Cartesian3` 转换的中间结果，底层数学计算常用 |
| 经纬度角度值（普通数字） | 人类习惯读法 | 经度 `-180~180` 度、纬度 `-90~90` 度、高度米 | 业务接口传参、数据库存储、日志展示 |

**最容易写错的三个点**：

1. 把经纬度直接传给 `Cartographic`：`new Cesium.Cartographic(116.39, 39.9)` 是错的，因为 `Cartographic` 的构造参数是**弧度**，116.39 弧度早就超过一圈了！请统一用工厂方法 **`Cesium.Cartesian3.fromDegrees(116.39, 39.9, 100)`**（输入角度制经纬度和米制高度，直接得到三维坐标）。
2. 反过来从 `Cartographic` 取出经纬度显示给用户时，要用 `Cesium.Math.toDegrees(rad)` 转成角度，不要直接 `cartographic.longitude.toFixed(2)`（那样打印出来的 `2.03` 其实是弧度值 2.03 rad ≈ 116.4°）。
3. **经纬高顺序**：Cesium 的 `fromDegreesArray` 和 GeoJSON 都是 **`[经度, 纬度]`** 交替排列（`lon1, lat1, lon2, lat2`），很多人习惯性写反成 `lat, lon`，结果点飞到了非洲外海或者太平洋里。

### 4.2 点击拾取：`pickEllipsoid` 和 `pickPosition` 有什么区别？

你在屏幕上点鼠标，鼠标位置只是一个二维像素点 `(x, y)`。要得到三维地球坐标，必须从相机位置沿着这条视线向三维世界发射一条射线（Ray），看它和什么相交：

- **`camera.pickEllipsoid(windowPosition)`**：把射线与**光滑的标准椭球面**（没有山也没有楼，就是球壳）求交点。优点是永远很快、永远有结果（只要点在地球圆盘内）；缺点是如果点在一栋高 200 米的大楼顶，返回的其实是**楼顶正下方穿透到地面的那个点**，楼高丢失了。
- **`scene.pickPosition(windowPosition)`**：读取渲染阶段写入深度缓冲的深度值，把屏幕像素反投影成**真实可见表面的三维点**。点在楼顶就返回楼顶高程，点在 3D Tiles 模型上就返回模型表面坐标。缺点：点在天上一片空白的背景（没有绘制几何体）时返回 `undefined`，或者场景刚切换还没渲染好时会拿到不可靠深度。

**工程上正确的写法**就是上面示例代码中的组合：**先用 `scene.pickPosition` 拿真实表面坐标（开启深度检测时效果最好），拿不准或不在地球上时再回退到 `camera.pickEllipsoid`**。同时 `ScreenSpaceEventHandler` 绑定的是 `viewer.scene.canvas`（画布本身），不要在弹窗或外部按钮的 click 事件里误触地图拾取。

## 五、加载真实三维数据：GeoJSON 与 3D Tiles {#data-loading}

第 1、2 课做的 GeoJSON 和第 2 课发布的地图服务，在 Cesium 里都能直接加载。

### 5.1 加载 GeoJSON

使用 `GeoJsonDataSource.load()`（返回 Promise），加载完一定要调用 `viewer.flyTo(dataSource)` 让相机自动飞到数据所在位置，否则数据在拉萨而你的镜头在北京，你根本看不见它：

```ts
const dataSource = await Cesium.GeoJsonDataSource.load('/data/districts.geojson', {
  stroke: Cesium.Color.fromCssColorString('#0d9488'),
  fill: Cesium.Color.fromCssColorString('#2dd4bf').withAlpha(0.35),
  strokeWidth: 3,
  clampToGround: true // 贴地显示，否则按椭球高 0 绘制可能被地形盖住
})
await viewer.dataSources.add(dataSource)
await viewer.flyTo(dataSource)
```

::: tip 静态文件放在哪里？
在 Vite 项目里，把 GeoJSON 文件放到 `public/data/districts.geojson`，代码里写 `'/data/districts.geojson'` 就能访问。如果生产部署在子路径下（例如 `/gis-app/`），请用 `import.meta.env.BASE_URL + 'data/districts.geojson'` 拼路径，避免 404。
:::

### 5.2 加载 3D Tiles（倾斜摄影、城市白模、BIM）

3D Tiles 是 Cesium 主导制定的三维瓦片开放标准（下一课 [3D Tiles 规范与轻量化](/gis/cesium-advanced#lod-sse) 会深入原理，这里先学会把它加载出来并定位到它）。

新版本正确写法是 **异步 `fromUrl` + `scene.primitives.add`**：

```ts
async function loadTileset(url: string) {
  if (!viewer) return
  try {
    // 注意：必须用 await 等 Promise 解析出真正的 Tileset 实例！
    const tileset = await Cesium.Cesium3DTileset.fromUrl(url, {
      // maximumScreenSpaceError 是瓦片清晰度与性能的开关，后面性能小节详讲
      maximumScreenSpaceError: 16
    })
    viewer.scene.primitives.add(tileset)
    await viewer.zoomTo(tileset, new Cesium.HeadingPitchRange(
      Cesium.Math.toRadians(0),
      Cesium.Math.toRadians(-35),
      800
    ))
  } catch (err) {
    console.error('3D Tiles 加载失败，请检查 URL 是否可访问、是否跨域或 tileset.json 格式是否正确：', err)
  }
}
```

`tileset.json` 里面记录的是模型的包围盒地理范围与瓦片树结构。如果加载后模型位置不对，通常不是前端 API 错了，而是建模导出时的原点坐标（`transform` 矩阵或 `RTC_CENTER`）设置偏了，这会在进阶课专门拆解。

## 六、手机 H5 体验与性能优化入门 {#mobile-perf}

三维地球对手机 GPU 的压力远大于普通网页。在电脑 i5 显卡上满帧跑的 Cesium 场景，原封不动放到手机上可能出现发热烫手、电量狂掉、拖动掉帧。掌握下面四个参数就能解决大部分移动端卡顿。

### 6.1 `maximumScreenSpaceError`（屏幕空间误差 SSE）

它的直观含义是：「一块远处的瓦片，在屏幕上看起来误差小于多少个像素时，就可以不再往下加载更精细的子瓦片了」。

- 默认值是 `2`：非常精细，地面稍微倾斜就拼命加载高精度的瓦片和几何体，**手机上数据量和三角形数量直接翻倍**。
- 在手机上建议调大到 **`3` 或 `4`**：肉眼几乎看不出差别，但瓦片请求数和三角形面数能明显下降，帧率立刻回升。

### 6.2 `requestRenderMode` 按需渲染（静止不动就不画）

默认情况下 Cesium 每秒重绘屏幕 **60 次**，哪怕用户根本没碰手机、画面完全静止，GPU 也在满负荷空转（这也是笔记本打开三维地图风扇狂转、手机烫手的元凶之一）。

开启按需渲染后，只有相机移动、数据变化、图层加载等事件发生时才真正重绘一帧：

```ts
if (viewer) {
  viewer.scene.requestRenderMode = true
  // 限制最大静止间隔（例如每 1 秒补一帧，避免某些异步资源更新后画面不刷新）
  viewer.scene.maximumRenderTimeChange = Infinity
  // 注意：如果后续执行了非动画类的属性修改（比如直接改 entity 颜色、手动切图层），
  // 而画面没刷新，手动调用一次 viewer.scene.requestRender() 即可强制渲染一帧。
  // 使用 flyTo、相机交互、CallbackProperty 动画时 Cesium 会自动请求渲染。
}
```

### 6.3 高分屏像素比（DPR）与分辨率

现在的手机 `devicePixelRatio` 普遍是 3（屏幕 1 个逻辑像素对应 3×3=9 个物理像素点）。如果按原生 DPR=3 去渲染 3D 场景，GPU 要画的像素数是 DPR=1 时的 **9 倍**！

Cesium 默认 `viewer.useBrowserRecommendedResolution = true`，这表示默认按较低倍率（通常相当于 DPR=1）渲染画布，再由浏览器平滑放大到全屏，对移动 GPU 非常友好。**在手机上不要随手把 `useBrowserRecommendedResolution` 设为 `false` 再硬拉满分辨率**，文字标签可以适当清晰，但地球模型按低分辨率渲染人眼几乎感觉不出来，流畅度却是天壤之别。如果项目确实需要高清输出，可用 `viewer.resolutionScale = 1.5` 在 0～1 和更高之间适度权衡。

### 6.4 触控交互细节

- **触控手势冲突**：如果地图外层嵌在可上下滚动的手机 H5 页面里，手指在地图上滑动时页面也会跟着滚（或者反过来地图抢走了滚动导致用户划不动页面）。在地图容器 CSS 上加 `touch-action: none;`（地图铺满整屏时建议加），并给容器足够的 `height: 100dvh`，避免嵌套在半屏小框里造成「滚动陷阱」。
- **HUD 按钮不挡手势**：和二维地图一样，悬浮在地图上的面板容器设 `pointer-events: none`，里面的按钮设 `pointer-events: auto`，按钮高度至少 40～44px，方便手指点击。

## 七、新手高频踩坑速查表 {#troubleshooting}

| 现象 | 最常见原因 | 解决办法 |
| --- | --- | --- |
| 页面全白或只有一小块地图条 | 地图容器 div 没有显式高度（`height` 为 0） | 给容器写 `width: 100%; height: 100dvh;`（或父容器固定高度） |
| Cesium 报错 401、asset 请求失败或地球是蓝/粉色纯色球 | 没配 Token 或网络连不上 Cesium Ion 默认底图/地形 | 初始化显式传 `baseLayer: new Cesium.ImageryLayer(自己的Provider)` 和 `EllipsoidTerrainProvider`，如用到 Ion 服务再在代码开头设置 `Cesium.Ion.defaultAccessToken = '你的Token'` |
| 控制台报 `Cannot read properties of undefined (reading 'add')` 或 3D Tiles 不显示 | 把 `Cesium3DTileset.fromUrl()` 返回的 Promise 当成实例直接 add | `const tileset = await Cesium.Cesium3DTileset.fromUrl(url)` 后再 `viewer.scene.primitives.add(tileset)` |
| 页面提示跨域 CORS 错误 | 瓦片/3D Tiles/GeoJSON 服务器没返回 `Access-Control-Allow-Origin` 响应头 | 给后端/静态服务器（Nginx/GeoServer）配置 CORS 允许源，或让前端走同域反向代理（开发期用 Vite `server.proxy` 代理转发） |
| 打包部署后地图空白，网络面板报 `Workers/...js` 或 `Assets/...` 404 | Cesium 的静态资源目录没随包发布出去，或 `CESIUM_BASE_URL` 指错目录 | 检查 `vite-plugin-cesium` 是否正确加入 `plugins`，或手动拷贝 `Build/Cesium` 下静态目录并确认 `CESIUM_BASE_URL` 带正确的结尾斜杠与部署子路径 |
| 引入 Cesium 后页面默认按钮、底部信息栏样式乱飞 | 忘了引入 `widgets.css` | 在入口或组件里加 `import 'cesium/Build/Cesium/Widgets/widgets.css'` |
| 画的点/模型位置偏移几千公里或飞到海里 | 经纬度顺序写反（把纬度写前面了），或 GeoJSON 坐标系与图层不一致 | 确认顺序永远是 `[经度 lon, 纬度 lat]`；用 QGIS 检查数据坐标系是否为 WGS84（EPSG:4326） |
| 模型放进地球一半被地面盖住（钻地/穿插） | 模型高度基准（海拔/椭球高）与地形高程不一致，或地面贴地图元与模型表面深度冲突 | 检查模型导出高度偏移（`heightOffset`）；二维贴地线面设置 `clampToGround: true` 或适当抬升 `height` |
| 切换几个页面后浏览器越来越卡，最后报 WebGL context lost | 路由离开组件时没调用 `viewer.destroy()`，积累了多个 WebGL 上下文 | 在 `onBeforeUnmount` 里先销毁 `ScreenSpaceEventHandler`，再 `viewer.destroy()` 并置空引用 |

## 八、本课动手练习 {#practice}

先自己改上面的完整代码试一试，卡住再展开提示。

### 练习 1：给二维地图加「行政区面图层」 {#ex1}

在 MapLibre 示例的 `map.on('load', ...)` 里加一个多边形（Polygon，比如一个简单正方形四边形：`[[116.30,39.85],[116.48,39.85],[116.48,39.98],[116.30,39.98],[116.30,39.85]]`），画成半透明蓝色填充（`fill-color` + `fill-opacity: 0.35`）加一条边框线（`type: 'line'`），并给这个多边形加一个鼠标悬停变成黄色的效果。

<details>
<summary>展开提示思路</summary>

- `addSource` 的 geometry `type` 改为 `'Polygon'`，`coordinates` 是**双层数组**：`[ [ [lon,lat], ... ] ]`，最外层环首尾坐标必须完全相同（闭合）。
- 图层类型用 `'fill'`（填充）和 `'line'`（边框线，画线宽用 `'line-width': 2`），两者可以共用同一个 `source`。
- 悬停变色用 MapLibre 的 `map.on('mouseenter', layerId, handler)` 与 `map.on('mouseleave', layerId, handler)` 事件，在事件回调里调用 `map.setPaintProperty(layerId, 'fill-color', '#f59e0b')` 恢复颜色；或者用图层 paint 属性里的 `['case', ['boolean', ['feature-state', 'hover'], false], ...]` 配合 `map.setFeatureState` 做状态驱动（进阶写法）。

</details>

### 练习 2：在 Cesium 里点击地球放置标记点 {#ex2}

改造本课 Cesium 拾取代码：每当用户左键点击地球表面时，在点击位置添加一个红色圆点（`point: { pixelSize: 10, color: Cesium.Color.RED }` 的 Entity），并在控制台输出它的经纬度。要求最多保留最新 20 个标记，超过 20 个就移除最早的那个（提示：用 `viewer.entities.remove(oldEntity)` 数组队列管理）。

<details>
<summary>展开提示思路</summary>

维护一个普通 JS 数组 `const markers: Cesium.Entity[] = []`（不要放进 Vue 的 `ref([])` 深度响应式里，否则 Entity 对象被 Vue Proxy 包装后性能下降或触发异常——这是 [Vue 封装 Cesium 实践](/frontend/vue-engineering) 里强调的重点！）。每次点击：`const entity = viewer.entities.add({ position: cartesian, point: { pixelSize: 10, color: Cesium.Color.RED, disableDepthTestDistance: Number.POSITIVE_INFINITY } })`（`disableDepthTestDistance` 让标记不被地形遮挡，始终可见）。把 `entity` push 进数组，若 `markers.length > 20`，执行 `viewer.entities.remove(markers.shift()!)`。

</details>

### 练习 3：移动端性能对比实验 {#ex3}

在电脑上按 `F12` 打开 Chrome 开发者工具，切换到手机模拟视图（如 iPhone 14 Pro），然后做两组对比实验并记录左下角 FPS（帧率）数字：① 默认参数下拖动地球旋转 10 秒；② 设置 `maximumScreenSpaceError: 4` 和开启 `requestRenderMode = true` 后再做同样操作，然后静止放在桌上 10 秒看 FPS 或渲染次数变化。

<details>
<summary>观察重点</summary>

开启 `requestRenderMode = true` 后，当你松开鼠标画面静止不动时，场景会停止持续重绘（FPS 调试标签的数字会降下来，这不代表卡，恰恰代表 GPU 休息不再空转了！）；一旦你开始拖动或执行 `flyTo`，FPS 会立即恢复。这正是移动端省电防烫手最有效的机制。

</details>

## 九、下一步去哪学？ {#next-steps}

到这里你已经跑通了「二维地图 → 三维地球 → 数据加载 → 手机适配」的完整前端链路。建议接下来按兴趣深入：

1. **想把 Cesium 玩得更细（Entity 和 Primitive 区别、时间动态轨迹、材质特效）**：阅读 [Cesium 核心架构与渲染交互](/gis/cesium-core#architecture)。
2. **想做倾斜摄影城市级三维可视化、模型轻量化与 3D Tiles 调度**：阅读 [3D Tiles 规范、轻量化与大规模场景优化](/gis/cesium-advanced#lod-sse)。
3. **想处理城市大量 POI/面数据、让空间查询秒开**：回到 [第 2 课：GIS 工具链与空间数据库](/gis/gis-toolchain-start) 的空间 SQL 与矢量切片部分，并参考 [空间数据库与 WebGIS 空间分析进阶](/gis/postgis-spatial-analysis#vector-tiles-mvt)。
4. **模型加载慢、帧率低想系统定位瓶颈**：阅读 [Web 空间计算与图形底层性能工程](/gis/web-spatial-perf#cpu-vs-gpu-profiling)。
