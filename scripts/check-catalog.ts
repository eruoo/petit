import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { applyDomainPatches } from "../shared/catalog/patches.ts";
import { buildCatalogRelations } from "../shared/catalog/relations.ts";
import {
  canonicalDomainFileSchema,
  idRegistryFileSchema,
  ingredientTaxonomyFileSchema,
  mediaManifestSchema,
  patchFileSchema,
  type CatalogEntity,
} from "../shared/catalog/schema.ts";
import { catalogDomains } from "../shared/routes.ts";

const ROOT = process.cwd();
const CANONICAL_DIR = path.join(ROOT, "data", "canonical");
const PATCHES_DIR = path.join(ROOT, "data", "patches");
const IDS_DIR = path.join(ROOT, "data", "ids");
const TAXONOMY_PATH = path.join(ROOT, "data", "taxonomy", "ingredient-tags.json");
const MEDIA_MANIFEST_PATH = path.join(ROOT, "data", "media-manifest.json");
const MEDIA_DIR = path.join(ROOT, "public", "media");

function main() {
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. Validate taxonomy
  const taxonomy = ingredientTaxonomyFileSchema.parse(
    JSON.parse(readFileSync(TAXONOMY_PATH, "utf8")),
  );
  const tagIds = new Set<string>();
  for (const tag of taxonomy.tags) {
    if (tagIds.has(tag.id)) errors.push(`Duplicate ingredient tag ID: ${tag.id}`);
    tagIds.add(tag.id);
  }

  // 2. Validate media manifest & on-disk WebP hashes
  const mediaManifest = existsSync(MEDIA_MANIFEST_PATH)
    ? mediaManifestSchema.parse(JSON.parse(readFileSync(MEDIA_MANIFEST_PATH, "utf8")))
    : { schemaVersion: 1 as const, assets: {} };

  const referencedMediaFiles = new Set<string>();
  for (const [assetId, asset] of Object.entries(mediaManifest.assets)) {
    if (assetId !== asset.id) {
      errors.push(`Media asset key mismatch: ${assetId} !== ${asset.id}`);
    }
    referencedMediaFiles.add(asset.filename);
    const filePath = path.join(MEDIA_DIR, asset.filename);
    if (!existsSync(filePath)) {
      errors.push(`Missing media file on disk: public/media/${asset.filename}`);
      continue;
    }
    const buf = readFileSync(filePath);
    if (buf.length !== asset.bytes) {
      errors.push(
        `Media byte size mismatch for ${asset.filename}: expected ${asset.bytes}, got ${buf.length}`,
      );
    }
    const actualSha = createHash("sha256").update(buf).digest("hex");
    if (actualSha !== asset.sha256) {
      errors.push(`Media sha256 mismatch for ${asset.filename}`);
    }
  }

  if (existsSync(MEDIA_DIR)) {
    for (const file of readdirSync(MEDIA_DIR)) {
      if (file.startsWith(".")) continue;
      if (!referencedMediaFiles.has(file)) {
        errors.push(`Unreferenced orphan media file in public/media/${file}`);
      }
    }
  }

  // 3. Validate ID registries, canonical files, and 3-way patches
  const seenEntityIds = new Set<string>();
  const allEntities: CatalogEntity[] = [];

  for (const domainDef of catalogDomains) {
    const idPath = path.join(IDS_DIR, `${domainDef.domain}.json`);
    if (existsSync(idPath)) {
      const reg = idRegistryFileSchema.parse(JSON.parse(readFileSync(idPath, "utf8")));
      const slugs = new Set<string>();
      const sourceKeys = new Set<string>();
      for (const entry of reg.entries) {
        if (slugs.has(entry.slug)) {
          errors.push(`Duplicate slug in data/ids/${domainDef.domain}.json: ${entry.slug}`);
        }
        slugs.add(entry.slug);
        if (sourceKeys.has(entry.sourceKey)) {
          errors.push(
            `Duplicate sourceKey in data/ids/${domainDef.domain}.json: ${entry.sourceKey}`,
          );
        }
        sourceKeys.add(entry.sourceKey);
      }
    }

    const canonicalPath = path.join(CANONICAL_DIR, `${domainDef.domain}.json`);
    if (!existsSync(canonicalPath)) {
      if (domainDef.status === "active") {
        errors.push(
          `Active domain "${domainDef.domain}" is missing data/canonical/${domainDef.domain}.json`,
        );
      }
      continue;
    }

    const canonical = canonicalDomainFileSchema.parse(
      JSON.parse(readFileSync(canonicalPath, "utf8")),
    );
    const patchPath = path.join(PATCHES_DIR, `${domainDef.domain}.json`);
    const patches = existsSync(patchPath)
      ? patchFileSchema.parse(JSON.parse(readFileSync(patchPath, "utf8"))).patches
      : [];

    const applied = applyDomainPatches(canonical.items, patches);
    for (const conflict of applied.conflicts) {
      errors.push(
        `Patch conflict [${conflict.patchId}] on ${conflict.entityId} (${conflict.path ?? "-"}): ${conflict.reason}`,
      );
    }
    for (const stale of applied.staleWarnings) {
      warnings.push(
        `Stale patch [${stale.patchId}] on ${stale.entityId} (${stale.path ?? "-"}): ${stale.reason}`,
      );
    }

    const domainSlugs = new Set<string>();
    for (const entity of applied.items) {
      if (seenEntityIds.has(entity.id)) {
        errors.push(`Duplicate entity ID across catalog: ${entity.id}`);
      }
      seenEntityIds.add(entity.id);

      if (domainSlugs.has(entity.slug)) {
        errors.push(`Duplicate slug in domain ${domainDef.domain}: ${entity.slug}`);
      }
      domainSlugs.add(entity.slug);

      if (entity.icon && !mediaManifest.assets[entity.icon]) {
        errors.push(`Entity ${entity.id} references missing media asset: ${entity.icon}`);
      }

      if (entity.domain === "recipes") {
        for (const slot of entity.ingredients) {
          if (slot.kind === "tag" && slot.ref && !tagIds.has(slot.ref)) {
            errors.push(`Recipe ${entity.id} slot ${slot.slot} references unknown tag ${slot.ref}`);
          }
          for (const opt of slot.options ?? []) {
            if (opt.kind === "tag" && opt.ref && !tagIds.has(opt.ref)) {
              errors.push(`Recipe ${entity.id} option references unknown tag ${opt.ref}`);
            }
          }
        }
      }
    }

    allEntities.push(...applied.items);
  }

  // 4. Verify bidirectional relations build cleanly
  buildCatalogRelations(allEntities, taxonomy.tags);

  if (warnings.length > 0) {
    console.warn(`[check-catalog] warnings (${warnings.length}):`);
    for (const w of warnings) console.warn(`  - ${w}`);
  }

  if (errors.length > 0) {
    console.error(`[check-catalog] FAILED with ${errors.length} error(s):`);
    for (const e of errors) console.error(`  - ${e}`);
    process.exit(1);
  }

  console.log(
    `[check-catalog] OK | entities=${allEntities.length} | media=${Object.keys(mediaManifest.assets).length} | tags=${taxonomy.tags.length}`,
  );
}

main();
