import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { buildCatalogRelations, resolveEntityCrossLinks } from "../shared/catalog/relations.ts";
import { ingredientTaxonomyFileSchema, type CatalogEntity } from "../shared/catalog/schema.ts";
import { catalogDomains } from "../shared/routes.ts";
import { loadMergedDomainCatalog } from "./lib/load-catalog.ts";

const ROOT = process.cwd();
const TAXONOMY_PATH = path.join(ROOT, "data", "taxonomy", "ingredient-tags.json");

function loadArchiveCbt3RecipeNames(): Set<string> | null {
  try {
    const names = new Set<string>();
    for (const file of ["data/recipes/xiaoming-10-14.json", "data/recipes/tomorrow-09-29.json"]) {
      const raw = execFileSync("git", ["show", `archive/cbt3-recipes:${file}`], {
        encoding: "utf8",
        maxBuffer: 10 * 1024 * 1024,
        stdio: ["ignore", "pipe", "ignore"],
      });
      const parsed = JSON.parse(raw) as
        | Array<{ name?: { value?: string; raw?: string } }>
        | { recipes?: Array<{ name?: { value?: string; raw?: string } }> };
      const list = Array.isArray(parsed) ? parsed : (parsed.recipes ?? []);
      for (const item of list) {
        const n = item.name?.value ?? item.name?.raw;
        if (n) names.add(n.trim());
      }
    }
    return names;
  } catch {
    return null;
  }
}

function main() {
  const taxonomy = ingredientTaxonomyFileSchema.parse(
    JSON.parse(readFileSync(TAXONOMY_PATH, "utf8")),
  );
  const allEntities: CatalogEntity[] = [];

  console.log("=== Petit Catalog Coverage & Patch Report ===");
  for (const def of catalogDomains) {
    const res = loadMergedDomainCatalog(ROOT, def.domain);
    if (!res) {
      console.log(`- ${def.domain.padEnd(10)}: [not ingested yet]`);
      continue;
    }
    allEntities.push(...res.items);

    const verified = res.items.filter((i) => i.versionStatus === "ob-verified").length;
    const unverified = res.items.filter((i) => i.versionStatus === "ob-unverified").length;
    const cbtOnly = res.items.filter((i) => i.versionStatus === "cbt-only").length;
    const withIcon = res.items.filter((i) => i.icon !== null).length;

    console.log(
      `- ${def.domain.padEnd(10)}: total=${res.items.length}, icon=${withIcon}/${res.items.length}, verified=${verified}, unverified=${unverified}, cbtOnly=${cbtOnly}, patches=${res.appliedPatchIds.length}, stale=${res.staleWarnings.length}, conflicts=${res.conflicts.length}`,
    );
  }

  // Resolve cross-links before computing relation & link coverage
  resolveEntityCrossLinks(allEntities);

  let recipeEntitySlots = 0;
  let recipeEntitySlotsLinked = 0;
  let furnitureCraftMats = 0;
  let furnitureCraftMatsLinked = 0;

  for (const e of allEntities) {
    if (e.domain === "recipes") {
      for (const slot of e.ingredients) {
        if (slot.kind === "entity") {
          recipeEntitySlots++;
          if (slot.ref) recipeEntitySlotsLinked++;
        } else if (slot.kind === "any-of" && slot.options) {
          for (const opt of slot.options) {
            if (opt.kind === "entity") {
              recipeEntitySlots++;
              if (opt.ref) recipeEntitySlotsLinked++;
            }
          }
        }
      }
    } else if (e.domain === "furniture") {
      for (const mat of e.craftMaterials) {
        furnitureCraftMats++;
        if (mat.ref) furnitureCraftMatsLinked++;
      }
    }
  }

  const relations = buildCatalogRelations(allEntities, taxonomy.tags);
  const relValues = Object.values(relations);
  const withDirectRecipe = relValues.filter((r) => r.usedInRecipesDirect.length > 0).length;
  const withSameSet = relValues.filter((r) => r.sameSetItems.length > 0).length;
  const withCraftUse = relValues.filter((r) => r.usedInFurnitureCraft.length > 0).length;
  const withGiftLink = relValues.filter((r) => r.giftedToNeighbors.length > 0).length;

  console.log("\n=== Cross-Link & Relation Coverage ===");
  console.log(
    `- Recipe concrete ingredient slots linked: ${recipeEntitySlotsLinked}/${recipeEntitySlots}`,
  );
  console.log(
    `- Furniture craft materials linked:       ${furnitureCraftMatsLinked}/${furnitureCraftMats}`,
  );
  console.log(
    `- Entities with relations: directRecipe=${withDirectRecipe}, sameSet=${withSameSet}, usedInCraft=${withCraftUse}, giftedToNeighbors=${withGiftLink}`,
  );

  // CBT3 Archive vs Open Beta recipe diff
  const cbt3Names = loadArchiveCbt3RecipeNames();
  if (cbt3Names) {
    const obNames = new Set(allEntities.filter((e) => e.domain === "recipes").map((e) => e.name));
    const carriedOver = [...obNames].filter((n) => cbt3Names.has(n));
    const newInOb = [...obNames].filter((n) => !cbt3Names.has(n));
    const cbt3Only = [...cbt3Names].filter((n) => !obNames.has(n));
    console.log("\n=== CBT3 (archive/cbt3-recipes) vs Open Beta Recipes ===");
    console.log(
      `- CBT3 archived=${cbt3Names.size}, OB canonical=${obNames.size}, shared=${carriedOver.length}, newInOB=${newInOb.length}, unmatchedCBT3=${cbt3Only.length}`,
    );
  }
}

main();
