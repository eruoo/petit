import { describe, expect, it } from "vitest";
import { buildCatalogRelations } from "../../shared/catalog/relations";
import { filterFurniture, filterOutfits } from "../../shared/catalog/search";
import type { FloraEntity, FurnitureEntity, OutfitEntity } from "../../shared/catalog/schema";

const source = {
  site: "xbgdwiki.com",
  page: "测试",
  url: "https://xbgdwiki.com/p/test",
  retrievedAt: "2026-12-05T00:00:00Z",
};

const gumMaterial: FloraEntity = {
  id: "flora:shu-jiao",
  slug: "shu-jiao",
  legacyIds: [],
  domain: "flora",
  facets: ["collectible", "craft-material"],
  name: "树胶",
  enName: null,
  aliases: [],
  quality: null,
  icon: null,
  description: null,
  acquisition: "砍树获取",
  tags: ["材料"],
  versionStatus: "ob-unverified",
  verifiedFields: [],
  sources: [source],
  externalRefs: {},
  subCategory: "material",
  regionTag: null,
  color: null,
  variants: [],
};

const furnitureFixtures: FurnitureEntity[] = [
  {
    id: "furniture:mao-rong-ou-qi-wan-ou-tai",
    slug: "mao-rong-ou-qi-wan-ou-tai",
    legacyIds: [],
    domain: "furniture",
    facets: ["collectible", "gift"],
    name: "毛绒偶憩玩偶台",
    enName: null,
    aliases: [],
    quality: null,
    icon: null,
    description: null,
    acquisition: "手工图桌制作",
    tags: ["起居", "木制", "毛绒偶憩"],
    versionStatus: "ob-unverified",
    verifiedFields: [],
    sources: [source],
    externalRefs: {},
    furnitureCategory: "起居",
    materials: ["木制"],
    colors: ["棕色", "白色"],
    setName: "毛绒偶憩",
    craftMaterials: [
      { name: "树胶", quantity: 3, ref: "flora:shu-jiao" },
      { name: "石英", quantity: 8 },
    ],
  },
  {
    id: "furniture:mao-rong-ou-qi-wan-ou-kuang",
    slug: "mao-rong-ou-qi-wan-ou-kuang",
    legacyIds: [],
    domain: "furniture",
    facets: ["collectible", "gift"],
    name: "毛绒偶憩玩偶筐",
    enName: null,
    aliases: [],
    quality: null,
    icon: null,
    description: null,
    acquisition: "手工图桌制作",
    tags: ["起居", "布艺", "毛绒偶憩"],
    versionStatus: "ob-unverified",
    verifiedFields: [],
    sources: [source],
    externalRefs: {},
    furnitureCategory: "起居",
    materials: ["布艺"],
    colors: ["粉色"],
    setName: "毛绒偶憩",
    craftMaterials: [{ name: "树胶", quantity: 3, ref: "flora:shu-jiao" }],
  },
  {
    id: "furniture:jia-ri-yu-chuan",
    slug: "jia-ri-yu-chuan",
    legacyIds: [],
    domain: "furniture",
    facets: ["collectible", "gift"],
    name: "假日渔船",
    enName: null,
    aliases: [],
    quality: null,
    icon: null,
    description: null,
    acquisition: "格连商店购买",
    tags: ["其他", "木制", "假日"],
    versionStatus: "ob-unverified",
    verifiedFields: [],
    sources: [source],
    externalRefs: {},
    furnitureCategory: "其他",
    materials: ["木制"],
    colors: ["蓝色"],
    setName: "假日",
    craftMaterials: [],
  },
];

const outfitFixtures: OutfitEntity[] = [
  {
    id: "outfit:lu-cao-nong-fu",
    slug: "lu-cao-nong-fu",
    legacyIds: [],
    domain: "outfits",
    facets: ["collectible", "gift"],
    name: "露草农服",
    enName: null,
    aliases: [],
    quality: null,
    icon: null,
    description: "禾夏种田时常穿的服装",
    acquisition: "络米电视购",
    tags: ["上装", "青春", "露草耕种"],
    versionStatus: "ob-unverified",
    verifiedFields: [],
    sources: [source],
    externalRefs: {},
    outfitCategory: "上装",
    styles: ["青春", "古典"],
    colors: ["红色", "绿色"],
    materials: ["布艺"],
    setName: "露草耕种",
  },
  {
    id: "outfit:lu-cao-nong-ku",
    slug: "lu-cao-nong-ku",
    legacyIds: [],
    domain: "outfits",
    facets: ["collectible", "gift"],
    name: "露草农裤",
    enName: null,
    aliases: [],
    quality: null,
    icon: null,
    description: "禾夏种田时常穿的裤子",
    acquisition: "络米电视购",
    tags: ["下装", "青春", "露草耕种"],
    versionStatus: "ob-unverified",
    verifiedFields: [],
    sources: [source],
    externalRefs: {},
    outfitCategory: "下装",
    styles: ["青春", "古典"],
    colors: ["棕色"],
    materials: ["布艺"],
    setName: "露草耕种",
  },
];

describe("Phase 3 furniture & outfits catalog", () => {
  it("支持按分类、材质、颜色、仅看可合成与合成材料名筛选家具", () => {
    expect(filterFurniture(furnitureFixtures, { onlyCraftable: true }).map((i) => i.name)).toEqual([
      "毛绒偶憩玩偶台",
      "毛绒偶憩玩偶筐",
    ]);
    expect(
      filterFurniture(furnitureFixtures, { material: "木制", color: "蓝色" }).map((i) => i.name),
    ).toEqual(["假日渔船"]);
    expect(filterFurniture(furnitureFixtures, { query: "石英" }).map((i) => i.name)).toEqual([
      "毛绒偶憩玩偶台",
    ]);
  });

  it("支持按部位、风格、颜色与套装名筛选服饰", () => {
    expect(
      filterOutfits(outfitFixtures, { category: "上装", style: "古典" }).map((i) => i.name),
    ).toEqual(["露草农服"]);
    expect(filterOutfits(outfitFixtures, { color: "棕色" }).map((i) => i.name)).toEqual([
      "露草农裤",
    ]);
    expect(filterOutfits(outfitFixtures, { query: "露草耕种" })).toHaveLength(2);
  });

  it("构建材料到家具的 usedInFurnitureCraft 反查与同套组 sameSetItems 关系", () => {
    const relations = buildCatalogRelations(
      [gumMaterial, ...furnitureFixtures, ...outfitFixtures],
      [],
    );

    expect(relations["flora:shu-jiao"]?.usedInFurnitureCraft.map((x) => x.name)).toEqual([
      "毛绒偶憩玩偶台",
      "毛绒偶憩玩偶筐",
    ]);
    expect(relations["flora:shu-jiao"]?.usedInFurnitureCraft[0]?.quantity).toBe(3);

    expect(
      relations["furniture:mao-rong-ou-qi-wan-ou-tai"]?.sameSetItems.map((x) => x.name),
    ).toEqual(["毛绒偶憩玩偶筐"]);
    expect(relations["outfit:lu-cao-nong-fu"]?.sameSetItems.map((x) => x.name)).toEqual([
      "露草农裤",
    ]);
  });
});
