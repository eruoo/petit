# 图鉴数据契约

所有领域共享 `shared/catalog/schema.ts` 的严格 Zod schema，支持以下 7 个领域：`recipes`、`creatures`、`flora`、`neighbors`、`furniture`、`outfits`、`explore`。

## 1. 稳定 ID 与注册表

- 每个实体拥有全局不可变 `id`（格式 `<domain>:<slug>`）与 URL 安全 `slug`。
- `data/ids/<domain>.json` 为只追加注册表，记录 `sourceKey -> { id, slug, legacyIds, aliases }`。
- 上游页面改名或合并时不改变既有 `id`/`slug`，旧 ID 记入 `legacyIds`，供本地 `petit.checklist.v1` 自动迁移。

## 2. 多形态变体、跨栏目身份与食材标签

- **Parent + `variants[]`**：作物多形态（如小麦的瘦小 / 一般 / 奇异 / 丰硕 / 梦幻果王）聚合为一个主实体，变体挂在 `variants[]`，不拆为重复顶层条目。
- **跨栏目身份（`facets`）**：鱼、作物等实体通过 `facets` 声明兼任 `ingredient` / `gift` / `craft-material` / `collectible`，避免在多个栏目复制节点。
- **食材类别标签（`data/taxonomy/ingredient-tags.json`）**：将“水果”“紫色水果”“鱼类”“谷物”等建模为一等 `tag:` 实体；料理槽位支持 `entity` / `tag` / `any-of` / `unknown` 及可选 `minQuality`，反向关联严格区分 `usedInRecipesDirect`（直接点名）与 `usedInRecipesByTag`（类别可替代）。

## 3. 三方合并补丁（`data/patches/<domain>.json`）

- 支持 `override`、`add`、`exclude` 三种操作；`override` 必须提供 `path` 与 `expectedBase`（打补丁时上游的原始值）。
- `shared/catalog/patches.ts` 与 `pnpm data:check` 强制执行三方合并检查：
  - `upstream === expectedBase`：正常应用补丁。
  - `upstream === value`：报告补丁已过时（`stale` 警告，提示清理）。
  - `upstream !== expectedBase && upstream !== value`：**三方冲突，报错中断**。
  - 目标 `entityId` 在上游消失：**孤儿补丁，报错中断**。

## 4. 版本核验标识（`versionStatus`）

- `ob-verified`：公测已核实。
- `ob-unverified`：来自社区基线，待公测实测核验。
- `cbt-only`：仅测试版资料，公测是否实装待确认。
- 字段级未知统一用 `null`（如 `energy: null`），严禁填 `0` 冒充未知，排序时未知力气固定垫底。
