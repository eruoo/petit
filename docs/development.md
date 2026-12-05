# 开发指南

## 技术栈

| 范围         | 选择与配置入口                                                                                      |
| ------------ | --------------------------------------------------------------------------------------------------- |
| 应用         | Nuxt 4、Vue 3、TypeScript，配置见 `nuxt.config.ts`、`tsconfig.json`。                               |
| 渲染         | SSG，`pnpm build` 先执行 `pnpm data:build`，再生成 `.output/public` 和 Cloudflare Build Output。    |
| 样式         | Tailwind CSS 4、`petit-ui`，入口为 `app/assets/css/main.css`。                                      |
| 交互组件     | Reka UI，通过 `reka-ui/nuxt` 按需自动导入。                                                         |
| 数据校验     | Zod；统一图鉴模型与三方补丁见 `shared/catalog/` 和[图鉴数据契约](catalog-data.md)。                 |
| 离线采集辅助 | `sharp`（确定性 WebP 转码，仅离线采集使用）、`pinyin-pro`（编译期生成搜索拼音，不进入前端运行包）。 |
| 代码检查     | Oxlint、Oxfmt、Nuxt 类型检查。                                                                      |
| 测试         | Vitest、Nuxt Test Utils、Vue Test Utils、happy-dom、Playwright。                                    |
| 静态托管     | cf CLI、Cloudflare Workers Static Assets，配置见 `cloudflare.config.ts`、`wrangler.config.ts`。     |

依赖的准确版本由 `package.json` 和 `pnpm-lock.yaml` 锁定。系统架构见[系统架构](architecture.md)。

## 环境与安装

使用 Node.js 24，pnpm 版本以根目录 `package.json` 的 `packageManager` 为准：

```sh
pnpm install
```

`prepare` 会自动执行 `pnpm data:build && nuxt prepare && simple-git-hooks`，确保全新检出后可直接运行 `pnpm dev`、`pnpm typecheck` 与 `pnpm test`。`pnpm-workspace.yaml` 严格管理 `allowBuilds`（包含 `esbuild`、`sharp`、`vue-demi`、`workerd`）。

## 常用命令

| 命令                   | 用途                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| `pnpm dev`             | 先生成编译期数据分片与清单，再启动 Nuxt 开发服务（默认 `http://localhost:3000`）。         |
| `pnpm data:ingest`     | 离线同步外部社区源（`xbgdwiki.com`），更新 `data/canonical/`、`data/ids/` 与 WebP 图标。   |
| `pnpm data:build`      | 纯离线合并底表与补丁，生成带内容哈希的 `public/data/`、`app/generated/` 与预渲染路由清单。 |
| `pnpm data:diff`       | 输出各领域覆盖率、跨图鉴反查覆盖、三测归档对比与补丁状态报告。                             |
| `pnpm data:crosscheck` | 可选只读核对次级公开站（`petitplanetdb.wiki`）的公测兑换码与友邻名单差异（支持缓存回退）。 |
| `pnpm data:check`      | 校验所有底表 Zod schema、ID 唯一性、三方补丁冲突、孤儿补丁、食材标签引用与媒体文件哈希。   |
| `pnpm check`           | 依次执行 `data:check`、`data:build`、`lint`、`format:check`、`typecheck` 与 `test`。       |
| `pnpm test`            | 运行 Vitest 单元测试。                                                                     |
| `pnpm test:e2e`        | 构建静态站点后运行 Chromium 端到端测试。                                                   |
| `pnpm build`           | 执行 `data:build`、`nuxt generate --preset static` 与 `cf-wrangler build`。                |
| `pnpm preview`         | 通过 `cf-wrangler dev` 本地预览静态构建产物（默认端口 8787）。                             |
| `pnpm deploy`          | 重新构建并通过 `cf deploy --prebuilt` 发布到 Cloudflare。                                  |

`scripts/*.ts` 直接使用 Node.js 原生 TypeScript 支持运行，不引入额外 TS 运行器。

## 测试

- `tests/unit/catalog-schema.test.ts`：覆盖统一 schema、三方补丁合并（正常/冲突/过时/孤儿）、食材标签匹配与双向关系图。
- `tests/unit/catalog-search.test.ts`：覆盖多关键词、拼音/首字母搜索、厨具/分类筛选与未知力气排序垫底。
- `tests/unit/phase2-filters.test.ts`：覆盖生物季节/昼夜/天气/地区组合筛选、作物 5 形态聚合检索、友邻星系/礼物筛选与探索分类。
- `tests/unit/phase3-catalog.test.ts`：覆盖家具分类/材质/配色/可合成蓝图筛选、服饰部位/风格/配色筛选、`usedInFurnitureCraft` 材料反查与 `sameSetItems` 同套组关联。
- `tests/unit/checklist.test.ts`：覆盖 `petit.checklist.v1` 序列化、`legacyIds` 迁移、合并/覆盖导入与损坏 JSON 容错。
- `tests/e2e/handbook-recipes.spec.ts`：覆盖首页门户、旧首页查询参数重定向、料理搜索/筛选/视图切换、抽屉 `pushState` 与刷新直达静态详情页、全局 `Cmd+K` 搜索、收集状态持久化与移动端布局。
- `tests/e2e/phase2-domains.spec.ts`：覆盖生物环境快筛与静态详情页、作物 5 形态变体与双向料理跳转、友邻偏爱礼物与秘制料理联动、探索兑换码/星系跳转与 `/checklist` 进度中心。
- `tests/e2e/phase3-large-catalogs.spec.ts`：覆盖家具懒加载分片、蓝图筛选、48 条分块加载、`?item=` 抽屉深链与合成材料跳 `/flora/[slug]`；服饰风格/部位筛选、同套装抽屉切换与全站搜索直达家具/服饰。
- `tests/e2e/seo.spec.ts`：覆盖核心栏目与静态详情页的无脚本元数据、`robots.txt`、`sitemap.xml`、尾斜杠重定向与 404。
- `tests/e2e/about.spec.ts`：覆盖关于页来源署名、版本标识说明与收集记录导入导出。

## 环境变量与部署

- `NUXT_PUBLIC_SITE_URL`：可选，覆盖默认正式域名 `https://petit.eruoo.dev`。设置为空字符串时省略 canonical/og:url/sitemap。
- `NUXT_PUBLIC_MEDIA_BASE_URL`：可选，默认空字符串（同源 `/media/`）；若未来迁至 Cloudflare R2 可配置为独立媒体域名。
- Cloudflare Workers Builds 使用构建命令 `pnpm check && pnpm build` 与部署命令 `pnpm exec cf deploy --prebuilt`。

## Git hooks

`pre-commit` 执行 `pnpm check`。生成目录（`public/data/`、`app/generated/`、`shared/catalog/generated-routes.ts`、`.cache/`）已加入 `.gitignore`、`.oxfmtrc.json` 与 `oxlint.config.ts`，不污染提交。
