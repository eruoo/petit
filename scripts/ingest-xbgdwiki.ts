import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pinyin } from "pinyin-pro";
import sharp from "sharp";
import {
  canonicalDomainFileSchema,
  idRegistryFileSchema,
  ingredientTaxonomyFileSchema,
  mediaManifestSchema,
  type Cookware,
  type EntityQuality,
  type IdRegistryFile,
  type IngredientSlot,
  type IngredientTag,
  type MediaAsset,
  type MediaManifest,
  type RecipeBuff,
  type RecipeCategory,
  type RecipeEntity,
  type SourceRef,
} from "../shared/catalog/schema.ts";

const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, ".cache", "ingest", "xbgdwiki");
const MEDIA_DIR = path.join(ROOT, "public", "media");
const TAXONOMY_PATH = path.join(ROOT, "data", "taxonomy", "ingredient-tags.json");
const MEDIA_MANIFEST_PATH = path.join(ROOT, "data", "media-manifest.json");
const RECIPE_IDS_PATH = path.join(ROOT, "data", "ids", "recipes.json");
const RECIPE_CANONICAL_PATH = path.join(ROOT, "data", "canonical", "recipes.json");

const XBG_BASE = "https://xbgdwiki.com";

function parseArgs() {
  const args = new Map<string, string>();
  for (const arg of process.argv.slice(2)) {
    if (arg.startsWith("--")) {
      const [key, val] = arg.slice(2).split("=");
      if (key) args.set(key, val ?? "true");
    }
  }
  return args;
}

function curlText(url: string): string {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return execFileSync("curl", ["-sSL", "-m", "8", url], {
        encoding: "utf8",
        maxBuffer: 25 * 1024 * 1024,
      });
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`Failed to fetch ${url}: ${String(lastError)}`);
}

function curlBuffer(url: string): Buffer {
  let lastError: unknown;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      return execFileSync("curl", ["-sSL", "-m", "6", url], {
        maxBuffer: 25 * 1024 * 1024,
      });
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`Failed to download binary ${url}: ${String(lastError)}`);
}

interface XbgPageResponse {
  page: {
    title: string;
    type?: string;
    content: string;
    revision?: number | string | null;
    updatedAt?: string | null;
  };
}

function loadPage(title: string, cacheDir: string, useCacheOnly: boolean): XbgPageResponse {
  const cachedFile = path.join(cacheDir, `${title}.json`);
  if (useCacheOnly && existsSync(cachedFile)) {
    return JSON.parse(readFileSync(cachedFile, "utf8")) as XbgPageResponse;
  }
  const url = `${XBG_BASE}/api/pages/${encodeURIComponent(title)}`;
  const raw = curlText(url);
  const parsed = JSON.parse(raw) as XbgPageResponse;
  if (!parsed?.page?.content) {
    throw new Error(`Invalid xbgdwiki response for page "${title}"`);
  }
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cachedFile, JSON.stringify(parsed, null, 2));
  return parsed;
}

function loadRenderedHtml(title: string, cacheDir: string, useCacheOnly: boolean): string {
  const cachedFile = path.join(cacheDir, `${title}.html`);
  if (useCacheOnly && existsSync(cachedFile)) {
    return readFileSync(cachedFile, "utf8");
  }
  const url = `${XBG_BASE}/p/${encodeURIComponent(title)}`;
  const html = curlText(url);
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cachedFile, html);
  return html;
}

function stripColorTemplate(raw: string): { text: string; color: string | null } {
  const trimmed = raw.trim();
  const match = trimmed.match(/^\{\{颜色\|([^|]+)\|([^}]+)\}\}$/u);
  if (match) {
    return { color: match[1]!.trim(), text: match[2]!.trim() };
  }
  return { color: null, text: trimmed };
}

function mapColorToQuality(color: string | null): EntityQuality | null {
  switch (color) {
    case "白":
    case "灰":
      return "blue";
    case "绿":
      return "green";
    case "蓝":
      return "blue";
    case "紫":
      return "purple";
    case "黄":
    case "金":
    case "橙":
      return "gold";
    default:
      return null;
  }
}

function toAsciiSlug(name: string): string {
  const py = pinyin(name, { toneType: "none", type: "array", nonZh: "consecutive" });
  const joined = py
    .join("-")
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "");
  return joined || `item-${createHash("sha256").update(name).digest("hex").slice(0, 8)}`;
}

