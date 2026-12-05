import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pinyin } from "pinyin-pro";
import { applyDomainPatches } from "../shared/catalog/patches.ts";
import { buildCatalogRelations } from "../shared/catalog/relations.ts";
import {
  canonicalDomainFileSchema,
  idRegistryFileSchema,
  ingredientTaxonomyFileSchema,
  mediaManifestSchema,
  patchFileSchema,
  type CatalogEntity,
  type CreatureEntity,
  type ExploreEntity,
  type FloraEntity,
  type FurnitureEntity,
  type NeighborEntity,
  type OutfitEntity,
  type RecipeEntity,
  type SearchIndexEntry,
} from "../shared/catalog/schema.ts";
import {
  creatureSubCategoryLabels,
  exploreCategoryLabels,
  floraSubCategoryLabels,
} from "../shared/catalog/search.ts";
import { catalogDomains, getEntityCanonicalPath, type CatalogDomain } from "../shared/routes.ts";

const ROOT = process.cwd();
const CANONICAL_DIR = path.join(ROOT, "data", "canonical");
const PATCHES_DIR = path.join(ROOT, "data", "patches");
const IDS_DIR = path.join(ROOT, "data", "ids");
const TAXONOMY_PATH = path.join(ROOT, "data", "taxonomy", "ingredient-tags.json");
const MEDIA_MANIFEST_PATH = path.join(ROOT, "data", "media-manifest.json");
const PUBLIC_DATA_DIR = path.join(ROOT, "public", "data");
const GENERATED_DIR = path.join(ROOT, "app", "generated");
const SHARED_GENERATED_ROUTES = path.join(ROOT, "shared", "catalog", "generated-routes.ts");

function writeHashedJson(name: string, payload: unknown): { filename: string; url: string } {
  const json = JSON.stringify(payload);
  const hash = createHash("sha256").update(json).digest("hex").slice(0, 8);
  const filename = `${name}.${hash}.json`;
  writeFileSync(path.join(PUBLIC_DATA_DIR, filename), json);
  return { filename, url: `/data/${filename}` };
}

function buildPinyinFields(text: string): { pinyin: string; initials: string } {
  const full = pinyin(text, { toneType: "none", type: "array", nonZh: "consecutive" })
    .join("")
    .toLowerCase();
  const initials = pinyin(text, { pattern: "first", toneType: "none", type: "array" })
    .join("")
    .toLowerCase();
  return { pinyin: full, initials };
}

function buildSubtitle(entity: CatalogEntity): string {
  switch (entity.domain) {
    case "recipes": {
      const parts: string[] = [];
      if (entity.cookware) parts.push(entity.cookware);
      if (entity.energy !== null) parts.push(`${entity.energy} 力气`);
      if (entity.buff) parts.push(entity.buff.raw);
      return parts.join(" · ") || entity.difficulty || "料理菜谱";
    }
    case "creatures": {
      const spawn = entity.spawns[0];
      const parts = [
        creatureSubCategoryLabels[entity.subCategory],
        spawn?.region,
        spawn?.habitat,
      ].filter(Boolean);
      return parts.join(" · ");
    }
    case "flora": {
      const parts = [
        floraSubCategoryLabels[entity.subCategory],
        entity.variants.length > 0 ? `${entity.variants.length} 种形态` : null,
        entity.regionTag,
      ].filter(Boolean);
      return parts.join(" · ");
    }
    case "neighbors": {
      return [entity.galaxy, entity.role, entity.birthday].filter(Boolean).join(" · ") || "友邻";
    }
    case "explore": {
      return (
        [exploreCategoryLabels[entity.exploreCategory], entity.subType, entity.rewards]
          .filter(Boolean)
          .join(" · ") || "探索资料"
      );
    }
    case "furniture": {
      const parts = [
        entity.furnitureCategory,
        entity.setName ? `${entity.setName}套组` : null,
        entity.craftMaterials.length > 0 ? "可制作" : null,
      ].filter(Boolean);
      return parts.join(" · ") || "家具";
    }
    case "outfits": {
      const parts = [
        entity.outfitCategory,
        entity.styles.slice(0, 2).join("/"),
        entity.setName ? `${entity.setName}套装` : null,
      ].filter(Boolean);
      return parts.join(" · ") || "服饰";
    }
  }
}

