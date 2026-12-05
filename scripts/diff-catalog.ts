import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { applyDomainPatches } from "../shared/catalog/patches.ts";
import { canonicalDomainFileSchema, patchFileSchema } from "../shared/catalog/schema.ts";
import { catalogDomains } from "../shared/routes.ts";

const ROOT = process.cwd();
const CANONICAL_DIR = path.join(ROOT, "data", "canonical");
const PATCHES_DIR = path.join(ROOT, "data", "patches");

function main() {
  console.log("=== Petit Catalog Coverage & Patch Report ===");
  for (const def of catalogDomains) {
    const canonicalPath = path.join(CANONICAL_DIR, `${def.domain}.json`);
    if (!existsSync(canonicalPath)) {
      console.log(`- ${def.domain.padEnd(10)} (${def.status}): [not ingested yet]`);
      continue;
    }
    const canonical = canonicalDomainFileSchema.parse(
      JSON.parse(readFileSync(canonicalPath, "utf8")),
    );
    const patchPath = path.join(PATCHES_DIR, `${def.domain}.json`);
    const patches = existsSync(patchPath)
      ? patchFileSchema.parse(JSON.parse(readFileSync(patchPath, "utf8"))).patches
      : [];
    const res = applyDomainPatches(canonical.items, patches);

    const verified = res.items.filter((i) => i.versionStatus === "ob-verified").length;
    const unverified = res.items.filter((i) => i.versionStatus === "ob-unverified").length;
    const cbtOnly = res.items.filter((i) => i.versionStatus === "cbt-only").length;
    const withIcon = res.items.filter((i) => i.icon !== null).length;

    console.log(
      `- ${def.domain.padEnd(10)} (${def.status}): total=${res.items.length}, icon=${withIcon}/${res.items.length}, verified=${verified}, unverified=${unverified}, cbtOnly=${cbtOnly}, patches=${res.appliedPatchIds.length}, stale=${res.staleWarnings.length}, conflicts=${res.conflicts.length}`,
    );
  }
}

main();