interface ParsedItemCard {
  name: string;
  fields: Record<string, string>;
}

function parseItemTemplates(content: string): ParsedItemCard[] {
  const items: ParsedItemCard[] = [];
  const regex = /\{\{物品\|([\s\S]*?)\}\}/gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const parts = match[1]!.split("|");
    const name = parts[1]?.trim() ?? "";
    if (!name) continue;
    const fields: Record<string, string> = {};
    for (let i = 2; i < parts.length; i++) {
      const part = parts[i]!;
      const eq = part.indexOf("=");
      if (eq > 0) {
        fields[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
      }
    }
    items.push({ name, fields });
  }
  return items;
}

interface CookingRow {
  name: string;
  quality: EntityQuality | null;
  category: RecipeCategory;
  difficulty: string | null;
  neighborSource: string | null;
  ingredientsRaw: string[];
  energy: number | null;
  buffRaw: string | null;
  cookware: Cookware | null;
  miracleType: string | null;
}

function parseCookware(raw: string): Cookware | null {
  const { text } = stripColorTemplate(raw);
  if (text === "煮锅" || text === "烤箱" || text === "榨汁机") {
    return text;
  }
  return null;
}

function parseDifficultyCategory(raw: string): {
  category: RecipeCategory;
  difficulty: string | null;
} {
  const { text } = stripColorTemplate(raw);
  if (!text) return { category: "other", difficulty: null };
  if (text.includes("简单")) return { category: "simple", difficulty: text };
  if (text.includes("招牌")) return { category: "signature", difficulty: text };
  if (text.includes("宴客")) return { category: "guest", difficulty: text };
  if (text.includes("秘制") || text.includes("友邻"))
    return { category: "neighbor", difficulty: text };
  if (text.includes("自由") || text.includes("什锦")) return { category: "free", difficulty: text };
  if (text.includes("奇迹")) return { category: "miracle", difficulty: text };
  return { category: "other", difficulty: text };
}

function parseBuff(raw: string | null): RecipeBuff | null {
  if (!raw) return null;
  const cleaned = raw.trim();
  if (!cleaned || cleaned === "/" || cleaned === "-") return null;

  const tierMap: Record<string, 1 | 2 | 3> = {
    一阶: 1,
    二阶: 2,
    三阶: 3,
    "1阶": 1,
    "2阶": 2,
    "3阶": 3,
  };
  const tierMatch = cleaned.match(/(一阶|二阶|三阶|1阶|2阶|3阶)/u);
  const tier = tierMatch ? (tierMap[tierMatch[1]!] ?? null) : null;
  const secMatch = cleaned.match(/(\d+)\s*秒/u);
  const usesMatch = cleaned.match(/(\d+)\s*次/u);

  let name = cleaned
    .replace(/[*×xX]\s*\d+\s*[秒次]/gu, "")
    .replace(/(一阶|二阶|三阶|1阶|2阶|3阶)/gu, "")
    .trim();
  if (!name) name = cleaned;

  return {
    name,
    tier,
    durationSeconds: secMatch ? Number(secMatch[1]) : null,
    uses: usesMatch ? Number(usesMatch[1]) : null,
    raw: cleaned,
  };
}