function buildKeywords(entity: CatalogEntity): string[] {
  const words = new Set<string>(entity.tags);
  if (entity.acquisition) words.add(entity.acquisition);
  if (entity.domain === "recipes") {
    if (entity.cookware) words.add(entity.cookware);
    if (entity.difficulty) words.add(entity.difficulty);
    if (entity.regionTag) words.add(entity.regionTag);
    if (entity.neighborSource) words.add(entity.neighborSource);
    if (entity.buff) {
      words.add(entity.buff.name);
      words.add(entity.buff.raw);
    }
    for (const dt of entity.dishTypes) words.add(dt);
    for (const slot of entity.ingredients) {
      words.add(slot.label);
      for (const opt of slot.options ?? []) words.add(opt.label);
    }
  } else if (entity.domain === "creatures") {
    if (entity.series) words.add(entity.series);
    if (entity.speciesType) words.add(entity.speciesType);
    if (entity.scientificName) words.add(entity.scientificName);
    for (const sp of entity.spawns) {
      if (sp.region) words.add(sp.region);
      if (sp.habitat) words.add(sp.habitat);
      for (const s of sp.seasons) words.add(s);
    }
  } else if (entity.domain === "flora") {
    if (entity.regionTag) words.add(entity.regionTag);
    if (entity.color) words.add(entity.color);
    for (const v of entity.variants) words.add(v.name);
  } else if (entity.domain === "neighbors") {
    if (entity.nickname) words.add(entity.nickname);
    if (entity.role) words.add(entity.role);
    if (entity.galaxy) words.add(entity.galaxy);
    for (const f of entity.favoriteItems) words.add(f);
    for (const t of entity.likedTags) words.add(t);
    for (const t of entity.dislikedTags) words.add(t);
  } else if (entity.domain === "explore") {
    if (entity.code) words.add(entity.code);
    if (entity.rewards) words.add(entity.rewards);
    if (entity.subType) words.add(entity.subType);
  } else if (entity.domain === "furniture") {
    if (entity.furnitureCategory) words.add(entity.furnitureCategory);
    if (entity.setName) words.add(entity.setName);
    for (const m of entity.materials) words.add(m);
    for (const c of entity.colors) words.add(c);
    for (const cm of entity.craftMaterials) words.add(cm.name);
  } else if (entity.domain === "outfits") {
    if (entity.outfitCategory) words.add(entity.outfitCategory);
    if (entity.setName) words.add(entity.setName);
    for (const s of entity.styles) words.add(s);
    for (const c of entity.colors) words.add(c);
    for (const m of entity.materials) words.add(m);
  }
  return [...words];
}

function resolveEntityCrossLinks(allEntities: CatalogEntity[]): void {
  const ingredientTargetsByName = new Map<string, CatalogEntity>();
  for (const entity of allEntities) {
    if (entity.domain === "flora" || entity.domain === "creatures") {
      if (!ingredientTargetsByName.has(entity.name)) {
        ingredientTargetsByName.set(entity.name, entity);
      }
      for (const alias of entity.aliases) {
        if (!ingredientTargetsByName.has(alias)) {
          ingredientTargetsByName.set(alias, entity);
        }
      }
      if (entity.domain === "flora") {
        for (const variant of entity.variants) {
          if (!ingredientTargetsByName.has(variant.name)) {
            ingredientTargetsByName.set(variant.name, entity);
          }
        }
      }
    }
  }

  for (const entity of allEntities) {
    if (entity.domain === "recipes") {
      for (const slot of entity.ingredients) {
        if (slot.kind === "entity" && !slot.ref) {
          const matched = ingredientTargetsByName.get(slot.label);
          if (matched) slot.ref = matched.id;
        } else if (slot.kind === "any-of" && slot.options) {
          for (const opt of slot.options) {
            if (opt.kind === "entity" && !opt.ref) {
              const matched = ingredientTargetsByName.get(opt.label);
              if (matched) opt.ref = matched.id;
            }
          }
        }
      }
    } else if (entity.domain === "furniture") {
      for (const mat of entity.craftMaterials) {
        if (!mat.ref) {
          const matched = ingredientTargetsByName.get(mat.name);
          if (matched) mat.ref = matched.id;
        }
      }
    }
  }
}

