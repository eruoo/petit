export type CatalogDomain =
  | "recipes"
  | "creatures"
  | "flora"
  | "neighbors"
  | "furniture"
  | "outfits"
  | "explore";

export interface DomainRouteDefinition {
  domain: CatalogDomain;
  path: string;
  label: string;
  shortLabel: string;
  description: string;
  seoTitle: string;
  seoDescription: string;
  hasStaticDetailPages: boolean;
  status: "active" | "planned";
  phase: 1 | 2 | 3;
}

export const catalogDomains: readonly DomainRouteDefinition[] = [
  {
    domain: "recipes",
    path: "/recipes",
    label: "料理菜谱",
    shortLabel: "料理",
    description: "公测食谱配方、厨具、恢复力气、词条增益与友邻秘方速查。",
    seoTitle: "料理菜谱 · Petit 星布谷地资料手册",
    seoDescription: "查阅《星布谷地》料理配方、厨具、食材槽位、恢复力气、特殊效果与友邻秘方。",
    hasStaticDetailPages: true,
    status: "active",
    phase: 1,
  },
  {
    domain: "creatures",
    path: "/creatures",
    label: "生物图鉴",
    shortLabel: "生物",
    description: "鱼类、昆虫与海岸赶海生物的星系地区、季节、昼夜与天气出没条件。",
    seoTitle: "生物图鉴 · Petit 星布谷地资料手册",
    seoDescription: "查阅《星布谷地》水生、陆地与海岸生物图鉴及季节、昼夜与天气捕获条件。",
    hasStaticDetailPages: true,
    status: "active",
    phase: 2,
  },
  {
    domain: "flora",
    path: "/flora",
    label: "种植与采集",
    shortLabel: "植采",
    description: "作物多形态变体、花卉杂交与基础 DIY 采集材料。",
    seoTitle: "种植与采集 · Petit 星布谷地资料手册",
    seoDescription: "查阅《星布谷地》作物多形态、花卉与基础材料获取途径及料理关联。",
    hasStaticDetailPages: true,
    status: "active",
    phase: 2,
  },
  {
    domain: "neighbors",
    path: "/neighbors",
    label: "友邻居民",
    shortLabel: "友邻",
    description: "动物友邻的星系归属、生日、喜爱礼物、好感与反感标签及专属秘方。",
    seoTitle: "友邻居民 · Petit 星布谷地资料手册",
    seoDescription: "查阅《星布谷地》友邻档案、星系、送礼偏好与专属料理秘方。",
    hasStaticDetailPages: true,
    status: "active",
    phase: 2,
  },
  {
    domain: "explore",
    path: "/explore",
    label: "星屿与探索",
    shortLabel: "探索",
    description: "露卡果实、星系特产、公测活动日历与兑换码速查。",
    seoTitle: "星屿与探索 · Petit 星布谷地资料手册",
    seoDescription: "查阅《星布谷地》露卡果实、星系星屿特产、公测限时活动与兑换码。",
    hasStaticDetailPages: false,
    status: "active",
    phase: 2,
  },
  {
    domain: "furniture",
    path: "/furniture",
    label: "家具与蓝图",
    shortLabel: "家具",
    description: "全量家具分类、材质颜色、套组归属与合成材料检索。",
    seoTitle: "家具与蓝图 · Petit 星布谷地资料手册",
    seoDescription: "查阅《星布谷地》家具分类、材质颜色、套组与蓝图合成材料。",
    hasStaticDetailPages: false,
    status: "planned",
    phase: 3,
  },
  {
    domain: "outfits",
    path: "/outfits",
    label: "服饰装扮",
    shortLabel: "服饰",
    description: "上装、下装、鞋饰与套装的风格、颜色、材质与获取途径。",
    seoTitle: "服饰装扮 · Petit 星布谷地资料手册",
    seoDescription: "查阅《星布谷地》服饰分类、风格、材质颜色、所属套装与获取方式。",
    hasStaticDetailPages: false,
    status: "planned",
    phase: 3,
  },
] as const;

export const activeCatalogDomains = catalogDomains.filter((item) => item.status === "active");

export function getDomainRoute(domain: CatalogDomain): DomainRouteDefinition {
  const found = catalogDomains.find((item) => item.domain === domain);
  if (!found) {
    throw new Error(`Unknown catalog domain: ${domain}`);
  }
  return found;
}

export function getEntityCanonicalPath(domain: CatalogDomain, slug: string): string {
  const route = getDomainRoute(domain);
  if (route.hasStaticDetailPages) {
    return `${route.path}/${slug}`;
  }
  return `${route.path}?item=${encodeURIComponent(slug)}`;
}

export const staticHubPaths: readonly string[] = [
  "/",
  ...activeCatalogDomains.map((item) => item.path),
  "/checklist",
  "/about",
];