function parseCookingPage(content: string): Map<string, CookingRow> {
  const rows = new Map<string, CookingRow>();
  const sections = content.split(/^==\s*([^=]+?)\s*==$/gmu);

  for (let i = 1; i < sections.length; i += 2) {
    const heading = sections[i]!.trim();
    const body = sections[i + 1] ?? "";
    const tableBlocks = body.match(/\{\|[\s\S]*?\|\}/gu) ?? [];

    for (const block of tableBlocks) {
      const tableRows = block.split(/\n\|-/u).slice(1);
      for (const rowText of tableRows) {
        const dataLines = rowText
          .split("\n")
          .map((line) => line.trim())
          .filter((line) => line.startsWith("|") && !line.startsWith("|}"))
          .map((line) => line.slice(1).trim());
        if (dataLines.length === 0) continue;

        const cells = dataLines
          .join(" || ")
          .split("||")
          .map((cell) => cell.trim());

        if (heading.includes("奇迹盛宴") && cells.length >= 2) {
          const { text: name, color } = stripColorTemplate(cells[0]!);
          const miracleType = cells[1]?.trim() || null;
          if (!name) continue;
          rows.set(name, {
            name,
            quality: mapColorToQuality(color) ?? "gold",
            category: "miracle",
            difficulty: "奇迹盛宴",
            neighborSource: null,
            ingredientsRaw: [],
            energy: 180,
            buffRaw: null,
            cookware: null,
            miracleType,
          });
        } else if (heading.includes("友邻秘方") && cells.length >= 10) {
          const neighborSource = cells[1]?.trim() || null;
          const { text: name, color } = stripColorTemplate(cells[2]!);
          if (!name) continue;
          const ingredientsRaw = [cells[3], cells[4], cells[5], cells[6]]
            .map((c) => (c ?? "").trim())
            .filter(Boolean);
          const energyNum = /^\d+$/u.test(cells[7] ?? "") ? Number(cells[7]) : null;
          rows.set(name, {
            name,
            quality: mapColorToQuality(color) ?? "purple",
            category: "neighbor",
            difficulty: "友邻秘方",
            neighborSource,
            ingredientsRaw,
            energy: energyNum,
            buffRaw: cells[8]?.trim() || null,
            cookware: parseCookware(cells[9] ?? ""),
            miracleType: null,
          });
        } else if (heading.includes("所有菜谱") && cells.length >= 10) {
          const { text: name, color } = stripColorTemplate(cells[1]!);
          if (!name) continue;
          const ingredientsRaw = [cells[2], cells[3], cells[4], cells[5]]
            .map((c) => (c ?? "").trim())
            .filter(Boolean);
          const energyNum = /^\d+$/u.test(cells[6] ?? "") ? Number(cells[6]) : null;
          const { category, difficulty } = parseDifficultyCategory(cells[9] ?? "");
          rows.set(name, {
            name,
            quality: mapColorToQuality(color),
            category,
            difficulty,
            neighborSource: null,
            ingredientsRaw,
            energy: energyNum,
            buffRaw: cells[7]?.trim() || null,
            cookware: parseCookware(cells[8] ?? ""),
            miracleType: null,
          });
        }
      }
    }
  }

  return rows;
}

function buildTagLookup(tags: readonly IngredientTag[]): Map<string, IngredientTag> {
  const lookup = new Map<string, IngredientTag>();
  for (const tag of tags) {
    lookup.set(tag.name, tag);
    for (const alias of tag.aliases) {
      lookup.set(alias, tag);
    }
  }
  return lookup;
}

function parseIngredientSlot(
  raw: string,
  slotNumber: number,
  tagLookup: ReadonlyMap<string, IngredientTag>,
): IngredientSlot {
  const { text, color } = stripColorTemplate(raw);
  let minQuality: "blue" | "purple" | "gold" | null = null;
  if (color === "蓝") minQuality = "blue";
  else if (color === "紫") minQuality = "purple";
  else if (color === "黄" || color === "金") minQuality = "gold";

  let label = text.trim();
  if (!label || label === "?" || label === "？") {
    return {
      slot: slotNumber,
      kind: "unknown",
      label: "待确认",
      minQuality,
      quantity: 1,
    };
  }

  if (label.startsWith("紫色")) minQuality = "purple";
  else if (label.startsWith("金色")) minQuality = "gold";

  if (label.includes("/")) {
    const parts = label
      .split("/")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return {
        slot: slotNumber,
        kind: "any-of",
        label,
        options: parts.map((part) => {
          const matchedTag = tagLookup.get(part);
          if (matchedTag) {
            return { kind: "tag" as const, label: part, ref: matchedTag.id };
          }
          return { kind: "entity" as const, label: part };
        }),
        minQuality,
        quantity: 1,
      };
    }
  }

  const matchedTag = tagLookup.get(label);
  if (matchedTag) {
    return {
      slot: slotNumber,
      kind: "tag",
      label,
      ref: matchedTag.id,
      minQuality,
      quantity: 1,
    };
  }

  return {
    slot: slotNumber,
    kind: "entity",
    label,
    minQuality,
    quantity: 1,
  };
}

