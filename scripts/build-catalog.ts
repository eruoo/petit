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
  type RecipeEntity,
  type SearchIndexEntry,
} from "../shared/catalog/schema.ts";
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
  if (entity.domain === "recipes") {
    const parts: string[] = [];
    if (entity.cookware) parts.push(entity.cookware);
    if (entity.energy !== null) parts.push(`${entity.energy} 力气`);
    if (entity.buff) parts.push(entity.buff.raw);
    return parts.join(" · ") || entity.difficulty || "料理菜谱";
  }
  return entity.tags.slice(0, 3).join(" · ") || entity.domain;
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
  }
  return [...words];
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

  // Clean and recreate generated output dirs
  rmSync(PUBLIC_DATA_DIR, { recursive: true, force: true });
  mkdirSync(PUBLIC_DATA_DIR, { recursive: true });
  mkdirSync(GENERATED_DIR, { recursive: true });

  const shardUrls: Partial<Record<CatalogDomain, string>> = {};
  const domainCounts: Partial<Record<CatalogDomain, number>> = {};
  const staticDetailPaths: string[] = [];

  for (const [domain, items] of byDomain.entries()) {
    const { url } = writeHashedJson(domain, items);
    shardUrls[domain] = url;
    domainCounts[domain] = items.length;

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

  const pinyinMap: Record<string, { pinyin: string; initials: string }> = {};
  for (const entry of searchIndex) {
    pinyinMap[entry.id] = { pinyin: entry.pinyin, initials: entry.initials };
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

  const manifestTs = `// Generated by scripts/build-catalog.ts — do not edit manually.
import type { CatalogDomain } from "../../shared/routes";
import type { EntityRelations, IngredientTag, RecipeEntity, SearchIndexEntry } from "../../shared/catalog/schema";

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

export const mediaUrlById: Readonly<Record<string, string>> = ${JSON.stringify(mediaUrlMap, null, 2)};

export const legacyIdMap: Readonly<Record<string, string>> = ${JSON.stringify(legacyIdMap, null, 2)};

export const recipePinyinMap: Readonly<Record<string, { pinyin: string; initials: string }>> = ${JSON.stringify(pinyinMap, null, 2)};

export const ssrRecipes: readonly RecipeEntity[] = ${JSON.stringify(recipes)};

export const ssrIngredientTags: readonly IngredientTag[] = ${JSON.stringify(taxonomy.tags)};

export const ssrRelations: Readonly<Record<string, EntityRelations>> = ${JSON.stringify(relations)};

export const ssrSearchIndex: readonly SearchIndexEntry[] = ${JSON.stringify(searchIndex)};
`;

  writeFileSync(path.join(GENERATED_DIR, "catalog-manifest.ts"), manifestTs);

  const generatedRoutesTs = `// Generated by scripts/build-catalog.ts — do not edit manually.
export const generatedDetailPaths: readonly string[] = ${JSON.stringify(staticDetailPaths, null, 2)};
`;
  writeFileSync(SHARED_GENERATED_ROUTES, generatedRoutesTs);

  console.log(
    `[build-catalog] ok | hash=${buildHash} | entities=${allEntities.length} | staticDetailPages=${staticDetailPaths.length} | stalePatches=${Object.values(stalePatchCountByDomain).reduce((a, b) => a + b, 0)}`,
  );
}

main();
