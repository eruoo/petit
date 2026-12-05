import type { RecipeCategory, RecipeEntity, SearchIndexEntry } from "./schema.ts";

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
