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
  options: {
    category?: RecipeCategory | "all";
    cookware?: string;
    query?: string;
    sort?: RecipeSortMode;
    onlyUncollected?: boolean;
    collectedIds?: ReadonlySet<string>;
    pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
  },
): RecipeEntity[] {
  const category = options.category ?? "all";
  const cookware = options.cookware ?? "all";
  const tokens = tokenizeQuery(options.query ?? "");
  const sort = options.sort ?? "default";

  const filtered = recipes.filter((recipe) => {
    if (category !== "all" && recipe.category !== category) return false;
    if (cookware !== "all" && recipe.cookware !== cookware) return false;
    if (options.onlyUncollected && options.collectedIds?.has(recipe.id)) return false;
    if (tokens.length === 0) return true;

    const py = options.pinyinMap?.[recipe.id];
    const fields = [
      recipe.name,
      recipe.enName ?? "",
      ...recipe.aliases,
      py?.pinyin ?? "",
      py?.initials ?? "",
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
    ];
    return matchesSearchTokens(fields, tokens);
  });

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
  options: {
    subCategory?: CreatureEntity["subCategory"] | "all";
    season?: string;
    timeOfDay?: "all" | "day" | "night";
    weather?: "all" | "any" | "rain" | "snow";
    region?: string;
    quality?: EntityQuality | "all";
    query?: string;
    onlyUncollected?: boolean;
    collectedIds?: ReadonlySet<string>;
    pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
  },
): CreatureEntity[] {
  const subCategory = options.subCategory ?? "all";
  const season = options.season ?? "all";
  const timeOfDay = options.timeOfDay ?? "all";
  const weather = options.weather ?? "all";
  const region = options.region ?? "all";
  const quality = options.quality ?? "all";
  const tokens = tokenizeQuery(options.query ?? "");

  return creatures.filter((item) => {
    if (subCategory !== "all" && item.subCategory !== subCategory) return false;
    if (quality !== "all" && item.quality !== quality) return false;
    if (options.onlyUncollected && options.collectedIds?.has(item.id)) return false;

    if (season !== "all" || timeOfDay !== "all" || weather !== "all" || region !== "all") {
      const spawnHit = item.spawns.some((spawn) => {
        if (season !== "all") {
          const matchesSeason = spawn.seasons.includes("全年") || spawn.seasons.includes(season);
          if (!matchesSeason) return false;
        }
        if (timeOfDay !== "all") {
          const matchesTime = spawn.timeOfDay === "all" || spawn.timeOfDay === timeOfDay;
          if (!matchesTime) return false;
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
          } else if (region === "禾夏") {
            if (!r.includes("禾夏") && r !== "全地区") return false;
          } else if (region === "塔法") {
            if (!r.includes("塔法") && r !== "全地区") return false;
          } else if (!r.includes(region)) {
            return false;
          }
        }
        return true;
      });
      if (!spawnHit) return false;
    }

    if (tokens.length === 0) return true;
    const py = options.pinyinMap?.[item.id];
    const fields = [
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
      py?.pinyin ?? "",
      py?.initials ?? "",
      ...item.spawns.flatMap((s) => [s.region ?? "", s.habitat ?? "", ...s.seasons]),
    ];
    return matchesSearchTokens(fields, tokens);
  });
}

export function filterFlora(
  items: readonly FloraEntity[],
  options: {
    subCategory?: FloraEntity["subCategory"] | "all";
    query?: string;
    onlyUncollected?: boolean;
    collectedIds?: ReadonlySet<string>;
    pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
  },
): FloraEntity[] {
  const subCategory = options.subCategory ?? "all";
  const tokens = tokenizeQuery(options.query ?? "");

  return items.filter((item) => {
    if (subCategory !== "all" && item.subCategory !== subCategory) return false;
    if (options.onlyUncollected && options.collectedIds?.has(item.id)) return false;
    if (tokens.length === 0) return true;

    const py = options.pinyinMap?.[item.id];
    const fields = [
      item.name,
      item.enName ?? "",
      item.regionTag ?? "",
      item.color ?? "",
      item.acquisition ?? "",
      item.description ?? "",
      ...item.aliases,
      ...item.tags,
      ...item.variants.map((v) => v.name),
      py?.pinyin ?? "",
      py?.initials ?? "",
    ];
    return matchesSearchTokens(fields, tokens);
  });
}