function main() {
  const taxonomy = ingredientTaxonomyFileSchema.parse(
    JSON.parse(readFileSync(TAXONOMY_PATH, "utf8")),
  );
  const mediaManifest = existsSync(MEDIA_MANIFEST_PATH)
    ? mediaManifestSchema.parse(JSON.parse(readFileSync(MEDIA_MANIFEST_PATH, "utf8")))
    : { schemaVersion: 1 as const, assets: {} };

  const allEntities: CatalogEntity[] = [];
  const byDomain = new Map<CatalogDomain, CatalogEntity[]>();
  const legacyIdMap: Record<string, string> = {};
  const stalePatchCountByDomain: Record<string, number> = {};

  if (existsSync(IDS_DIR)) {
    for (const file of readdirSync(IDS_DIR)
      .filter((f) => f.endsWith(".json"))
      .sort()) {
      const reg = idRegistryFileSchema.parse(
        JSON.parse(readFileSync(path.join(IDS_DIR, file), "utf8")),
      );
      for (const entry of reg.entries) {
        for (const legacyId of entry.legacyIds) {
          legacyIdMap[legacyId] = entry.id;
        }
      }
    }
  }

  for (const domainDef of catalogDomains) {
    const canonicalPath = path.join(CANONICAL_DIR, `${domainDef.domain}.json`);
    if (!existsSync(canonicalPath)) continue;

    const canonical = canonicalDomainFileSchema.parse(
      JSON.parse(readFileSync(canonicalPath, "utf8")),
    );
    const patchPath = path.join(PATCHES_DIR, `${domainDef.domain}.json`);
    const patches = existsSync(patchPath)
      ? patchFileSchema.parse(JSON.parse(readFileSync(patchPath, "utf8"))).patches
      : [];

    const merged = applyDomainPatches(canonical.items, patches);
    if (merged.conflicts.length > 0) {
      console.error(`[build-catalog] 补丁冲突 (${domainDef.domain}):`);
      for (const conflict of merged.conflicts) {
        console.error(
          `  - [${conflict.patchId}] ${conflict.entityId} (${conflict.path ?? "-"}): ${conflict.reason}`,
        );
      }
      process.exit(1);
    }

    stalePatchCountByDomain[domainDef.domain] = merged.staleWarnings.length;
    byDomain.set(domainDef.domain, merged.items);
    allEntities.push(...merged.items);
  }

  // Link concrete recipe ingredient labels and furniture craft materials to flora/creature IDs
  resolveEntityCrossLinks(allEntities);

  rmSync(PUBLIC_DATA_DIR, { recursive: true, force: true });
  mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
  mkdirSync(GENERATED_DIR, { recursive: true });

  const shardUrls: Partial<Record<CatalogDomain, string>> = {};
  const domainCounts: Partial<Record<CatalogDomain, number>> = {};
  const catalogIdsByDomain: Partial<Record<CatalogDomain, string[]>> = {};
  const staticDetailPaths: string[] = [];

  for (const [domain, items] of byDomain.entries()) {
    const { url } = writeHashedJson(domain, items);
    shardUrls[domain] = url;
    domainCounts[domain] = items.length;
    catalogIdsByDomain[domain] = items.map((item) => item.id);

    const routeDef = catalogDomains.find((d) => d.domain === domain);
    if (routeDef?.status === "active" && routeDef.hasStaticDetailPages) {
      for (const item of items) {
        staticDetailPaths.push(getEntityCanonicalPath(domain, item.slug));
      }
    }
  }

  const relations = buildCatalogRelations(allEntities, taxonomy.tags);
  const relationsShard = writeHashedJson("relations", relations);
  const taxonomyShard = writeHashedJson("taxonomy", taxonomy.tags);

  const searchIndex: SearchIndexEntry[] = allEntities.map((entity) => {
    const py = buildPinyinFields(entity.name);
    return {
      id: entity.id,
      slug: entity.slug,
      domain: entity.domain,
      path: getEntityCanonicalPath(entity.domain, entity.slug),
      name: entity.name,
      enName: entity.enName,
      aliases: entity.aliases,
      pinyin: py.pinyin,
      initials: py.initials,
      keywords: buildKeywords(entity),
      quality: entity.quality,
      icon: entity.icon,
      versionStatus: entity.versionStatus,
      subtitle: buildSubtitle(entity),
    };
  });
  const searchShard = writeHashedJson("search-index", searchIndex);

  const mediaUrlMap: Record<string, string> = {};
  for (const [id, asset] of Object.entries(mediaManifest.assets)) {
    mediaUrlMap[id] = `/media/${asset.filename}`;
  }

  const smallDomains = new Set<CatalogDomain>([
    "recipes",
    "creatures",
    "flora",
    "neighbors",
    "explore",
  ]);
  const pinyinMap: Record<string, { pinyin: string; initials: string }> = {};
  const entityLinkById: Record<string, { name: string; path: string; domain: CatalogDomain }> = {};
  const entityLinkByName: Record<
    string,
    { id: string; name: string; path: string; domain: CatalogDomain }
  > = {};

  for (const entry of searchIndex) {
    if (smallDomains.has(entry.domain)) {
      pinyinMap[entry.id] = { pinyin: entry.pinyin, initials: entry.initials };
      entityLinkById[entry.id] = { name: entry.name, path: entry.path, domain: entry.domain };
    }
    if (!entityLinkByName[entry.name]) {
      entityLinkByName[entry.name] = {
        id: entry.id,
        name: entry.name,
        path: entry.path,
        domain: entry.domain,
      };
    }
  }

  const buildHash = createHash("sha256")
    .update(
      JSON.stringify({
        shardUrls,
        relationsUrl: relationsShard.url,
        searchUrl: searchShard.url,
        taxonomyUrl: taxonomyShard.url,
      }),
    )
    .digest("hex")
    .slice(0, 12);

  const recipes = (byDomain.get("recipes") ?? []) as RecipeEntity[];
  const creatures = (byDomain.get("creatures") ?? []) as CreatureEntity[];
  const flora = (byDomain.get("flora") ?? []) as FloraEntity[];
  const neighbors = (byDomain.get("neighbors") ?? []) as NeighborEntity[];
  const explore = (byDomain.get("explore") ?? []) as ExploreEntity[];
  const furniture = (byDomain.get("furniture") ?? []) as FurnitureEntity[];
  const outfits = (byDomain.get("outfits") ?? []) as OutfitEntity[];

  const collectSortedFacets = (values: Iterable<string | null | undefined>): string[] => {
    const counts = new Map<string, number>();
    for (const v of values) {
      if (!v) continue;
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh-CN"))
      .map(([v]) => v);
  };

  const furnitureFacets = {
    categories: collectSortedFacets(furniture.map((f) => f.furnitureCategory)),
    materials: collectSortedFacets(furniture.flatMap((f) => f.materials)),
    colors: collectSortedFacets(furniture.flatMap((f) => f.colors)),
    craftableCount: furniture.filter((f) => f.craftMaterials.length > 0).length,
  };

  const outfitFacets = {
    categories: collectSortedFacets(outfits.map((o) => o.outfitCategory)),
    styles: collectSortedFacets(outfits.flatMap((o) => o.styles)),
    colors: collectSortedFacets(outfits.flatMap((o) => o.colors)),
  };

  const ssrExploreLucaIds = explore
    .filter((e) => e.exploreCategory === "luca-fruit")
    .map((e) => e.id);

  const manifestTs = `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { CatalogDomain } from "../../shared/routes";
import type { IngredientTag } from "../../shared/catalog/schema";

export const catalogBuildHash = ${JSON.stringify(buildHash)} as const;

export const catalogShards: {
  domains: Partial<Record<CatalogDomain, string>>;
  searchIndex: string;
  relations: string;
  taxonomy: string;
} = ${JSON.stringify(
    {
      domains: shardUrls,
      searchIndex: searchShard.url,
      relations: relationsShard.url,
      taxonomy: taxonomyShard.url,
    },
    null,
    2,
  )};

export const catalogCounts: Partial<Record<CatalogDomain, number>> = ${JSON.stringify(domainCounts, null, 2)};

export const catalogIdsByDomain: Partial<Record<CatalogDomain, readonly string[]>> = ${JSON.stringify(catalogIdsByDomain)};

export const collectibleExploreIds: readonly string[] = ${JSON.stringify(ssrExploreLucaIds)};

export const mediaUrlById: Readonly<Record<string, string>> = ${JSON.stringify(mediaUrlMap)};

export const legacyIdMap: Readonly<Record<string, string>> = ${JSON.stringify(legacyIdMap, null, 2)};

export const furnitureFacets: {
  readonly categories: readonly string[];
  readonly materials: readonly string[];
  readonly colors: readonly string[];
  readonly craftableCount: number;
} = ${JSON.stringify(furnitureFacets, null, 2)};
export const outfitFacets: {
  readonly categories: readonly string[];
  readonly styles: readonly string[];
  readonly colors: readonly string[];
} = ${JSON.stringify(outfitFacets, null, 2)};

export const ssrIngredientTags: readonly IngredientTag[] = ${JSON.stringify(taxonomy.tags)};
`;

  writeFileSync(path.join(GENERATED_DIR, "catalog-manifest.ts"), manifestTs);

  writeFileSync(
    path.join(GENERATED_DIR, "catalog-links.ts"),
    `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { CatalogDomain } from "../../shared/routes";

export const entityPinyinMap: Readonly<Record<string, { pinyin: string; initials: string }>> = ${JSON.stringify(pinyinMap)};

export const recipePinyinMap = entityPinyinMap;

export const entityLinkById: Readonly<Record<string, { name: string; path: string; domain: CatalogDomain }>> = ${JSON.stringify(entityLinkById)};

export const entityLinkByName: Readonly<Record<string, { id: string; name: string; path: string; domain: CatalogDomain }>> = ${JSON.stringify(entityLinkByName)};
`,
  );

  writeFileSync(
    path.join(GENERATED_DIR, "catalog-recipes.ts"),
    `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { RecipeEntity } from "../../shared/catalog/schema";

export const ssrRecipes: readonly RecipeEntity[] = ${JSON.stringify(recipes)};
`,
  );

  writeFileSync(
    path.join(GENERATED_DIR, "catalog-creatures.ts"),
    `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { CreatureEntity } from "../../shared/catalog/schema";

export const ssrCreatures: readonly CreatureEntity[] = ${JSON.stringify(creatures)};
`,
  );

  writeFileSync(
    path.join(GENERATED_DIR, "catalog-flora.ts"),
    `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { FloraEntity } from "../../shared/catalog/schema";

export const ssrFlora: readonly FloraEntity[] = ${JSON.stringify(flora)};
`,
  );

  writeFileSync(
    path.join(GENERATED_DIR, "catalog-neighbors.ts"),
    `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { NeighborEntity } from "../../shared/catalog/schema";

export const ssrNeighbors: readonly NeighborEntity[] = ${JSON.stringify(neighbors)};
`,
  );

  writeFileSync(
    path.join(GENERATED_DIR, "catalog-explore.ts"),
    `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { ExploreEntity } from "../../shared/catalog/schema";

export const ssrExplore: readonly ExploreEntity[] = ${JSON.stringify(explore)};
`,
  );

  writeFileSync(
    path.join(GENERATED_DIR, "catalog-previews.ts"),
    `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { FurnitureEntity, OutfitEntity } from "../../shared/catalog/schema";

export const ssrFurniturePreview: readonly FurnitureEntity[] = ${JSON.stringify(furniture.slice(0, 24))};
export const ssrOutfitsPreview: readonly OutfitEntity[] = ${JSON.stringify(outfits.slice(0, 24))};
`,
  );

  const relationsTs = `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { EntityRelations } from "../../shared/catalog/schema";

export const ssrRelations: Readonly<Record<string, EntityRelations>> = ${JSON.stringify(relations)};
`;
  writeFileSync(path.join(GENERATED_DIR, "catalog-relations.ts"), relationsTs);

  const generatedRoutesTs = `// Generated by scripts/build-catalog.ts — do not edit manually.
export const generatedDetailPaths: readonly string[] = ${JSON.stringify(staticDetailPaths, null, 2)};
`;
  writeFileSync(SHARED_GENERATED_ROUTES, generatedRoutesTs);

  console.log(
    `[build-catalog] ok | hash=${buildHash} | entities=${allEntities.length} | staticDetailPages=${staticDetailPaths.length} | stalePatches=${Object.values(stalePatchCountByDomain).reduce((a, b) => a + b, 0)}`,
  );
}

main();
