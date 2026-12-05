# Petit v2 系统架构

Petit 是面向《星布谷地》（Petit Planet）2026 年公测版本的非官方纯静态全量资料查询站，沿用 Nuxt 4 + Vue 3 + TypeScript + Tailwind CSS 4 + `petit-ui` + Reka UI + Zod + Cloudflare Workers Static Assets，零后端服务、零数据库。

## 单向数据流

```text
  [离线采集 scripts/ingest-xbgdwiki.ts]   (联网，可断点缓存至 .cache/ingest/)
       │  xbgdwiki.com/api/pages/*  +  本地归档高清图（archive/cbt3-recipes）
       ▼
  [标准化底表 data/canonical/<domain>.json]  +  [ID 注册表 data/ids/<domain>.json]
  [确定性 WebP public/media/<hash12>.webp]  +  [data/media-manifest.json]
       │
       ├──► [三方合并补丁 data/patches/<domain>.json]  (人工公测校准，不随重同步丢失)
       ▼
  [离线编译 scripts/build-catalog.ts]   (纯离线，pnpm build / dev / check 前置执行)
       │
       ├──► public/data/<domain>.<hash8>.json      (带内容哈希，防发版缓存撕裂，不入仓)
       ├──► public/data/search-index.<hash8>.json  (含拼音与首字母，全局搜索使用)
       ├──► public/data/relations.<hash8>.json     (双向关联图谱)
       ├──► app/generated/catalog-manifest.ts      (轻量全局元数据、分片哈希与筛选项)
       ├──► app/generated/catalog-<domain>.ts      (按栏目拆分的独立模块，避免单 chunk 膨胀)
       ├──► app/generated/catalog-relations.ts     (仅服务端 SSG 按页读取，不打入客户端包)
       └──► shared/catalog/generated-routes.ts     (静态详情页预渲染与 sitemap 清单)
       ▼
  [Nuxt 4 SSG]  ──► .output/public  ──► Cloudflare Workers Static Assets
```

## 路由与渲染边界

- **路由单一事实来源**：`shared/routes.ts` 维护全站 7 大栏目定义（`/recipes`、`/creatures`、`/flora`、`/neighbors`、`/explore`、`/furniture`、`/outfits` 与 `/checklist` 已全部激活），供页头导航、`nuxt.config.ts` 预渲染清单、`server/routes/sitemap.xml.get.ts` 与 SEO 测试共用。
- **核心栏目静态详情页 + 站内抽屉增强**：料理、生物、种植采集、友邻 4 个核心栏目在构建时生成规范静态详情页（如 `/recipes/<slug>`），确保无脚本抓取与分享预览完整；列表内普通点击拦截导航，打开 Reka UI 抽屉并通过 `history.pushState` 更新为规范 URL，刷新或直链访问直接落到静态详情页。
- **海量图鉴分片懒加载与分块渲染**：家具（890 条）与服饰（590 条）不生成独立静态详情页，首屏通过 `ssrFurniturePreview` / `ssrOutfitsPreview` 提供 24 条预渲染预览与 `<link rel="preload" as="fetch">` 预加载，客户端挂载后按需拉取带内容哈希的 `/data/furniture.<hash>.json`、`/data/outfits.<hash>.json` 与 `/data/relations.<hash>.json`，列表采用 48 条分块渐进展开与 `content-visibility: auto`，详情通过 `?item=<slug>` 抽屉深链与同套组双向跳转承载。
- **旧首页链接兼容**：首页 `/` 升级为全站总览门户后，客户端挂载时自动识别旧菜谱查询参数（`q`、`category`、`sort`、`ingredient`）并跳转至 `/recipes`。

## 媒体资产与本地收集

- **媒体托管（Option A）**：图标在 `data:ingest` 阶段通过 `sharp` 确定性转码为无元数据 WebP（`<= 256px`、不放大原图），内容寻址保存于 `public/media/<sha256_12>.webp`，清单由 `data/media-manifest.json` 校验哈希与字节数。预留 `NUXT_PUBLIC_MEDIA_BASE_URL` 环境变量以便未来超 ~100 MB 时平滑切换至 Cloudflare R2。
- **本地收集追踪**：`useChecklist` 将勾选记录保存在浏览器 `localStorage`（`petit.checklist.v1`），支持 `legacyIds` 自动迁移、多标签页 `storage` 同步与 `/checklist`、`/about` 页面 JSON 导出/导入，不上传任何服务器。
