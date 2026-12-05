import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { applyDomainPatches, type PatchApplicationResult } from "../../shared/catalog/patches.ts";
import {
  canonicalDomainFileSchema,
  patchFileSchema,
  type CatalogEntity,
} from "../../shared/catalog/schema.ts";
import type { CatalogDomain } from "../../shared/routes.ts";

export function loadMergedDomainCatalog(
  rootDir: string,
  domain: CatalogDomain,
): PatchApplicationResult<CatalogEntity> | null {
  const canonicalPath = path.join(rootDir, "data", "canonical", `${domain}.json`);
  if (!existsSync(canonicalPath)) return null;

  const canonical = canonicalDomainFileSchema.parse(
    JSON.parse(readFileSync(canonicalPath, "utf8")),
  );
  const patchPath = path.join(rootDir, "data", "patches", `${domain}.json`);
  const patches = existsSync(patchPath)
    ? patchFileSchema.parse(JSON.parse(readFileSync(patchPath, "utf8"))).patches
    : [];

  return applyDomainPatches(canonical.items, patches);
}
