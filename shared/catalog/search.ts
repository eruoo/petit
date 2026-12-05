import type {
  CreatureEntity,
  EntityQuality,
  ExploreEntity,
  FloraEntity,
  FurnitureEntity,
  NeighborEntity,
  OutfitEntity,
  RecipeCategory,
  RecipeEntity,
  SearchIndexEntry,
} from "./schema.ts";

export type RecipeSortMode = "default" | "energy-desc" | "energy-asc";

export interface CommonFilterOptions {
  query?: string;
  onlyUncollected?: boolean;
  collectedIds?: ReadonlySet<string>;
  pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
}

export function normalizeQueryText(input: string): string {
  return input.normalize("NFKC").toLowerCase().trim();
}

export function tokenizeQuery(input: string): string[] {
  const normalized = normalizeQueryText(input);
  if (!normalized) return [];
  return normalized.split(/\s+/u).filter(Boolean);
}

export function matchesSearchTokens(
  haystack: readonly string[],
  tokens: readonly string[],
): boolean {
  if (tokens.length === 0) return true;
  const normalizedFields = haystack.map((field) => normalizeQueryText(field)).filter(Boolean);
  return tokens.every((token) => normalizedFields.some((field) => field.includes(token)));
}

function filterCatalogEntities<T extends { id: string }>(
  items: readonly T[],
  options: CommonFilterOptions,
  predicate: (item: T) => boolean,
  extractFields: (item: T) => readonly string[],
): T[] {
  const tokens = tokenizeQuery(options.query ?? "");
  return items.filter((item) => {
    if (options.onlyUncollected && options.collectedIds?.has(item.id)) return false;
    if (!predicate(item)) return false;
    if (tokens.length === 0) return true;

    const py = options.pinyinMap?.[item.id];
    const fields = py ? [...extractFields(item), py.pinyin, py.initials] : extractFields(item);
    return matchesSearchTokens(fields, tokens);
  });
}

export function filterSearchIndex(
  entries: readonly SearchIndexEntry[],
  query: string,
  domainFilter?: string,
): SearchIndexEntry[] {
  const tokens = tokenizeQuery(query);
  return entries.filter((entry) => {
    if (domainFilter && domainFilter !== "all" && entry.domain !== domainFilter) {
      return false;
    }
    if (tokens.length === 0) return true;
    return matchesSearchTokens(
      [
        entry.name,
        entry.enName ?? "",
        ...entry.aliases,
        entry.pinyin,
        entry.initials,
        ...entry.keywords,
        entry.subtitle,
      ],
      tokens,
    );
  });
}

export function filterAndSortRecipes(
  recipes: readonly RecipeEntity[],
  options: CommonFilterOptions & {
    category?: RecipeCategory | "all";
    cookware?: string;
    sort?: RecipeSortMode;
  },
): RecipeEntity[] {
  const category = options.category ?? "all";
  const cookware = options.cookware ?? "all";
  const sort = options.sort ?? "default";

  const filtered = filterCatalogEntities(
    recipes,
    options,
    (recipe) =>
      (category === "all" || recipe.category === category) &&
      (cookware === "all" || recipe.cookware === cookware),
    (recipe) => [
      recipe.name,
      recipe.enName ?? "",
      ...recipe.aliases,
      recipe.cookware ?? "",
      recipe.difficulty ?? "",
      recipe.regionTag ?? "",
      recipe.neighborSource ?? "",
      recipe.buff?.name ?? "",
      recipe.buff?.raw ?? "",
      ...recipe.dishTypes,
      ...recipe.tags,
      ...recipe.ingredients.flatMap((slot) => [
        slot.label,
        ...(slot.options?.map((opt) => opt.label) ?? []),
      ]),
    ],
  );

  if (sort === "default") return filtered;

  return [...filtered].sort((a, b) => {
    if (a.energy === null && b.energy === null) return 0;
    if (a.energy === null) return 1;
    if (b.energy === null) return -1;
    return sort === "energy-desc" ? b.energy - a.energy : a.energy - b.energy;
  });
}

export function filterCreatures(
  creatures: readonly CreatureEntity[],
  options: CommonFilterOptions & {
    subCategory?: CreatureEntity["subCategory"] | "all";
    season?: string;
    timeOfDay?: "all" | "day" | "night";
    weather?: "all" | "any" | "rain" | "snow";
    region?: string;
    quality?: EntityQuality | "all";
  },
): CreatureEntity[] {
  const subCategory = options.subCategory ?? "all";
  const season = options.season ?? "all";
  const timeOfDay = options.timeOfDay ?? "all";
  const weather = options.weather ?? "all";
  const region = options.region ?? "all";
  const quality = options.quality ?? "all";
  const hasSpawnFilter =
    season !== "all" || timeOfDay !== "all" || weather !== "all" || region !== "all";

  return filterCatalogEntities(
    creatures,
    options,
    (item) => {
      if (subCategory !== "all" && item.subCategory !== subCategory) return false;
      if (quality !== "all" && item.quality !== quality) return false;
      if (!hasSpawnFilter) return true;

      return item.spawns.some((spawn) => {
        if (
          season !== "all" &&
          !spawn.seasons.includes("全年") &&
          !spawn.seasons.includes(season)
        ) {
          return false;
        }
        if (timeOfDay !== "all" && spawn.timeOfDay !== "all" && spawn.timeOfDay !== timeOfDay) {
          return false;
        }
        if (weather !== "all") {
          const matchesWeather =
            weather === "any"
              ? spawn.weather === "any"
              : spawn.weather === "any" || spawn.weather === weather;
          if (!matchesWeather) return false;
        }
        if (region !== "all") {
          const r = spawn.region ?? "";
          if (region === "沐雪") {
            if (!r.includes("沐雪")) return false;
          } else if (region === "禾夏" || region === "塔法") {
            if (!r.includes(region) && r !== "全地区") return false;
          } else if (!r.includes(region)) {
            return false;
          }
        }
        return true;
      });
    },
    (item) => [
      item.name,
      item.enName ?? "",
      item.scientificName ?? "",
      item.catalogNumber ?? "",
      item.series ?? "",
      item.speciesType ?? "",
      item.acquisition ?? "",
      item.habit ?? "",
      ...item.aliases,
      ...item.tags,
      ...item.spawns.flatMap((s) => [s.region ?? "", s.habitat ?? "", ...s.seasons]),
    ],
  );
}