function loadLegacyArchiveDishImages(): Map<string, { gitRefPath: string; sourceUrl?: string }> {
  const result = new Map<string, { gitRefPath: string; sourceUrl?: string }>();
  try {
    const idToName = new Map<string, string>();
    for (const dataPath of [
      "data/recipes/xiaoming-10-14.json",
      "data/recipes/tomorrow-09-29.json",
      "data/recipes/recipes.json",
    ]) {
      const raw = execFileSync("git", ["show", `archive/cbt3-recipes:${dataPath}`], {
        encoding: "utf8",
        maxBuffer: 10 * 1024 * 1024,
      });
      const parsed = JSON.parse(raw) as
        | Array<{ id: string; previousRecipeId?: string; name: { raw?: string; value?: string } }>
        | {
            recipes?: Array<{
              id: string;
              previousRecipeId?: string;
              name: { raw?: string; value?: string };
            }>;
          };
      const list = Array.isArray(parsed) ? parsed : (parsed.recipes ?? []);
      for (const r of list) {
        const n = r.name?.value ?? r.name?.raw;
        if (!n) continue;
        if (!idToName.has(r.id)) idToName.set(r.id, n);
        if (r.previousRecipeId && !idToName.has(r.previousRecipeId)) {
          idToName.set(r.previousRecipeId, n);
        }
      }
    }

    const manifestPaths = [
      "docs/references/recipes/wiki-dish-icons-2026-09-26.json",
      "docs/references/recipes/wiki-dish-icons-2026-10-01.json",
      "docs/references/recipes/wiki-dish-icons-2026-10-04.json",
      "docs/references/recipes/wiki-dish-icons-2026-11-01.json",
      "docs/references/recipes/wiki-dish-icons-2026-11-02.json",
      "docs/references/recipes/wiki-dish-icons-2026-11-10.json",
    ];

    const filesById = new Map<string, { localPath: string; sourceUrl?: string }>();
    for (const mp of manifestPaths) {
      const raw = execFileSync("git", ["show", `archive/cbt3-recipes:${mp}`], {
        encoding: "utf8",
        maxBuffer: 10 * 1024 * 1024,
      });
      const parsed = JSON.parse(raw) as {
        files?: Array<{
          id: string;
          localPath: string;
          filePageUrl?: string;
          originalUrl?: string;
        }>;
        recipes?: Array<{
          recipeId: string;
          recipeNameRaw?: string;
          candidateFileId?: string | null;
        }>;
      };
      for (const f of parsed.files ?? []) {
        filesById.set(f.id, { localPath: f.localPath, sourceUrl: f.filePageUrl ?? f.originalUrl });
      }
      for (const c of parsed.recipes ?? []) {
        if (!c.candidateFileId) continue;
        const f = filesById.get(c.candidateFileId);
        if (!f) continue;
        const name = idToName.get(c.recipeId) ?? c.recipeNameRaw;
        if (name) {
          result.set(name, { gitRefPath: f.localPath, sourceUrl: f.sourceUrl });
        }
        if (c.recipeNameRaw && c.recipeNameRaw !== name) {
          result.set(c.recipeNameRaw, { gitRefPath: f.localPath, sourceUrl: f.sourceUrl });
        }
      }
    }
  } catch (error) {
    console.warn("[ingest-xbgdwiki] 读取归档菜品图失败:", String(error));
  }
  return result;
}

function parseXbgHtmlMediaMap(html: string): Map<string, string> {
  const map = new Map<string, string>();
  const regex = /data-name="([^"]+)"[^>]*>[\s\S]*?<img[^>]+src="(\/media\/[^"]+)"/gu;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(html)) !== null) {
    map.set(match[1]!.trim(), `${XBG_BASE}${match[2]!.trim()}`);
  }
  return map;
}

async function encodeDeterministicWebp(
  inputBuffer: Buffer,
  maxSize: number,
  sourceSite: string,
  sourceUrl?: string,
): Promise<MediaAsset> {
  const webpBuffer = await sharp(inputBuffer)
    .rotate()
    .resize(maxSize, maxSize, { fit: "inside", withoutEnlargement: true })
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toBuffer();

  const meta = await sharp(webpBuffer).metadata();
  const sha256 = createHash("sha256").update(webpBuffer).digest("hex");
  const id = `media-${sha256.slice(0, 12)}`;
  const filename = `${sha256.slice(0, 12)}.webp`;

  mkdirSync(MEDIA_DIR, { recursive: true });
  const targetPath = path.join(MEDIA_DIR, filename);
  if (!existsSync(targetPath)) {
    writeFileSync(targetPath, webpBuffer);
  }

  return {
    id,
    filename,
    sha256,
    width: meta.width ?? maxSize,
    height: meta.height ?? maxSize,
    bytes: webpBuffer.length,
    sourceSite,
    ...(sourceUrl ? { sourceUrl } : {}),
  };
}