export function filterNeighbors(
  items: readonly NeighborEntity[],
  options: {
    galaxy?: string;
    query?: string;
    onlyUncollected?: boolean;
    collectedIds?: ReadonlySet<string>;
    pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
  },
): NeighborEntity[] {
  const galaxy = options.galaxy ?? "all";
  const tokens = tokenizeQuery(options.query ?? "");

  return items.filter((item) => {
    if (galaxy !== "all" && item.galaxy !== galaxy) return false;
    if (options.onlyUncollected && options.collectedIds?.has(item.id)) return false;
    if (tokens.length === 0) return true;

    const py = options.pinyinMap?.[item.id];
    const fields = [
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
      py?.pinyin ?? "",
      py?.initials ?? "",
    ];
    return matchesSearchTokens(fields, tokens);
  });
}

export function filterExplore(
  items: readonly ExploreEntity[],
  options: {
    category?: ExploreEntity["exploreCategory"] | "all";
    query?: string;
    pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
  },
): ExploreEntity[] {
  const category = options.category ?? "all";
  const tokens = tokenizeQuery(options.query ?? "");

  return items.filter((item) => {
    if (category !== "all" && item.exploreCategory !== category) return false;
    if (tokens.length === 0) return true;

    const py = options.pinyinMap?.[item.id];
    const fields = [
      item.name,
      item.code ?? "",
      item.rewards ?? "",
      item.subType ?? "",
      item.unlockCondition ?? "",
      item.description ?? "",
      ...item.tags,
      py?.pinyin ?? "",
      py?.initials ?? "",
    ];
    return matchesSearchTokens(fields, tokens);
  });
}

export function filterFurniture(
  items: readonly FurnitureEntity[],
  options: {
    category?: string;
    material?: string;
    color?: string;
    onlyCraftable?: boolean;
    onlyUncollected?: boolean;
    collectedIds?: ReadonlySet<string>;
    query?: string;
    pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
  },
): FurnitureEntity[] {
  const category = options.category ?? "all";
  const material = options.material ?? "all";
  const color = options.color ?? "all";
  const tokens = tokenizeQuery(options.query ?? "");

  return items.filter((item) => {
    if (category !== "all" && item.furnitureCategory !== category) return false;
    if (material !== "all" && !item.materials.includes(material)) return false;
    if (color !== "all" && !item.colors.includes(color)) return false;
    if (options.onlyCraftable && item.craftMaterials.length === 0) return false;
    if (options.onlyUncollected && options.collectedIds?.has(item.id)) return false;
    if (tokens.length === 0) return true;

    const py = options.pinyinMap?.[item.id];
    const fields = [
      item.name,
      item.enName ?? "",
      item.furnitureCategory ?? "",
      item.setName ?? "",
      item.acquisition ?? "",
      ...item.materials,
      ...item.colors,
      ...item.tags,
      ...item.craftMaterials.map((m) => m.name),
      py?.pinyin ?? "",
      py?.initials ?? "",
    ];
    return matchesSearchTokens(fields, tokens);
  });
}

export function filterOutfits(
  items: readonly OutfitEntity[],
  options: {
    category?: string;
    style?: string;
    color?: string;
    onlyUncollected?: boolean;
    collectedIds?: ReadonlySet<string>;
    query?: string;
    pinyinMap?: Readonly<Record<string, { pinyin: string; initials: string }>>;
  },
): OutfitEntity[] {
  const category = options.category ?? "all";
  const style = options.style ?? "all";
  const color = options.color ?? "all";
  const tokens = tokenizeQuery(options.query ?? "");

  return items.filter((item) => {
    if (category !== "all" && item.outfitCategory !== category) return false;
    if (style !== "all" && !item.styles.includes(style)) return false;
    if (color !== "all" && !item.colors.includes(color)) return false;
    if (options.onlyUncollected && options.collectedIds?.has(item.id)) return false;
    if (tokens.length === 0) return true;

    const py = options.pinyinMap?.[item.id];
    const fields = [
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
      py?.pinyin ?? "",
      py?.initials ?? "",
    ];
    return matchesSearchTokens(fields, tokens);
  });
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
