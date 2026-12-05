import { describe, expect, it } from "vitest";
import { filterAndSortRecipes, filterSearchIndex } from "../../shared/catalog/search.ts";
import type { RecipeEntity, SearchIndexEntry } from "../../shared/catalog/schema.ts";

function makeRecipe(overrides: Partial<RecipeEntity>): RecipeEntity {
  return {
    id: "recipe:sample",
    slug: "sample",
    legacyIds: [],
    domain: "recipes",
    facets: ["collectible"],
    name: "和煦花果茶",
    enName: null,
    aliases: [],
    quality: "blue",
    icon: null,
    description: null,
    acquisition: "烹饪",
    tags: ["菜肴", "禾夏风味"],
    versionStatus: "ob-unverified",
    verifiedFields: [],
    sources: [
      {
        site: "xbgdwiki.com",
        page: "烹饪",
        url: "https://xbgdwiki.com/p/烹饪",
        retrievedAt: "2026-12-05T00:00:00Z",
      },
    ],
    externalRefs: {},
    category: "simple",
    difficulty: "简单",
    cookware: "煮锅",
    energy: 30,
    buff: null,
    regionTag: "禾夏风味",
    dishTypes: [],
    neighborSource: null,
    ingredients: [
      { slot: 1, kind: "tag", label: "水果", ref: "tag:fruit", minQuality: null, quantity: 1 },
    ],
    ...overrides,
  };
}

describe("catalog search, filter & sort", () => {
  it("supports multi-token AND search across name, pinyin initials, cookware, and ingredients", () => {
    const r1 = makeRecipe({ id: "recipe:a", name: "和煦花果茶", cookware: "煮锅" });
    const r2 = makeRecipe({
      id: "recipe:b",
      name: "百果甜甜圈",
      cookware: "烤箱",
      category: "neighbor",
      neighborSource: "缇卡",
      energy: 80,
      ingredients: [{ slot: 1, kind: "entity", label: "小麦", minQuality: null, quantity: 1 }],
    });
    const pinyinMap = {
      "recipe:a": { pinyin: "hexuhuaguocha", initials: "hxhgc" },
      "recipe:b": { pinyin: "baiguotiantianquan", initials: "bgttq" },
    };

    expect(
      filterAndSortRecipes([r1, r2], { query: "bgttq 烤箱", pinyinMap }).map((r) => r.id),
    ).toEqual(["recipe:b"]);

    expect(
      filterAndSortRecipes([r1, r2], { query: "水果 煮锅", pinyinMap }).map((r) => r.id),
    ).toEqual(["recipe:a"]);
  });

  it("always places unknown (null) energy recipes at the bottom for both asc and desc sorts", () => {
    const low = makeRecipe({ id: "recipe:low", energy: 30 });
    const high = makeRecipe({ id: "recipe:high", energy: 180 });
    const unknown = makeRecipe({ id: "recipe:unknown", energy: null });

    expect(
      filterAndSortRecipes([unknown, low, high], { sort: "energy-asc" }).map((r) => r.id),
    ).toEqual(["recipe:low", "recipe:high", "recipe:unknown"]);

    expect(
      filterAndSortRecipes([unknown, low, high], { sort: "energy-desc" }).map((r) => r.id),
    ).toEqual(["recipe:high", "recipe:low", "recipe:unknown"]);
  });

  it("filters global search index entries by pinyin initials and domain", () => {
    const entries: SearchIndexEntry[] = [
      {
        id: "recipe:he-xu-hua-guo-cha",
        slug: "he-xu-hua-guo-cha",
        domain: "recipes",
        path: "/recipes/he-xu-hua-guo-cha",
        name: "和煦花果茶",
        enName: null,
        aliases: [],
        pinyin: "hexuhuaguocha",
        initials: "hxhgc",
        keywords: ["煮锅", "鲜花"],
        quality: "blue",
        icon: null,
        versionStatus: "ob-unverified",
        subtitle: "煮锅 · 30 力气",
      },
    ];

    expect(filterSearchIndex(entries, "hxhgc")).toHaveLength(1);
    expect(filterSearchIndex(entries, "煮锅", "recipes")).toHaveLength(1);
    expect(filterSearchIndex(entries, "煮锅", "creatures")).toHaveLength(0);
  });
});