async function main() {
  const args = parseArgs();
  const cacheDir = args.get("cache-dir") ?? CACHE_DIR;
  const useCacheOnly = args.get("from-cache") === "true";
  const offlineMedia = args.get("offline-media") === "true";
  const skipMediaDownload = args.get("skip-media") === "true";
  const nowIso = new Date().toISOString();

  const taxonomy = ingredientTaxonomyFileSchema.parse(
    JSON.parse(readFileSync(TAXONOMY_PATH, "utf8")),
  );
  const tagLookup = buildTagLookup(taxonomy.tags);

  const dishesPage = loadPage("数据：菜肴", cacheDir, useCacheOnly);
  const cookingPage = loadPage("烹饪", cacheDir, useCacheOnly);
  let dishesHtml = "";
  if (!skipMediaDownload && !offlineMedia) {
    try {
      dishesHtml = loadRenderedHtml("数据：菜肴", cacheDir, useCacheOnly);
    } catch {
      console.warn("[ingest-xbgdwiki] 无法拉取 数据：菜肴 HTML，将仅使用本地归档高清图标");
    }
  }

  const itemCards = parseItemTemplates(dishesPage.page.content);
  const cookingRows = parseCookingPage(cookingPage.page.content);
  const xbgMediaMap = parseXbgHtmlMediaMap(dishesHtml);
  const archiveImages = loadLegacyArchiveDishImages();

  // Load or initialize append-only ID registry
  let registry: IdRegistryFile = existsSync(RECIPE_IDS_PATH)
    ? idRegistryFileSchema.parse(JSON.parse(readFileSync(RECIPE_IDS_PATH, "utf8")))
    : { schemaVersion: 1, domain: "recipes", entries: [] };

  const registryByKey = new Map(registry.entries.map((entry) => [entry.sourceKey, entry]));
  const usedSlugs = new Set(registry.entries.map((entry) => entry.slug));

  const mediaManifest: MediaManifest = existsSync(MEDIA_MANIFEST_PATH)
    ? mediaManifestSchema.parse(JSON.parse(readFileSync(MEDIA_MANIFEST_PATH, "utf8")))
    : { schemaVersion: 1, assets: {} };

  const dishSource: SourceRef = {
    site: "xbgdwiki.com",
    page: "数据：菜肴",
    url: `${XBG_BASE}/p/${encodeURIComponent("数据：菜肴")}`,
    revision: dishesPage.page.revision != null ? String(dishesPage.page.revision) : null,
    updatedAt: dishesPage.page.updatedAt ?? null,
    retrievedAt: nowIso,
  };
  const cookingSource: SourceRef = {
    site: "xbgdwiki.com",
    page: "烹饪",
    url: `${XBG_BASE}/p/${encodeURIComponent("烹饪")}`,
    revision: cookingPage.page.revision != null ? String(cookingPage.page.revision) : null,
    updatedAt: cookingPage.page.updatedAt ?? null,
    retrievedAt: nowIso,
    note: "烹饪配方表最后更新于公测前，暂标记为待公测核验",
  };

  // Merge union of 数据：菜肴 + 烹饪 (keep order of 数据：菜肴 first)
  const cardByName = new Map(itemCards.map((card) => [card.name, card]));
  const orderedNames: string[] = [];
  for (const card of itemCards) {
    if (!orderedNames.includes(card.name)) orderedNames.push(card.name);
  }
  for (const name of cookingRows.keys()) {
    if (!orderedNames.includes(name)) orderedNames.push(name);
  }

  const recipes: RecipeEntity[] = [];
  let reusedArchiveIcons = 0;
  let fetchedXbgIcons = 0;
  let missingIcons = 0;

  for (const name of orderedNames) {
    const card = cardByName.get(name);
    const cooking = cookingRows.get(name);

    let regEntry = registryByKey.get(name);
    if (!regEntry) {
      const baseSlug = toAsciiSlug(name);
      let slug = baseSlug;
      let counter = 2;
      while (usedSlugs.has(slug)) {
        slug = `${baseSlug}-${counter}`;
        counter++;
      }
      usedSlugs.add(slug);
      regEntry = {
        id: `recipe:${slug}`,
        slug,
        sourceKey: name,
        legacyIds: [],
        aliases: [],
      };
      registry.entries.push(regEntry);
      registryByKey.set(name, regEntry);
    }

    let iconId: string | null = null;
    if (!skipMediaDownload) {
      const archiveRef = archiveImages.get(name);
      if (archiveRef) {
        try {
          const rawBuf = execFileSync(
            "git",
            ["show", `archive/cbt3-recipes:${archiveRef.gitRefPath}`],
            { maxBuffer: 15 * 1024 * 1024 },
          );
          const asset = await encodeDeterministicWebp(
            rawBuf,
            256,
            "petitplanet.wiki (archive/cbt3-recipes)",
            archiveRef.sourceUrl,
          );
          mediaManifest.assets[asset.id] = asset;
          iconId = asset.id;
          reusedArchiveIcons++;
        } catch {
          // Fall through to xbgdwiki icon
        }
      }
      if (!iconId) {
        const xbgUrl = xbgMediaMap.get(name);
        if (xbgUrl) {
          try {
            const rawBuf = curlBuffer(xbgUrl);
            const asset = await encodeDeterministicWebp(rawBuf, 256, "xbgdwiki.com", xbgUrl);
            mediaManifest.assets[asset.id] = asset;
            iconId = asset.id;
            fetchedXbgIcons++;
          } catch {
            missingIcons++;
          }
        } else {
          missingIcons++;
        }
      }
    }

    const tags = (card?.fields.tags ?? "")
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);
    const regionTag = card?.fields["区域标签"]?.trim() || null;
    const description = card?.fields["描述"]?.trim() || null;
    const acquisition =
      cooking?.neighborSource != null
        ? `${cooking.neighborSource} 友邻灶台事件赠送`
        : card?.fields["获取方式"]?.trim() || "烹饪";

    const dishTypes = cooking?.miracleType ? [cooking.miracleType] : [];
    const category: RecipeCategory =
      cooking?.category ??
      (name.startsWith("奇迹盛宴") ? "miracle" : name.includes("什锦") ? "free" : "other");

    const ingredients: IngredientSlot[] = (cooking?.ingredientsRaw ?? []).map((raw, idx) =>
      parseIngredientSlot(raw, idx + 1, tagLookup),
    );

    const sources: SourceRef[] = [];
    if (card) sources.push(dishSource);
    if (cooking) sources.push(cookingSource);

    recipes.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "recipes",
      facets: ["collectible", "gift"],
      name,
      enName: null,
      aliases: regEntry.aliases,
      quality: cooking?.quality ?? (category === "miracle" ? "gold" : null),
      icon: iconId,
      description,
      acquisition,
      tags,
      versionStatus: "ob-unverified",
      verifiedFields: [],
      sources,
      externalRefs: {
        xbgdwiki: { title: name },
      },
      category,
      difficulty: cooking?.difficulty ?? null,
      cookware: cooking?.cookware ?? null,
      energy: cooking?.energy ?? null,
      buff: parseBuff(cooking?.buffRaw ?? null),
      regionTag,
      dishTypes,
      neighborSource: cooking?.neighborSource ?? null,
      ingredients,
    });
  }

  mkdirSync(path.dirname(RECIPE_IDS_PATH), { recursive: true });
  mkdirSync(path.dirname(RECIPE_CANONICAL_PATH), { recursive: true });

  const validatedRegistry = idRegistryFileSchema.parse(registry);
  writeFileSync(RECIPE_IDS_PATH, `${JSON.stringify(validatedRegistry, null, 2)}\n`);

  const canonicalFile = canonicalDomainFileSchema.parse({
    schemaVersion: 1,
    domain: "recipes",
    generatedAt: nowIso,
    sourceSummary: [dishSource, cookingSource],
    items: recipes,
  });
  writeFileSync(RECIPE_CANONICAL_PATH, `${JSON.stringify(canonicalFile, null, 2)}\n`);

  const validatedManifest = mediaManifestSchema.parse(mediaManifest);
  writeFileSync(MEDIA_MANIFEST_PATH, `${JSON.stringify(validatedManifest, null, 2)}\n`);

  console.log(
    `[ingest-xbgdwiki] recipes=${recipes.length} (from 数据：菜肴=${itemCards.length}, 烹饪=${cookingRows.size}) | icons: archive=${reusedArchiveIcons}, xbgdwiki=${fetchedXbgIcons}, missing=${missingIcons}`,
  );
}

await main();
