import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { applyDomainPatches } from "../../shared/catalog/patches.ts";
import { buildCatalogRelations } from "../../shared/catalog/relations.ts";
import {
  canonicalDomainFileSchema,
  ingredientTaxonomyFileSchema,
  type CatalogEntity,
  type FloraEntity,
  type NeighborEntity,
  type PatchEntry,
  type RecipeEntity,
} from "../../shared/catalog/schema.ts";

const ROOT = process.cwd();

function loadCanonicalRecipes(): RecipeEntity[] {
  const raw = JSON.parse(
    readFileSync(path.join(ROOT, "data/canonical/recipes.json"), "utf8"),
  ) as unknown;
  const parsed = canonicalDomainFileSchema.parse(raw);
  return parsed.items as RecipeEntity[];
}

describe("catalog schema & 3-way patch engine", () => {
  it("parses committed canonical recipes with stable IDs and valid versionStatus", () => {
    const recipes = loadCanonicalRecipes();
    expect(recipes.length).toBeGreaterThanOrEqual(100);
    const ids = new Set(recipes.map((r) => r.id));
    expect(ids.size).toBe(recipes.length);
    for (const r of recipes) {
      expect(r.id).toMatch(/^recipe:[a-z0-9-]+$/);
      expect(r.sources.length).toBeGreaterThanOrEqual(1);
    }
  });

  it("applies 3-way override patches when upstream matches expectedBase, flags conflicts and stale patches", () => {
    const sample = loadCanonicalRecipes()[0]!;
    const baseEnergy = sample.energy;

    // 1. Clean override
    const okPatches: PatchEntry[] = [
      {
        id: "p-ok",
        entityId: sample.id,
        op: "override",
        path: "energy",
        expectedBase: baseEnergy,
        value: 99,
        markVerified: true,
        reason: "公测实测力气调整",
      },
    ];
    const okRes = applyDomainPatches([sample], okPatches);
    expect(okRes.conflicts).toHaveLength(0);
    expect(okRes.staleWarnings).toHaveLength(0);
    expect(okRes.items[0]!.energy).toBe(99);
    expect(okRes.items[0]!.verifiedFields).toContain("energy");

    // 2. Conflict when upstream drifted away from expectedBase
    const conflictPatches: PatchEntry[] = [
      {
        id: "p-conflict",
        entityId: sample.id,
        op: "override",
        path: "energy",
        expectedBase: 9999,
        value: 88,
        reason: "基线不一致冲突测试",
      },
    ];
    const conflictRes = applyDomainPatches([sample], conflictPatches);
    expect(conflictRes.conflicts).toHaveLength(1);
    expect(conflictRes.conflicts[0]!.patchId).toBe("p-conflict");

    // 3. Stale patch when upstream already equals target value
    const stalePatches: PatchEntry[] = [
      {
        id: "p-stale",
        entityId: sample.id,
        op: "override",
        path: "energy",
        expectedBase: 12345,
        value: baseEnergy,
        reason: "上游已追平测试",
      },
    ];
    const staleRes = applyDomainPatches([sample], stalePatches);
    expect(staleRes.conflicts).toHaveLength(0);
    expect(staleRes.staleWarnings).toHaveLength(1);

    // 4. Orphan patch when entityId does not exist
    const orphanRes = applyDomainPatches(
      [sample],
      [
        {
          id: "p-orphan",
          entityId: "recipe:missing-item",
          op: "override",
          path: "energy",
          expectedBase: 10,
          value: 20,
          reason: "孤儿测试",
        },
      ],
    );
    expect(orphanRes.conflicts).toHaveLength(1);
    expect(orphanRes.conflicts[0]!.reason).toContain("孤儿");

    // 5. Post-patch schema validation rejects invalid field types
    const invalidOverrideRes = applyDomainPatches(
      [sample],
      [
        {
          id: "p-invalid-type",
          entityId: sample.id,
          op: "override",
          path: "energy",
          expectedBase: sample.energy,
          value: "not-a-number",
          reason: "无效类型测试",
        },
      ],
    );
    expect(invalidOverrideRes.conflicts).toHaveLength(1);
    expect(invalidOverrideRes.conflicts[0]!.reason).toContain("结构校验失败");
    expect(invalidOverrideRes.items[0]!.energy).toBe(sample.energy);
  });

  it("distinguishes direct ingredient references from taxonomy tag matches in bidirectional relations", () => {
    const taxonomy = ingredientTaxonomyFileSchema.parse(
      JSON.parse(readFileSync(path.join(ROOT, "data/taxonomy/ingredient-tags.json"), "utf8")),
    );

    const strawberry: FloraEntity = {
      id: "flora:strawberry",
      slug: "strawberry",
      legacyIds: [],
      domain: "flora",
      facets: ["ingredient", "collectible"],
      name: "草莓",
      enName: "Strawberry",
      aliases: [],
      quality: "blue",
      icon: null,
      description: null,
      acquisition: "种植",
      tags: ["作物", "水果"],
      versionStatus: "ob-verified",
      verifiedFields: [],
      sources: [
        {
          site: "test",
          page: "test",
          url: "https://example.com",
          retrievedAt: "2026-12-05T00:00:00Z",
        },
      ],
      externalRefs: {},
      subCategory: "crop",
      regionTag: null,
      color: "红",
      variants: [
        {
          key: "king",
          name: "梦幻果王草莓",
          quality: "gold",
          icon: null,
          description: null,
          tags: ["奇特果实"],
        },
      ],
    };

    const neighbor: NeighborEntity = {
      id: "neighbor:yunguo",
      slug: "yunguo",
      legacyIds: [],
      domain: "neighbors",
      facets: ["collectible"],
      name: "云果",
      enName: null,
      aliases: [],
      quality: null,
      icon: null,
      description: null,
      acquisition: null,
      tags: ["友邻"],
      versionStatus: "ob-verified",
      verifiedFields: [],
      sources: [
        {
          site: "test",
          page: "test",
          url: "https://example.com",
          retrievedAt: "2026-12-05T00:00:00Z",
        },
      ],
      externalRefs: {},
      nickname: null,
      role: "种植小匠",
      birthday: null,
      home: null,
      galaxy: "禾夏星系",
      planet: null,
      debutSeason: null,
      hobbies: [],
      talents: [],
      favoriteItems: ["草莓"],
      likedTags: [],
      dislikedTags: [],
      giftHint: null,
    };

    const directRecipe: RecipeEntity = {
      ...loadCanonicalRecipes()[0]!,
      id: "recipe:strawberry-cake",
      slug: "strawberry-cake",
      name: "草莓蛋糕",
      neighborSource: "云果",
      ingredients: [
        {
          slot: 1,
          kind: "entity",
          label: "草莓",
          ref: "flora:strawberry",
          minQuality: null,
          quantity: 1,
        },
      ],
    };

    const tagRecipe: RecipeEntity = {
      ...loadCanonicalRecipes()[0]!,
      id: "recipe:fruit-tea",
      slug: "fruit-tea",
      name: "水果茶",
      neighborSource: null,
      ingredients: [
        { slot: 1, kind: "tag", label: "水果", ref: "tag:fruit", minQuality: null, quantity: 1 },
      ],
    };

    const entities: CatalogEntity[] = [strawberry, neighbor, directRecipe, tagRecipe];
    const rels = buildCatalogRelations(entities, taxonomy.tags);

    expect(rels["flora:strawberry"]!.usedInRecipesDirect.map((x) => x.id)).toEqual([
      "recipe:strawberry-cake",
    ]);
    expect(rels["flora:strawberry"]!.usedInRecipesByTag.map((x) => x.id)).toEqual([
      "recipe:fruit-tea",
    ]);
    expect(rels["flora:strawberry"]!.giftedToNeighbors.map((x) => x.id)).toEqual([
      "neighbor:yunguo",
    ]);
    expect(rels["neighbor:yunguo"]!.secretRecipesFromNeighbor.map((x) => x.id)).toEqual([
      "recipe:strawberry-cake",
    ]);
  });
});