export function filterFlora(
  items: readonly FloraEntity[],
  options: CommonFilterOptions & {
    subCategory?: FloraEntity["subCategory"] | "all";
  },
): FloraEntity[] {
  const subCategory = options.subCategory ?? "all";
  return filterCatalogEntities(
    items,
    options,
    (item) => subCategory === "all" || item.subCategory === subCategory,
    (item) => [
      item.name,
      item.enName ?? "",
      item.regionTag ?? "",
      item.color ?? "",
      item.acquisition ?? "",
      item.description ?? "",
      ...item.aliases,
      ...item.tags,
      ...item.variants.map((v) => v.name),
    ],
  );
}

export function filterNeighbors(
  items: readonly NeighborEntity[],
  options: CommonFilterOptions & {
    galaxy?: string;
  },
): NeighborEntity[] {
  const galaxy = options.galaxy ?? "all";
  return filterCatalogEntities(
    items,
    options,
    (item) => galaxy === "all" || item.galaxy === galaxy,
    (item) => [
      item.name,
      item.nickname ?? "",
      item.role ?? "",
      item.galaxy ?? "",
      item.planet ?? "",
      item.home ?? "",
      item.debutSeason ?? "",
      ...item.hobbies,
      ...item.talents,
      ...item.favoriteItems,
      ...item.likedTags,
      ...item.dislikedTags,
      ...item.tags,
    ],
  );
}

export function filterFurniture(
  items: readonly FurnitureEntity[],
  options: CommonFilterOptions & {
    category?: string;
    material?: string;
    color?: string;
    onlyCraftable?: boolean;
  },
): FurnitureEntity[] {
  const category = options.category ?? "all";
  const material = options.material ?? "all";
  const color = options.color ?? "all";
  return filterCatalogEntities(
    items,
    options,
    (item) =>
      (category === "all" || item.furnitureCategory === category) &&
      (material === "all" || item.materials.includes(material)) &&
      (color === "all" || item.colors.includes(color)) &&
      (!options.onlyCraftable || item.craftMaterials.length > 0),
    (item) => [
      item.name,
      item.enName ?? "",
      item.furnitureCategory ?? "",
      item.setName ?? "",
      item.acquisition ?? "",
      ...item.materials,
      ...item.colors,
      ...item.tags,
      ...item.craftMaterials.map((m) => m.name),
    ],
  );
}

export function filterOutfits(
  items: readonly OutfitEntity[],
  options: CommonFilterOptions & {
    category?: string;
    style?: string;
    color?: string;
  },
): OutfitEntity[] {
  const category = options.category ?? "all";
  const style = options.style ?? "all";
  const color = options.color ?? "all";
  return filterCatalogEntities(
    items,
    options,
    (item) =>
      (category === "all" || item.outfitCategory === category) &&
      (style === "all" || item.styles.includes(style)) &&
      (color === "all" || item.colors.includes(color)),
    (item) => [
      item.name,
      item.enName ?? "",
      item.outfitCategory ?? "",
      item.setName ?? "",
      item.acquisition ?? "",
      item.description ?? "",
      ...item.styles,
      ...item.colors,
      ...item.materials,
      ...item.tags,
    ],
  );
}

export const recipeCategoryLabels: Readonly<Record<RecipeCategory | "all", string>> = {
  all: "全部",
  simple: "简单菜",
  signature: "招牌菜",
  guest: "宴客菜",
  neighbor: "友邻秘方",
  miracle: "奇迹盛宴",
  free: "自由烹饪",
  other: "其他",
};

export const creatureSubCategoryLabels: Readonly<
  Record<CreatureEntity["subCategory"] | "all", string>
> = {
  all: "全部生物",
  aquatic: "水生生物（鱼类）",
  terrestrial: "陆地生物（昆虫）",
  coastal: "海岸生物（赶海）",
};

export const floraSubCategoryLabels: Readonly<Record<FloraEntity["subCategory"] | "all", string>> =
  {
    all: "全部植采",
    crop: "农作物",
    flower: "花卉",
    forage: "采摘菌草",
    environment: "环境植物",
    material: "DIY 材料",
  };

export const exploreCategoryLabels: Readonly<
  Record<ExploreEntity["exploreCategory"] | "all", string>
> = {
  all: "全部探索",
  "redeem-code": "公测兑换码",
  event: "限时活动日历",
  "luca-fruit": "露卡果实",
  galaxy: "星系与星屿",
  island: "主题星屿",
  guide: "机制速查",
};
