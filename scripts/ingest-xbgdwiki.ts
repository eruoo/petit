import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { pinyin } from "pinyin-pro";
import sharp from "sharp";
import {
  canonicalDomainFileSchema,
  idRegistryFileSchema,
  ingredientTaxonomyFileSchema,
  mediaManifestSchema,
  type Cookware,
  type CreatureEntity,
  type EntityQuality,
  type ExploreEntity,
  type FloraEntity,
  type FurnitureEntity,
  type IdRegistryFile,
  type IngredientSlot,
  type IngredientTag,
  type MediaAsset,
  type MediaManifest,
  type NeighborEntity,
  type OutfitEntity,
  type RecipeBuff,
  type RecipeCategory,
  type RecipeEntity,
  type SourceRef,
} from "../shared/catalog/schema.ts";
import { catalogDomains, type CatalogDomain } from "../shared/routes.ts";
import { loadMergedDomainCatalog } from "./lib/load-catalog.ts";

const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, ".cache", "ingest", "xbgdwiki");
const MEDIA_CACHE_DIR = path.join(ROOT, ".cache", "ingest", "xbgdwiki-media");
const MIRROR_ASSETS_DIR = path.join(ROOT, ".cache", "ingest", "xbgd-wiki-mirror", "docs", "assets");
const MEDIA_DIR = path.join(ROOT, "public", "media");
const TAXONOMY_PATH = path.join(ROOT, "data", "taxonomy", "ingredient-tags.json");
const MEDIA_MANIFEST_PATH = path.join(ROOT, "data", "media-manifest.json");
const XBG_BASE = "https://xbgdwiki.com";

const TRAD_TO_SIMP: Record<string, string> = {
  鮭: "鲑",
  紅: "红",
  漿: "浆",
  鯽: "鲫",
  鰉: "鳇",
  鏘: "鳉",
};

function normalizeMirrorKey(raw: string): string {
  return raw.trim().replace(/[鮭紅漿鯽鰉鏘]/gu, (ch) => TRAD_TO_SIMP[ch] ?? ch);
}

/** Verified upstream mirror filename typos/shorthands mapped to canonical names. */
const FURNITURE_MIRROR_ALIASES: Record<string, string> = {
  得闲木桶: "得闲水桶",
  绒绒雪菇菇: "绒绒雪蘑菇",
  落日原地图架: "落日原图架",
  新生活绿菱小床: "新生活绿蓑小床",
  暖雪书箱: "暖雪书籍",
  深木三角边柜: "深水三角边柜",
  超市购物篮架: "超市购物篮",
};

const OUTFIT_MIRROR_ALIASES: Record<string, string> = {
  露草农服: "露草衣服",
  向阳上衣: "向上衣",
  萌草挚友服: "萌芽挚友服",
  蜂蜜熊卫衣: "蜜蜂熊卫衣",
  银叶如秋灯笼袴: "银叶如秋灯笼裤",
  星空贴贴手灯: "星空粘贴手灯",
  向阳葵花头饰: "向日葵花头饰",
};

const CREATURE_MIRROR_ALIASES: Record<string, string> = {
  革修: "革鲹",
  红斑新岩鲨蟹: "红斑新岩瓷蟹",
};

const EXPLORE_LUCA_MIRROR_ALIASES: Record<string, string> = {
  眠角落云: "眼角落云",
};

function parseNamedTemplates(
  content: string,
  templateName: string,
): Array<{ head: string; rawHead: string; fields: Record<string, string> }> {
  const results: Array<{ head: string; rawHead: string; fields: Record<string, string> }> = [];
  const regex = new RegExp(`\\{\\{${templateName}\\|([\\s\\S]*?)\\}\\}`, "gu");
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const parts = match[1]!.split("|");
    const rawPart = parts[0]?.trim() ?? "";
    const rawHead = rawPart.replace(/^'|'$/gu, "");
    // Convert balanced leading single-quoted titles like `'云摇晴空'套装池` -> `「云摇晴空」套装池`
    const head = rawPart.replace(/^'([^']+)'/u, "「$1」").replace(/^'|'$/gu, "");
    if (!head) continue;
    const fields: Record<string, string> = {};
    for (let i = 1; i < parts.length; i++) {
      const eq = parts[i]!.indexOf("=");
      if (eq > 0) fields[parts[i]!.slice(0, eq).trim()] = parts[i]!.slice(eq + 1).trim();
    }
    results.push({ head, rawHead, fields });
  }
  return results;
}

async function resolveMirrorIcon(
  mirrorFiles: ReadonlyMap<string, string>,
  keys: readonly (string | undefined)[],
  mediaManifest: MediaManifest,
): Promise<string | null> {
  let mirrorPath: string | undefined;
  for (const key of keys) {
    if (!key) continue;
    const hit = mirrorFiles.get(key) ?? mirrorFiles.get(normalizeMirrorKey(key));
    if (hit) {
      mirrorPath = hit;
      break;
    }
  }
  if (!mirrorPath) return null;
  const asset = await encodeDeterministicWebp(
    readFileSync(mirrorPath),
    256,
    "xbgdwiki.com (GitHub mirror)",
    "https://github.com/qingyanghuabendan/xbgd-wiki",
  );
  mediaManifest.assets[asset.id] = asset;
  return asset.id;
}

let mediaFetchFailures = 0;

async function fetchWithRetry<T>(
  url: string,
  readBody: (res: Response) => Promise<T>,
  attempts = 3,
  timeoutMs = 15_000,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return await readBody(res);
    } catch (error) {
      lastError = error;
      if (attempt < attempts) {
        await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
      }
    }
  }
  throw new Error(`Failed to fetch ${url}: ${String(lastError)}`);
}

async function fetchText(url: string): Promise<string> {
  return fetchWithRetry(url, (res) => res.text());
}

async function fetchCachedMediaBuffer(url: string, offlineMedia = false): Promise<Buffer> {
  const cacheKey = createHash("sha256").update(url).digest("hex").slice(0, 16);
  const cachePath = path.join(MEDIA_CACHE_DIR, `${cacheKey}.bin`);
  if (existsSync(cachePath)) {
    const cached = readFileSync(cachePath);
    try {
      // Full pixel decode catches truncated/corrupt streams that header-only metadata() can miss
      await sharp(cached).toBuffer();
      return cached;
    } catch {
      // Evict corrupted/truncated cached response so online fetch can recover
      rmSync(cachePath, { force: true });
      if (offlineMedia) {
        throw new Error(`Corrupted cached media evicted in offline mode: ${url}`);
      }
    }
  }
  if (offlineMedia) {
    throw new Error(`Media cache miss in offline mode: ${url}`);
  }
  const buf = await fetchWithRetry(
    url,
    async (res) => Buffer.from(await res.arrayBuffer()),
    3,
    15_000,
  );
  // Validate full decodable image BEFORE persisting to local binary cache
  await sharp(buf).toBuffer();
  mkdirSync(MEDIA_CACHE_DIR, { recursive: true });
  writeFileSync(cachePath, buf);
  return buf;
}

async function resolveXbgMediaIcon(
  url: string | undefined,
  offlineMedia: boolean,
  mediaManifest: MediaManifest,
): Promise<string | null> {
  if (!url) return null;
  const cacheKey = createHash("sha256").update(url).digest("hex").slice(0, 16);
  const cachePath = path.join(MEDIA_CACHE_DIR, `${cacheKey}.bin`);
  if (offlineMedia && !existsSync(cachePath)) return null;
  try {
    const rawBuf = await fetchCachedMediaBuffer(url, offlineMedia);
    const asset = await encodeDeterministicWebp(rawBuf, 256, "xbgdwiki.com", url);
    mediaManifest.assets[asset.id] = asset;
    return asset.id;
  } catch {
    if (!offlineMedia) mediaFetchFailures++;
    return null;
  }
}

async function prefetchXbgMediaUrls(
  urls: readonly string[],
  offlineMedia: boolean,
  concurrency = 6,
): Promise<void> {
  if (offlineMedia) return;
  const pending = [...new Set(urls)].filter((url) => {
    const cacheKey = createHash("sha256").update(url).digest("hex").slice(0, 16);
    return !existsSync(path.join(MEDIA_CACHE_DIR, `${cacheKey}.bin`));
  });
  if (pending.length === 0) return;

  let cursor = 0;
  let okCount = 0;
  let failCount = 0;
  async function worker() {
    while (cursor < pending.length) {
      const idx = cursor++;
      const url = pending[idx]!;
      try {
        await fetchCachedMediaBuffer(url, false);
        okCount++;
      } catch {
        failCount++;
        mediaFetchFailures++;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, pending.length) }, () => worker()));
  console.log(
    `[ingest:media] prefetched ${okCount}/${pending.length} xbgdwiki /media/ assets${failCount > 0 ? ` (${failCount} failed)` : ""}`,
  );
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

async function loadPage(
  title: string,
  cacheDir: string,
  useCacheOnly: boolean,
): Promise<XbgPageResponse> {
  const cachedFile = path.join(cacheDir, `${title}.json`);
  if (useCacheOnly && existsSync(cachedFile)) {
    return JSON.parse(readFileSync(cachedFile, "utf8")) as XbgPageResponse;
  }
  const url = `${XBG_BASE}/api/pages/${encodeURIComponent(title)}`;
  const raw = await fetchText(url);
  const parsed = JSON.parse(raw) as XbgPageResponse;
  if (!parsed?.page?.content) {
    throw new Error(`Invalid xbgdwiki response for page "${title}"`);
  }
  mkdirSync(cacheDir, { recursive: true });
  writeFileSync(cachedFile, JSON.stringify(parsed, null, 2));
  return parsed;
}

async function loadRenderedHtml(
  title: string,
  cacheDir: string,
  useCacheOnly: boolean,
): Promise<string> {
  const cachedFile = path.join(cacheDir, `${title}.html`);
  if (useCacheOnly && existsSync(cachedFile)) {
    return readFileSync(cachedFile, "utf8");
  }
  const url = `${XBG_BASE}/p/${encodeURIComponent(title)}`;
  const html = await fetchText(url);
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

function mapColorToQuality(color: string | null, defaultWhite = false): EntityQuality | null {
  switch (color) {
    case "白":
      return defaultWhite ? "white" : "blue";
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

function cleanWikiFieldValue(raw: string): string {
  return raw
    .replace(/<!--[\s\S]*?-->/gu, "")
    .replace(/\{\{颜色\|[^|]+\|([^}]+)\}\}/gu, "$1")
    .trim();
}

const ITEM_NAMESPACE_PREFIXES = new Set(["星湾", "数据", "生物"]);

function parseRawItemTemplates(content: string): ParsedItemCard[] {
  // Strip HTML comments before scanning so commented-out templates or stray braces/pipes cannot break cards
  const stripped = content.replace(/<!--[\s\S]*?-->/gu, "");
  const items: ParsedItemCard[] = [];
  let idx = 0;
  while ((idx = stripped.indexOf("{{物品|", idx)) !== -1) {
    let depth = 0;
    let end = -1;
    for (let i = idx; i < stripped.length - 1; i++) {
      if (stripped[i] === "{" && stripped[i + 1] === "{") {
        depth++;
        i++;
      } else if (stripped[i] === "}" && stripped[i + 1] === "}") {
        depth--;
        i++;
        if (depth === 0) {
          end = i + 1;
          break;
        }
      }
    }
    if (end === -1) break;

    const inner = stripped.slice(idx + "{{物品|".length, end - 2);
    const parts: string[] = [];
    let cur = "";
    let d = 0;
    for (let i = 0; i < inner.length; i++) {
      if (inner[i] === "{" && inner[i + 1] === "{") {
        d++;
        cur += "{{";
        i++;
      } else if (inner[i] === "}" && inner[i + 1] === "}") {
        d = Math.max(0, d - 1);
        cur += "}}";
        i++;
      } else if (inner[i] === "|" && d === 0) {
        parts.push(cur);
        cur = "";
      } else {
        cur += inner[i];
      }
    }
    parts.push(cur);

    const positional: string[] = [];
    const fields: Record<string, string> = {};
    for (const part of parts) {
      const eq = part.indexOf("=");
      if (eq > 0 && !part.slice(0, eq).includes("{")) {
        const key = part.slice(0, eq).trim();
        fields[key] = cleanWikiFieldValue(part.slice(eq + 1));
      } else {
        positional.push(part.trim());
      }
    }
    const name = positional[positional.length - 1] ?? "";
    idx = end;
    items.push({ name, fields });
  }
  return items;
}

function parseItemTemplates(content: string): ParsedItemCard[] {
  return parseRawItemTemplates(content).filter(
    (card) => card.name.length > 0 && !ITEM_NAMESPACE_PREFIXES.has(card.name),
  );
}

function buildMirrorFileIndex(dir: string): Map<string, string> {
  const index = new Map<string, string>();
  if (!existsSync(dir)) return index;

  function addKey(key: string, full: string) {
    if (!key) return;
    if (!index.has(key)) index.set(key, full);
    const normalized = normalizeMirrorKey(key);
    if (normalized && !index.has(normalized)) index.set(normalized, full);
  }

  function walk(current: string) {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name.endsWith(".png") || entry.name.endsWith(".jpg")) {
        const stem = entry.name.replace(/\.(png|jpg)$/u, "");
        index.set(stem, full);
        const normalizedStem = normalizeMirrorKey(stem);
        if (normalizedStem && !index.has(normalizedStem)) index.set(normalizedStem, full);
        const strippedPrefix = stem.replace(/^(头像_|图标_|\d+_)/u, "");
        addKey(strippedPrefix, full);
      }
    }
  }

  walk(dir);
  return index;
}

function loadOrCreateRegistry(domain: CatalogDomain): {
  filePath: string;
  registry: IdRegistryFile;
  allocate: (
    sourceKey: string,
    customSlugSeed?: string,
  ) => { id: string; slug: string; legacyIds: string[]; aliases: string[] };
} {
  const filePath = path.join(ROOT, "data", "ids", `${domain}.json`);
  const registry: IdRegistryFile = existsSync(filePath)
    ? idRegistryFileSchema.parse(JSON.parse(readFileSync(filePath, "utf8")))
    : { schemaVersion: 1, domain, entries: [] };

  const byKey = new Map(registry.entries.map((e) => [e.sourceKey, e]));
  const usedSlugs = new Set(registry.entries.map((e) => e.slug));
  const idPrefix =
    domain === "recipes"
      ? "recipe"
      : domain === "creatures"
        ? "creature"
        : domain === "neighbors"
          ? "neighbor"
          : domain === "outfits"
            ? "outfit"
            : domain;

  function allocate(sourceKey: string, customSlugSeed?: string) {
    let entry = byKey.get(sourceKey);
    if (!entry) {
      const baseSlug = toAsciiSlug(customSlugSeed ?? sourceKey);
      let slug = baseSlug;
      let counter = 2;
      while (usedSlugs.has(slug)) {
        slug = `${baseSlug}-${counter}`;
        counter++;
      }
      usedSlugs.add(slug);
      entry = {
        id: `${idPrefix}:${slug}`,
        slug,
        sourceKey,
        legacyIds: [],
        aliases: [],
      };
      registry.entries.push(entry);
      byKey.set(sourceKey, entry);
    }
    return entry;
  }

  return { filePath, registry, allocate };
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

function makeSourceRef(pageRes: XbgPageResponse, nowIso: string, note?: string): SourceRef {
  return {
    site: "xbgdwiki.com",
    page: pageRes.page.title,
    url: `${XBG_BASE}/p/${encodeURIComponent(pageRes.page.title)}`,
    revision: pageRes.page.revision != null ? String(pageRes.page.revision) : null,
    updatedAt: pageRes.page.updatedAt ?? null,
    retrievedAt: nowIso,
    ...(note ? { note } : {}),
  };
}

function splitList(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(/[,，、/]/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---------- RECIPES ----------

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
  if (text === "煮锅" || text === "烤箱" || text === "榨汁机") return text;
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
  const name =
    cleaned
      .replace(/[*×xX]\s*\d+\s*[秒次]/gu, "")
      .replace(/(一阶|二阶|三阶|1阶|2阶|3阶)/gu, "")
      .trim() || cleaned;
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
            miracleType: cells[1]?.trim() || null,
          });
        } else if (heading.includes("友邻秘方") && cells.length >= 10) {
          const neighborSource = cells[1]?.trim() || null;
          const { text: name, color } = stripColorTemplate(cells[2]!);
          if (!name) continue;
          rows.set(name, {
            name,
            quality: mapColorToQuality(color) ?? "purple",
            category: "neighbor",
            difficulty: "友邻秘方",
            neighborSource,
            ingredientsRaw: [cells[3], cells[4], cells[5], cells[6]]
              .map((c) => (c ?? "").trim())
              .filter(Boolean),
            energy: /^\d+$/u.test(cells[7] ?? "") ? Number(cells[7]) : null,
            buffRaw: cells[8]?.trim() || null,
            cookware: parseCookware(cells[9] ?? ""),
            miracleType: null,
          });
        } else if (heading.includes("所有菜谱") && cells.length >= 10) {
          const { text: name, color } = stripColorTemplate(cells[1]!);
          if (!name) continue;
          const { category, difficulty } = parseDifficultyCategory(cells[9] ?? "");
          rows.set(name, {
            name,
            quality: mapColorToQuality(color),
            category,
            difficulty,
            neighborSource: null,
            ingredientsRaw: [cells[2], cells[3], cells[4], cells[5]]
              .map((c) => (c ?? "").trim())
              .filter(Boolean),
            energy: /^\d+$/u.test(cells[6] ?? "") ? Number(cells[6]) : null,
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
    for (const alias of tag.aliases) lookup.set(alias, tag);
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

  const label = text.trim();
  if (!label || label === "?" || label === "？") {
    return { slot: slotNumber, kind: "unknown", label: "待确认", minQuality, quantity: 1 };
  }
  if (label.startsWith("紫色")) minQuality = "purple";
  else if (label.startsWith("金色")) minQuality = "gold";

  if (label.includes("/")) {
    const parts = label
      .split("/")
      .map((p) => p.trim())
      .filter(Boolean);
    if (parts.length >= 2) {
      return {
        slot: slotNumber,
        kind: "any-of",
        label,
        options: parts.map((part) => {
          const matchedTag = tagLookup.get(part);
          return matchedTag
            ? { kind: "tag" as const, label: part, ref: matchedTag.id }
            : { kind: "entity" as const, label: part };
        }),
        minQuality,
        quantity: 1,
      };
    }
  }

  const matchedTag = tagLookup.get(label);
  if (matchedTag) {
    return { slot: slotNumber, kind: "tag", label, ref: matchedTag.id, minQuality, quantity: 1 };
  }
  return { slot: slotNumber, kind: "entity", label, minQuality, quantity: 1 };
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
        if (r.previousRecipeId && !idToName.has(r.previousRecipeId))
          idToName.set(r.previousRecipeId, n);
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
        if (name) result.set(name, { gitRefPath: f.localPath, sourceUrl: f.sourceUrl });
        if (c.recipeNameRaw && c.recipeNameRaw !== name) {
          result.set(c.recipeNameRaw, { gitRefPath: f.localPath, sourceUrl: f.sourceUrl });
        }
      }
    }
  } catch {
    // Archive tag optional
  }
  return result;
}

function parseXbgHtmlMediaMap(
  html: string,
  rawCards?: readonly ParsedItemCard[],
): Map<string, string> {
  const map = new Map<string, string>();
  if (!html) return map;

  const chunks = html.split('<div class="item-card"').slice(1);
  // 1. Direct data-name extraction (reliable when data-name is not a namespace placeholder)
  for (const chunk of chunks) {
    const nameMatch = chunk.match(/data-name="([^"]+)"/u);
    const imgMatch = chunk.match(/<img[^>]+src="(\/media\/[^"]+)"/u);
    if (!nameMatch || !imgMatch) continue;
    const name = nameMatch[1]!.trim();
    if (!name || ITEM_NAMESPACE_PREFIXES.has(name)) continue;
    const url = `${XBG_BASE}${imgMatch[1]!.trim()}`;
    if (!map.has(name)) map.set(name, url);
    const norm = normalizeMirrorKey(name);
    if (norm && !map.has(norm)) map.set(norm, url);
  }

  // 2. Unambiguous prefix + suffix positional alignment fallback (needed for creature pages where xbgdwiki renders data-name="数据"/"生物")
  // Strictly restricted to at most 1 unrendered card (offset 0 or 1): mathematically guarantees every assigned index maps to a unique raw card,
  // leaving any ambiguous identical-tag run around the single missing card unmapped.
  if (
    rawCards &&
    chunks.length > 0 &&
    rawCards.length >= chunks.length &&
    rawCards.length - chunks.length <= 1
  ) {
    const htmlTagsList = chunks.map((chunk) => chunk.match(/data-tags="([^"]*)"/u)?.[1] ?? "");
    const cardTagsList = rawCards.map((card) => card.fields.tags ?? "");
    const m = chunks.length;
    const n = rawCards.length;

    let prefixLen = 0;
    while (prefixLen < m && htmlTagsList[prefixLen] === cardTagsList[prefixLen]) {
      prefixLen++;
    }
    let suffixLen = 0;
    while (suffixLen < m && htmlTagsList[m - 1 - suffixLen] === cardTagsList[n - 1 - suffixLen]) {
      suffixLen++;
    }

    // Only accept when prefix + suffix fully cover all rendered cards (no unexplained mid-page divergence)
    if (prefixLen + suffixLen >= m) {
      const unambiguousPrefixEnd = Math.min(prefixLen, m - suffixLen);
      const unambiguousSuffixStart = Math.max(prefixLen, m - suffixLen);
      const offset = n - m;

      function assignCard(hi: number, ci: number) {
        const card = rawCards![ci]!;
        if (!card.name || ITEM_NAMESPACE_PREFIXES.has(card.name)) return;
        const imgMatch = chunks[hi]!.match(/<img[^>]+src="(\/media\/[^"]+)"/u);
        if (!imgMatch) return;
        const url = `${XBG_BASE}${imgMatch[1]!.trim()}`;
        if (!map.has(card.name)) map.set(card.name, url);
        if (card.fields.icon && !map.has(card.fields.icon)) {
          map.set(card.fields.icon, url);
        }
      }

      if (offset === 0) {
        // Exact 1-to-1 match across all cards
        for (let i = 0; i < m; i++) assignCard(i, i);
      } else {
        for (let hi = 0; hi < unambiguousPrefixEnd; hi++) assignCard(hi, hi);
        for (let hi = unambiguousSuffixStart; hi < m; hi++) assignCard(hi, hi + offset);
      }
    }
  }
  return map;
}

async function loadXbgHtmlMediaMap(
  title: string,
  rawCards: readonly ParsedItemCard[],
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
): Promise<Map<string, string>> {
  const cachedFile = path.join(cacheDir, `${title}.html`);
  if (offlineMedia && !existsSync(cachedFile)) {
    return new Map();
  }
  try {
    const html = await loadRenderedHtml(title, cacheDir, useCacheOnly || offlineMedia);
    return parseXbgHtmlMediaMap(html, rawCards);
  } catch {
    return new Map();
  }
}

async function ingestRecipes(
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
  nowIso: string,
  tagLookup: ReadonlyMap<string, IngredientTag>,
  mediaManifest: MediaManifest,
) {
  const dishesPage = await loadPage("数据：菜肴", cacheDir, useCacheOnly);
  const cookingPage = await loadPage("烹饪", cacheDir, useCacheOnly);
  const rawItemCards = parseRawItemTemplates(dishesPage.page.content);
  const itemCards = parseItemTemplates(dishesPage.page.content);
  const cookingRows = parseCookingPage(cookingPage.page.content);
  const xbgMediaMap = await loadXbgHtmlMediaMap(
    "数据：菜肴",
    rawItemCards,
    cacheDir,
    useCacheOnly,
    offlineMedia,
  );
  const archiveImages = loadLegacyArchiveDishImages();
  const { filePath: idsPath, registry, allocate } = loadOrCreateRegistry("recipes");

  const dishSource = makeSourceRef(dishesPage, nowIso);
  const cookingSource = makeSourceRef(
    cookingPage,
    nowIso,
    "烹饪配方表最后更新于公测前，暂标记为待公测核验",
  );

  const cardByName = new Map(itemCards.map((c) => [c.name, c]));
  const orderedNames = [...new Set([...itemCards.map((c) => c.name), ...cookingRows.keys()])];

  // Prefetch missing recipe /media/ URLs in parallel
  const missingUrls: string[] = [];
  for (const name of orderedNames) {
    if (!archiveImages.has(name)) {
      const url = xbgMediaMap.get(name);
      if (url) missingUrls.push(url);
    }
  }
  await prefetchXbgMediaUrls(missingUrls, offlineMedia);

  const recipes: RecipeEntity[] = [];
  let iconCount = 0;

  for (const name of orderedNames) {
    const card = cardByName.get(name);
    const cooking = cookingRows.get(name);
    const regEntry = allocate(name);

    let iconId: string | null = null;
    const archiveRef = archiveImages.get(name);
    if (archiveRef) {
      try {
        const rawBuf = execFileSync(
          "git",
          ["show", `archive/cbt3-recipes:${archiveRef.gitRefPath}`],
          {
            maxBuffer: 15 * 1024 * 1024,
          },
        );
        const asset = await encodeDeterministicWebp(
          rawBuf,
          256,
          "petitplanet.wiki (archive/cbt3-recipes)",
          archiveRef.sourceUrl,
        );
        mediaManifest.assets[asset.id] = asset;
        iconId = asset.id;
      } catch {
        // Fallback below
      }
    }
    if (!iconId) {
      iconId = await resolveXbgMediaIcon(xbgMediaMap.get(name), offlineMedia, mediaManifest);
    }
    if (iconId) iconCount++;

    const category: RecipeCategory =
      cooking?.category ??
      (name.startsWith("奇迹盛宴") ? "miracle" : name.includes("什锦") ? "free" : "other");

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
      description: card?.fields["描述"]?.trim() || null,
      acquisition:
        cooking?.neighborSource != null
          ? `${cooking.neighborSource} 友邻灶台事件赠送`
          : card?.fields["获取方式"]?.trim() || "烹饪",
      tags: splitList(card?.fields.tags),
      versionStatus: "ob-unverified",
      verifiedFields: [],
      sources: [...(card ? [dishSource] : []), ...(cooking ? [cookingSource] : [])],
      externalRefs: { xbgdwiki: { title: name } },
      category,
      difficulty: cooking?.difficulty ?? null,
      cookware: cooking?.cookware ?? null,
      energy: cooking?.energy ?? null,
      buff: parseBuff(cooking?.buffRaw ?? null),
      regionTag: card?.fields["区域标签"]?.trim() || null,
      dishTypes: cooking?.miracleType ? [cooking.miracleType] : [],
      neighborSource: cooking?.neighborSource ?? null,
      ingredients: (cooking?.ingredientsRaw ?? []).map((raw, idx) =>
        parseIngredientSlot(raw, idx + 1, tagLookup),
      ),
    });
  }

  saveCanonicalAndIds(
    "recipes",
    idsPath,
    registry,
    [dishSource, cookingSource],
    recipes,
    nowIso,
    mediaManifest,
  );
  console.log(`[ingest] recipes=${recipes.length}, icons=${iconCount}/${recipes.length}`);
}

// ---------- CREATURES ----------

function parseTimeOfDay(raw: string | undefined): "all" | "day" | "night" | null {
  if (!raw) return null;
  if (raw.includes("全天")) return "all";
  if (raw.includes("白天")) return "day";
  if (raw.includes("夜")) return "night";
  return null;
}

function parseWeather(raw: string | undefined): "any" | "rain" | "snow" | null {
  if (!raw) return null;
  if (raw.includes("任意")) return "any";
  if (raw.includes("雨")) return "rain";
  if (raw.includes("雪")) return "snow";
  return null;
}

function parseSeasons(raw: string | undefined): string[] {
  if (!raw) return [];
  if (raw.includes("全年")) return ["全年"];
  return raw
    .split(/[·、,，/\s]+/u)
    .map((s) => s.replace(/季$/u, "").trim())
    .filter(Boolean);
}

async function ingestCreatures(
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
  nowIso: string,
  mirrorFiles: ReadonlyMap<string, string>,
  mediaManifest: MediaManifest,
) {
  const specs: Array<{ title: string; subCategory: CreatureEntity["subCategory"] }> = [
    { title: "数据：水生生物", subCategory: "aquatic" },
    { title: "数据：陆地生物", subCategory: "terrestrial" },
    { title: "数据：海岸生物", subCategory: "coastal" },
  ];

  const { filePath: idsPath, registry, allocate } = loadOrCreateRegistry("creatures");
  const creatures: CreatureEntity[] = [];
  const creaturesByKey = new Map<string, CreatureEntity>();
  const sourceSummary: SourceRef[] = [];
  let iconCount = 0;

  for (const spec of specs) {
    const page = await loadPage(spec.title, cacheDir, useCacheOnly);
    const srcRef = makeSourceRef(page, nowIso);
    sourceSummary.push(srcRef);
    const rawCards = parseRawItemTemplates(page.page.content);
    const cards = parseItemTemplates(page.page.content);
    const xbgMediaMap = await loadXbgHtmlMediaMap(
      spec.title,
      rawCards,
      cacheDir,
      useCacheOnly,
      offlineMedia,
    );

    // Prefetch missing creature /media/ URLs in parallel
    const missingUrls: string[] = [];
    for (const card of cards) {
      const alias = CREATURE_MIRROR_ALIASES[card.name];
      const hasMirror = [card.fields.icon, card.name, alias].some(
        (k) => k && (mirrorFiles.has(k) || mirrorFiles.has(normalizeMirrorKey(k))),
      );
      if (!hasMirror) {
        const url =
          xbgMediaMap.get(card.name) ??
          (card.fields.icon ? xbgMediaMap.get(card.fields.icon) : undefined);
        if (url) missingUrls.push(url);
      }
    }
    await prefetchXbgMediaUrls(missingUrls, offlineMedia);

    for (const card of cards) {
      const dedupeKey = `${spec.subCategory}::${card.name}`;
      const newSpawn = {
        region: card.fields["地区"]?.trim() || null,
        habitat: card.fields["出没地"]?.trim() || null,
        seasons: parseSeasons(card.fields["活跃季节"]),
        timeOfDay: parseTimeOfDay(card.fields["出没时间"]),
        weather: parseWeather(card.fields["活跃天气"]),
      };

      const existing = creaturesByKey.get(dedupeKey);
      if (existing) {
        const spawnKey = JSON.stringify(newSpawn);
        if (!existing.spawns.some((s) => JSON.stringify(s) === spawnKey)) {
          existing.spawns.push(newSpawn);
        }
        if (!existing.catalogNumber && card.fields["图鉴编号"]?.trim()) {
          existing.catalogNumber = card.fields["图鉴编号"].trim();
        }
        if (!existing.quality && card.fields["稀有度"]) {
          existing.quality = mapColorToQuality(card.fields["稀有度"], true);
        }
        if (!existing.habit && card.fields["习性"]?.trim()) {
          existing.habit = card.fields["习性"].trim();
        }
        if (!existing.icon) {
          const fallbackIcon =
            (await resolveMirrorIcon(
              mirrorFiles,
              [card.fields.icon, card.name, CREATURE_MIRROR_ALIASES[card.name]],
              mediaManifest,
            )) ??
            (await resolveXbgMediaIcon(
              xbgMediaMap.get(card.name) ??
                (card.fields.icon ? xbgMediaMap.get(card.fields.icon) : undefined),
              offlineMedia,
              mediaManifest,
            ));
          if (fallbackIcon) {
            existing.icon = fallbackIcon;
            iconCount++;
          }
        }
        continue;
      }

      const regEntry = allocate(dedupeKey, card.name);

      const iconId =
        (await resolveMirrorIcon(
          mirrorFiles,
          [card.fields.icon, card.name, CREATURE_MIRROR_ALIASES[card.name]],
          mediaManifest,
        )) ??
        (await resolveXbgMediaIcon(
          xbgMediaMap.get(card.name) ??
            (card.fields.icon ? xbgMediaMap.get(card.fields.icon) : undefined),
          offlineMedia,
          mediaManifest,
        ));
      if (iconId) iconCount++;

      const sizeMin = card.fields["大小min"] ? Number(card.fields["大小min"]) : null;
      const sizeMax = card.fields["大小max"] ? Number(card.fields["大小max"]) : null;
      const isSnowfallOb =
        (card.fields["地区"] ?? "").includes("沐雪") ||
        (card.fields["系列"] ?? "").includes("沐雪");

      const entity: CreatureEntity = {
        id: regEntry.id,
        slug: regEntry.slug,
        legacyIds: regEntry.legacyIds,
        domain: "creatures",
        facets: ["collectible", "ingredient", "gift"],
        name: card.name,
        enName: null,
        aliases: regEntry.aliases,
        quality: mapColorToQuality(card.fields["稀有度"] || null, true),
        icon: iconId,
        description: card.fields["短评"]?.trim() || null,
        acquisition: card.fields["获取方式"]?.trim() || null,
        tags: splitList(card.fields.tags),
        versionStatus: isSnowfallOb ? "ob-verified" : "ob-unverified",
        verifiedFields: isSnowfallOb ? ["name", "spawns"] : [],
        sources: [srcRef],
        externalRefs: { xbgdwiki: { title: card.name, key: spec.subCategory } },
        subCategory: spec.subCategory,
        catalogNumber: card.fields["图鉴编号"]?.trim() || null,
        series: card.fields["系列"]?.trim() || null,
        speciesType: card.fields["类别"]?.trim() || null,
        scientificName: card.fields["学名"]?.trim() || null,
        sizeMin: sizeMin !== null && Number.isFinite(sizeMin) ? sizeMin : null,
        sizeMax: sizeMax !== null && Number.isFinite(sizeMax) ? sizeMax : null,
        spawns: [newSpawn],
        habit: card.fields["习性"]?.trim() || null,
      };
      creatures.push(entity);
      creaturesByKey.set(dedupeKey, entity);
    }
  }

  saveCanonicalAndIds(
    "creatures",
    idsPath,
    registry,
    sourceSummary,
    creatures,
    nowIso,
    mediaManifest,
  );
  console.log(`[ingest] creatures=${creatures.length}, icons=${iconCount}/${creatures.length}`);
}

// ---------- FLORA (with Parent + variants[] aggregation for crops) ----------

const CROP_VARIANT_PREFIXES: Array<{ prefix: string; key: string; quality: EntityQuality }> = [
  { prefix: "瘦小", key: "small", quality: "white" },
  { prefix: "奇异", key: "exotic", quality: "purple" },
  { prefix: "丰硕", key: "bountiful", quality: "purple" },
  { prefix: "梦幻果王", key: "dream-king", quality: "gold" },
  { prefix: "湖青果王", key: "lake-king", quality: "gold" },
  { prefix: "芝粉果王", key: "pink-king", quality: "gold" },
  { prefix: "春翠果王", key: "spring-king", quality: "gold" },
  { prefix: "青云果王", key: "cloud-king", quality: "gold" },
];

async function ingestFlora(
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
  nowIso: string,
  mirrorFiles: ReadonlyMap<string, string>,
  mediaManifest: MediaManifest,
) {
  const plantsPage = await loadPage("数据：植物", cacheDir, useCacheOnly);
  const miscPage = await loadPage("数据：杂物", cacheDir, useCacheOnly);
  const plantsSrc = makeSourceRef(plantsPage, nowIso);
  const miscSrc = makeSourceRef(miscPage, nowIso);

  const rawPlantCards = parseRawItemTemplates(plantsPage.page.content);
  const rawMiscCards = parseRawItemTemplates(miscPage.page.content);
  const plantCards = parseItemTemplates(plantsPage.page.content);
  const miscCards = parseItemTemplates(miscPage.page.content);
  const plantMediaMap = await loadXbgHtmlMediaMap(
    "数据：植物",
    rawPlantCards,
    cacheDir,
    useCacheOnly,
    offlineMedia,
  );
  const miscMediaMap = await loadXbgHtmlMediaMap(
    "数据：杂物",
    rawMiscCards,
    cacheDir,
    useCacheOnly,
    offlineMedia,
  );
  const combinedMediaMap = new Map<string, string>([...miscMediaMap, ...plantMediaMap]);

  // Prefetch all missing flora /media/ URLs (including crop variants) in parallel
  const missingUrls: string[] = [];
  for (const card of [...plantCards, ...miscCards]) {
    const iconKey = card.fields.icon || card.name;
    const hasMirror = [iconKey, card.name].some(
      (k) => k && (mirrorFiles.has(k) || mirrorFiles.has(normalizeMirrorKey(k))),
    );
    if (!hasMirror) {
      const url = combinedMediaMap.get(iconKey) ?? combinedMediaMap.get(card.name);
      if (url) missingUrls.push(url);
    }
  }
  await prefetchXbgMediaUrls(missingUrls, offlineMedia);

  const { filePath: idsPath, registry, allocate } = loadOrCreateRegistry("flora");

  // Group crops by base name into Parent + variants[]
  const cropGroups = new Map<
    string,
    {
      baseCard: ParsedItemCard | null;
      variantCards: Array<{ key: string; quality: EntityQuality; card: ParsedItemCard }>;
    }
  >();
  const nonCropCards: ParsedItemCard[] = [];

  for (const card of plantCards) {
    if (card.fields["子类"] === "作物") {
      const matchedPrefix = CROP_VARIANT_PREFIXES.find((p) => card.name.startsWith(p.prefix));
      const baseName = matchedPrefix ? card.name.slice(matchedPrefix.prefix.length) : card.name;
      const group = cropGroups.get(baseName) ?? { baseCard: null, variantCards: [] };
      if (matchedPrefix) {
        group.variantCards.push({ key: matchedPrefix.key, quality: matchedPrefix.quality, card });
      } else {
        group.baseCard = card;
      }
      cropGroups.set(baseName, group);
    } else {
      nonCropCards.push(card);
    }
  }

  const floraList: FloraEntity[] = [];
  let entityIconCount = 0;

  async function resolveFloraIcon(name: string, countForEntity = true): Promise<string | null> {
    const iconId =
      (await resolveMirrorIcon(mirrorFiles, [name], mediaManifest)) ??
      (await resolveXbgMediaIcon(
        combinedMediaMap.get(name) ?? combinedMediaMap.get(normalizeMirrorKey(name)),
        offlineMedia,
        mediaManifest,
      ));
    if (iconId && countForEntity) entityIconCount++;
    return iconId;
  }

  // 1. Crops (aggregated)
  for (const [baseName, group] of cropGroups.entries()) {
    const primary = group.baseCard ?? group.variantCards[0]!.card;
    const regEntry = allocate(baseName);
    const iconId = await resolveFloraIcon(baseName, true);

    const variants: FloraEntity["variants"] = [];
    if (group.baseCard) {
      variants.push({
        key: "normal",
        name: group.baseCard.name,
        quality: "blue",
        icon: iconId,
        description: group.baseCard.fields["描述"]?.trim() || null,
        tags: splitList(group.baseCard.fields.tags),
      });
    }
    for (const v of group.variantCards) {
      variants.push({
        key: v.key,
        name: v.card.name,
        quality: v.quality,
        icon: await resolveFloraIcon(v.card.name, false),
        description: v.card.fields["描述"]?.trim() || null,
        tags: splitList(v.card.fields.tags),
      });
    }

    floraList.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "flora",
      facets: ["collectible", "ingredient", "gift"],
      name: baseName,
      enName: null,
      aliases: regEntry.aliases,
      quality: "blue",
      icon: iconId,
      description: primary.fields["描述"]?.trim() || null,
      acquisition: primary.fields["获取方式"]?.trim() || "种植",
      tags: [...new Set(["作物", ...splitList(primary.fields.tags)])],
      versionStatus: "ob-unverified",
      verifiedFields: [],
      sources: [plantsSrc],
      externalRefs: { xbgdwiki: { title: baseName } },
      subCategory: "crop",
      regionTag: primary.fields["区域标签"]?.trim() || null,
      color: primary.fields["颜色"]?.trim() || null,
      variants,
    });
  }

  // 2. Non-crop plants (flowers, forage, environment)
  const subMap: Record<string, FloraEntity["subCategory"]> = {
    花: "flower",
    采摘材料: "forage",
    环境植物: "environment",
  };
  for (const card of nonCropCards) {
    const regEntry = allocate(card.name);
    const subCategory = subMap[card.fields["子类"] ?? ""] ?? "forage";
    const iconId = await resolveFloraIcon(card.fields.icon || card.name);

    floraList.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "flora",
      facets:
        subCategory === "flower" || subCategory === "forage"
          ? ["collectible", "ingredient", "gift", "craft-material"]
          : ["collectible", "craft-material"],
      name: card.name,
      enName: null,
      aliases: regEntry.aliases,
      quality: null,
      icon: iconId,
      description: card.fields["描述"]?.trim() || null,
      acquisition: card.fields["获取方式"]?.trim() || null,
      tags: splitList(card.fields.tags),
      versionStatus: "ob-unverified",
      verifiedFields: [],
      sources: [plantsSrc],
      externalRefs: { xbgdwiki: { title: card.name } },
      subCategory,
      regionTag: card.fields["区域标签"]?.trim() || null,
      color: card.fields["颜色"]?.trim() || null,
      variants: [],
    });
  }

  // 3. Misc / DIY materials
  const existingFloraNames = new Set(floraList.map((f) => f.name));
  for (const card of miscCards) {
    const isDuplicate = existingFloraNames.has(card.name);
    const sourceKey = isDuplicate ? `material:${card.name}` : card.name;
    const slugSeed = isDuplicate ? `${card.name}-material` : card.name;
    const regEntry = allocate(sourceKey, slugSeed);
    const iconId = await resolveFloraIcon(card.fields.icon || card.name);
    floraList.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "flora",
      facets: ["collectible", "craft-material", "gift"],
      name: isDuplicate ? `${card.name}（材料）` : card.name,
      enName: null,
      aliases: isDuplicate ? [card.name, ...regEntry.aliases] : regEntry.aliases,
      quality: null,
      icon: iconId,
      description: card.fields["描述"]?.trim() || null,
      acquisition: card.fields["获取方式"]?.trim() || null,
      tags: splitList(card.fields.tags),
      versionStatus: "ob-unverified",
      verifiedFields: [],
      sources: [miscSrc],
      externalRefs: { xbgdwiki: { title: card.name, key: "misc" } },
      subCategory: "material",
      regionTag: null,
      color: null,
      variants: [],
    });
  }

  saveCanonicalAndIds(
    "flora",
    idsPath,
    registry,
    [plantsSrc, miscSrc],
    floraList,
    nowIso,
    mediaManifest,
  );
  console.log(
    `[ingest] flora=${floraList.length} (crops=${cropGroups.size}), icons=${entityIconCount}/${floraList.length}`,
  );
}

// ---------- NEIGHBORS ----------

function parseNeighborQuickCards(
  content: string,
): Map<string, { favoriteItems: string[]; likedTags: string[]; dislikedTags: string[] }> {
  const map = new Map<
    string,
    { favoriteItems: string[]; likedTags: string[]; dislikedTags: string[] }
  >();
  for (const { head: name, fields } of parseNamedTemplates(content, "友邻卡")) {
    map.set(name, {
      favoriteItems: splitList(fields["喜爱"]),
      likedTags: splitList(fields["好感"]),
      dislikedTags: splitList(fields["反感"]),
    });
  }
  return map;
}

async function ingestNeighbors(
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
  nowIso: string,
  mirrorFiles: ReadonlyMap<string, string>,
  mediaManifest: MediaManifest,
) {
  const starbayPage = await loadPage("数据：星湾", cacheDir, useCacheOnly);
  const quickPage = await loadPage("友邻速查表", cacheDir, useCacheOnly);
  const starbaySrc = makeSourceRef(starbayPage, nowIso);
  const quickSrc = makeSourceRef(quickPage, nowIso);

  const rawCards = parseRawItemTemplates(starbayPage.page.content);
  const cards = parseItemTemplates(starbayPage.page.content);
  const xbgMediaMap = await loadXbgHtmlMediaMap(
    "数据：星湾",
    rawCards,
    cacheDir,
    useCacheOnly,
    offlineMedia,
  );
  const quickMap = parseNeighborQuickCards(quickPage.page.content);
  const { filePath: idsPath, registry, allocate } = loadOrCreateRegistry("neighbors");

  const missingUrls: string[] = [];
  for (const card of cards) {
    const hasMirror = [`头像_${card.name}`, card.name].some((k) => mirrorFiles.has(k));
    if (!hasMirror) {
      const url = xbgMediaMap.get(card.name);
      if (url) missingUrls.push(url);
    }
  }
  await prefetchXbgMediaUrls(missingUrls, offlineMedia);

  const neighbors: NeighborEntity[] = [];
  let iconCount = 0;

  for (const card of cards) {
    const regEntry = allocate(card.name);
    const quick = quickMap.get(card.name);

    const iconId =
      (await resolveMirrorIcon(mirrorFiles, [`头像_${card.name}`, card.name], mediaManifest)) ??
      (await resolveXbgMediaIcon(xbgMediaMap.get(card.name), offlineMedia, mediaManifest));
    if (iconId) iconCount++;

    neighbors.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "neighbors",
      facets: ["collectible"],
      name: card.name,
      enName: null,
      aliases: regEntry.aliases,
      quality: null,
      icon: iconId,
      description: card.fields["简介"]?.trim() || null,
      acquisition: card.fields["星球"]?.trim() ? `星海相遇 · ${card.fields["星球"]}` : null,
      tags: splitList(card.fields.tags),
      versionStatus: "ob-verified",
      verifiedFields: ["name", "galaxy", "role", "birthday"],
      sources: quick ? [starbaySrc, quickSrc] : [starbaySrc],
      externalRefs: { xbgdwiki: { title: card.name } },
      nickname: card.fields["昵称"]?.trim() || null,
      role: card.fields["身份"]?.trim() || null,
      birthday: card.fields["生日"]?.trim() || null,
      home: card.fields["住所"]?.trim() || null,
      galaxy: card.fields["星系"]?.trim() || null,
      planet: card.fields["星球"]?.trim() || null,
      debutSeason: card.fields["登场季节"]?.trim() || null,
      hobbies: splitList(card.fields["喜好"]),
      talents: splitList(card.fields["擅长"]),
      favoriteItems: quick?.favoriteItems ?? [],
      likedTags: quick?.likedTags ?? splitList(card.fields["喜好标签"]),
      dislikedTags: quick?.dislikedTags ?? splitList(card.fields["讨厌标签"]),
      giftHint: card.fields["礼物提示"]?.trim() || null,
    });
  }

  saveCanonicalAndIds(
    "neighbors",
    idsPath,
    registry,
    [starbaySrc, quickSrc],
    neighbors,
    nowIso,
    mediaManifest,
  );
  console.log(`[ingest] neighbors=${neighbors.length}, icons=${iconCount}/${neighbors.length}`);
}

// ---------- EXPLORE ----------

async function ingestExplore(
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
  nowIso: string,
  mirrorFiles: ReadonlyMap<string, string>,
  mediaManifest: MediaManifest,
) {
  const lucaPage = await loadPage("数据：露卡果实", cacheDir, useCacheOnly);
  const eventsPage = await loadPage("活动日历", cacheDir, useCacheOnly);
  const codesPage = await loadPage("兑换码", cacheDir, useCacheOnly);

  const lucaSrc = makeSourceRef(lucaPage, nowIso);
  const eventsSrc = makeSourceRef(eventsPage, nowIso);
  const codesSrc = makeSourceRef(codesPage, nowIso);

  const rawLucaCards = parseRawItemTemplates(lucaPage.page.content);
  const lucaCards = parseItemTemplates(lucaPage.page.content);
  const lucaMediaMap = await loadXbgHtmlMediaMap(
    "数据：露卡果实",
    rawLucaCards,
    cacheDir,
    useCacheOnly,
    offlineMedia,
  );
  const upMirrorFiles = buildMirrorFileIndex(path.join(MIRROR_ASSETS_DIR, "up"));

  const { filePath: idsPath, registry, allocate } = loadOrCreateRegistry("explore");
  const exploreItems: ExploreEntity[] = [];

  // 1. 公测兑换码
  for (const { head: code, fields } of parseNamedTemplates(codesPage.page.content, "兑换")) {
    const regEntry = allocate(`code:${code}`, `code-${code}`);
    exploreItems.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "explore",
      facets: ["collectible"],
      name: code,
      enName: null,
      aliases: [],
      quality: "gold",
      icon: null,
      description: fields["说明"]?.trim() || null,
      acquisition: "游戏内设置 → 兑换码",
      tags: ["公测兑换码"],
      versionStatus: "ob-verified",
      verifiedFields: ["code", "rewards"],
      sources: [codesSrc],
      externalRefs: { xbgdwiki: { title: "兑换码", key: code } },
      exploreCategory: "redeem-code",
      subType: fields["过期"]?.trim() || "公测有效",
      startDate: null,
      endDate: fields["过期"]?.trim() || null,
      code,
      rewards: fields["说明"]?.trim() || fields["奖励"]?.trim() || null,
      unlockCondition: null,
    });
  }

  // 2. 限时活动日历
  for (const { head: title, rawHead, fields } of parseNamedTemplates(
    eventsPage.page.content,
    "活动",
  )) {
    const isCbt = title.includes("三测");
    // Preserve rawHead as sourceKey so existing data/ids/explore.json IDs remain 100% stable
    const regEntry = allocate(`event:${rawHead}`, `event-${title}`);
    const poolTitleMatch = title.match(/^「([^」]+)」/u);
    const poolCandidates = poolTitleMatch ? poolTitleMatch[1]!.split("/").map((s) => s.trim()) : [];
    const eventIconId = await resolveMirrorIcon(upMirrorFiles, poolCandidates, mediaManifest);
    exploreItems.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "explore",
      facets: ["collectible"],
      name: title,
      enName: null,
      aliases: [],
      quality: mapColorToQuality(fields["颜色"] || null),
      icon: eventIconId,
      description: fields["说明"]?.trim() || null,
      acquisition: null,
      tags: splitList(fields["标签"]),
      versionStatus: isCbt ? "cbt-only" : "ob-verified",
      verifiedFields: isCbt ? [] : ["startDate", "endDate"],
      sources: [eventsSrc],
      externalRefs: { xbgdwiki: { title: "活动日历", key: rawHead } },
      exploreCategory: "event",
      subType: fields["标签"]?.trim() || "限时活动",
      startDate: fields["开始"]?.trim() || null,
      endDate: fields["结束"]?.trim() || null,
      code: null,
      rewards: null,
      unlockCondition: null,
    });
  }

  // 3. 露卡果实 (23)
  const missingLucaUrls: string[] = [];
  for (const card of lucaCards) {
    const alias = EXPLORE_LUCA_MIRROR_ALIASES[card.name];
    const hasMirror = [card.name, alias].some((k) => k && mirrorFiles.has(k));
    if (!hasMirror) {
      const url = lucaMediaMap.get(card.name);
      if (url) missingLucaUrls.push(url);
    }
  }
  await prefetchXbgMediaUrls(missingLucaUrls, offlineMedia);

  for (const card of lucaCards) {
    const regEntry = allocate(`luca:${card.name}`, `luca-${card.name}`);
    const iconId =
      (await resolveMirrorIcon(
        mirrorFiles,
        [card.name, EXPLORE_LUCA_MIRROR_ALIASES[card.name]],
        mediaManifest,
      )) ?? (await resolveXbgMediaIcon(lucaMediaMap.get(card.name), offlineMedia, mediaManifest));
    exploreItems.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "explore",
      facets: ["collectible"],
      name: card.name,
      enName: null,
      aliases: [],
      quality: null,
      icon: iconId,
      description: card.fields["描述"]?.trim() || null,
      acquisition: card.fields["获取方式"]?.trim() || null,
      tags: splitList(card.fields.tags),
      versionStatus: "ob-unverified",
      verifiedFields: [],
      sources: [lucaSrc],
      externalRefs: { xbgdwiki: { title: card.name } },
      exploreCategory: "luca-fruit",
      subType: card.fields["子类"]?.trim() || null,
      startDate: null,
      endDate: null,
      code: null,
      rewards: null,
      unlockCondition: card.fields["获取方式"]?.trim() || null,
    });
  }

  // 4. 公测星系与星屿生态区
  const galaxies: Array<{
    key: string;
    name: string;
    subType: string;
    description: string;
    tags: string[];
  }> = [
    {
      key: "hexia",
      name: "禾夏星系（含 H83 区星屿）",
      subType: "初始星系",
      description:
        "清爽绿野田园风格，初始农作物为水稻，盛产百合、桃花与竹林资源；初始陪伴友邻为云果与伊佐奇。",
      tags: ["禾夏", "初始星系", "水稻"],
    },
    {
      key: "taffeh",
      name: "塔法星系（含 T31 区星屿）",
      subType: "初始星系",
      description:
        "暖金旷野草原风格，初始农作物为小麦，盛产龙舌兰、向日葵与热带果木；初始陪伴友邻为云果与萨飞里。",
      tags: ["塔法", "初始星系", "小麦"],
    },
    {
      key: "snowfall-islands",
      name: "沐雪季星屿",
      subType: "公测限定星屿",
      description:
        "公测首季「沐雪季」开放的冰雪生态星屿，刷新沐雪季限定鱼类、昆虫、海岸生物与雪晶/纯净雪花材料。",
      tags: ["沐雪", "公测限定", "冬季"],
    },
  ];
  for (const g of galaxies) {
    const regEntry = allocate(`galaxy:${g.key}`, g.key);
    exploreItems.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "explore",
      facets: ["collectible"],
      name: g.name,
      enName: null,
      aliases: [],
      quality: "blue",
      icon: null,
      description: g.description,
      acquisition: "开局选择或星海航行探索",
      tags: g.tags,
      versionStatus: "ob-verified",
      verifiedFields: ["name", "description"],
      sources: [lucaSrc],
      externalRefs: { petit: { title: g.name } },
      exploreCategory: "galaxy",
      subType: g.subType,
      startDate: null,
      endDate: null,
      code: null,
      rewards: null,
      unlockCondition: null,
    });
  }

  saveCanonicalAndIds(
    "explore",
    idsPath,
    registry,
    [codesSrc, eventsSrc, lucaSrc],
    exploreItems,
    nowIso,
    mediaManifest,
  );
  const exploreIcons = exploreItems.filter((i) => i.icon).length;
  console.log(
    `[ingest] explore=${exploreItems.length}, icons=${exploreIcons}/${exploreItems.length}`,
  );
}

// ---------- FURNITURE ----------

function parseCraftMaterials(raw: string | undefined): Array<{ name: string; quantity: number }> {
  if (!raw) return [];
  const result: Array<{ name: string; quantity: number }> = [];
  for (const segment of raw
    .split(/[、,，\n]+/u)
    .map((s) => s.trim())
    .filter(Boolean)) {
    const match = segment.match(/^([^×xX*]+?)\s*[×xX*]\s*(\d+)$/u);
    if (match) {
      const name = match[1]!.trim();
      const quantity = Number(match[2]);
      if (name && Number.isInteger(quantity) && quantity > 0) {
        result.push({ name, quantity });
      }
    }
  }
  return result;
}

async function ingestFurniture(
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
  nowIso: string,
  mediaManifest: MediaManifest,
) {
  const page = await loadPage("数据：家具", cacheDir, useCacheOnly);
  const srcRef = makeSourceRef(page, nowIso);
  const rawCards = parseRawItemTemplates(page.page.content);
  const cards = parseItemTemplates(page.page.content);
  const mirrorFiles = buildMirrorFileIndex(path.join(MIRROR_ASSETS_DIR, "furniture"));
  const xbgMediaMap = await loadXbgHtmlMediaMap(
    "数据：家具",
    rawCards,
    cacheDir,
    useCacheOnly,
    offlineMedia,
  );
  const { filePath: idsPath, registry, allocate } = loadOrCreateRegistry("furniture");

  function furnitureMirrorKeys(card: ParsedItemCard): Array<string | undefined> {
    return [
      card.fields.icon,
      card.name,
      FURNITURE_MIRROR_ALIASES[card.name],
      card.name.startsWith("裁荷") ? card.name.replace(/^裁荷/u, "载荷") : undefined,
    ];
  }

  const missingUrls: string[] = [];
  for (const card of cards) {
    const hasMirror = furnitureMirrorKeys(card).some(
      (k) => k && (mirrorFiles.has(k) || mirrorFiles.has(normalizeMirrorKey(k))),
    );
    if (!hasMirror) {
      const url = xbgMediaMap.get(card.name);
      if (url) missingUrls.push(url);
    }
  }
  await prefetchXbgMediaUrls(missingUrls, offlineMedia);

  const items: FurnitureEntity[] = [];
  const byName = new Map<string, FurnitureEntity>();
  let iconCount = 0;

  for (const card of cards) {
    const craftMaterials = parseCraftMaterials(card.fields["合成材料"]);
    const existing = byName.get(card.name);
    if (existing) {
      if (existing.craftMaterials.length === 0 && craftMaterials.length > 0) {
        existing.craftMaterials = craftMaterials;
      }
      if (!existing.setName && card.fields["所属套组"]?.trim()) {
        existing.setName = card.fields["所属套组"].trim();
      }
      if (!existing.acquisition && card.fields["获取方式"]?.trim()) {
        existing.acquisition = card.fields["获取方式"].trim();
      }
      if (existing.materials.length === 0) {
        existing.materials = splitList(card.fields["材质"]);
      }
      if (existing.colors.length === 0) {
        existing.colors = splitList(card.fields["颜色"]);
      }
      continue;
    }

    const regEntry = allocate(card.name);
    const iconId =
      (await resolveMirrorIcon(mirrorFiles, furnitureMirrorKeys(card), mediaManifest)) ??
      (await resolveXbgMediaIcon(xbgMediaMap.get(card.name), offlineMedia, mediaManifest));
    if (iconId) iconCount++;

    const setName = card.fields["所属套组"]?.trim() || null;
    const tags = splitList(card.fields.tags);
    const isSnowfallOb =
      (setName ?? "").includes("雪") ||
      tags.some((t) => t.includes("沐雪")) ||
      craftMaterials.some((m) => m.name === "雪晶" || m.name === "纯净雪花");

    const entity: FurnitureEntity = {
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "furniture",
      facets: ["collectible", "gift"],
      name: card.name,
      enName: null,
      aliases: regEntry.aliases,
      quality: null,
      icon: iconId,
      description: card.fields["用途"]?.trim() || null,
      acquisition: card.fields["获取方式"]?.trim() || null,
      tags,
      versionStatus: isSnowfallOb ? "ob-verified" : "ob-unverified",
      verifiedFields: isSnowfallOb ? ["name"] : [],
      sources: [srcRef],
      externalRefs: { xbgdwiki: { title: card.name } },
      furnitureCategory: card.fields["家具分类"]?.trim() || null,
      materials: splitList(card.fields["材质"]),
      colors: splitList(card.fields["颜色"]),
      setName,
      craftMaterials,
    };
    items.push(entity);
    byName.set(card.name, entity);
  }

  saveCanonicalAndIds("furniture", idsPath, registry, [srcRef], items, nowIso, mediaManifest);
  console.log(
    `[ingest] furniture=${items.length}, craftable=${items.filter((i) => i.craftMaterials.length > 0).length}, icons=${iconCount}/${items.length}`,
  );
}

// ---------- OUTFITS ----------

async function ingestOutfits(
  cacheDir: string,
  useCacheOnly: boolean,
  offlineMedia: boolean,
  nowIso: string,
  mediaManifest: MediaManifest,
) {
  const page = await loadPage("数据：服饰", cacheDir, useCacheOnly);
  const srcRef = makeSourceRef(page, nowIso);
  const rawCards = parseRawItemTemplates(page.page.content);
  const cards = parseItemTemplates(page.page.content);
  const mirrorFiles = buildMirrorFileIndex(path.join(MIRROR_ASSETS_DIR, "clothing"));
  const xbgMediaMap = await loadXbgHtmlMediaMap(
    "数据：服饰",
    rawCards,
    cacheDir,
    useCacheOnly,
    offlineMedia,
  );
  const { filePath: idsPath, registry, allocate } = loadOrCreateRegistry("outfits");

  const missingUrls: string[] = [];
  for (const card of cards) {
    const hasMirror = [card.fields.icon, card.name, OUTFIT_MIRROR_ALIASES[card.name]].some(
      (k) => k && (mirrorFiles.has(k) || mirrorFiles.has(normalizeMirrorKey(k))),
    );
    if (!hasMirror) {
      const url = xbgMediaMap.get(card.name);
      if (url) missingUrls.push(url);
    }
  }
  await prefetchXbgMediaUrls(missingUrls, offlineMedia);

  const items: OutfitEntity[] = [];
  const seenNames = new Set<string>();
  let iconCount = 0;

  for (const card of cards) {
    if (seenNames.has(card.name)) continue;
    seenNames.add(card.name);

    const regEntry = allocate(card.name);
    const iconId =
      (await resolveMirrorIcon(
        mirrorFiles,
        [card.fields.icon, card.name, OUTFIT_MIRROR_ALIASES[card.name]],
        mediaManifest,
      )) ?? (await resolveXbgMediaIcon(xbgMediaMap.get(card.name), offlineMedia, mediaManifest));
    if (iconId) iconCount++;

    const setName = card.fields["所属套装"]?.trim() || null;
    const tags = splitList(card.fields.tags);
    const isSnowfallOb = (setName ?? "").includes("沐雪") || tags.some((t) => t.includes("沐雪"));

    items.push({
      id: regEntry.id,
      slug: regEntry.slug,
      legacyIds: regEntry.legacyIds,
      domain: "outfits",
      facets: ["collectible", "gift"],
      name: card.name,
      enName: null,
      aliases: regEntry.aliases,
      quality: null,
      icon: iconId,
      description: card.fields["描述"]?.trim() || null,
      acquisition: card.fields["获取方式"]?.trim() || null,
      tags,
      versionStatus: isSnowfallOb ? "ob-verified" : "ob-unverified",
      verifiedFields: isSnowfallOb ? ["name"] : [],
      sources: [srcRef],
      externalRefs: { xbgdwiki: { title: card.name } },
      outfitCategory: card.fields["服饰分类"]?.trim() || null,
      styles: splitList(card.fields["风格"]),
      colors: splitList(card.fields["颜色"]),
      materials: splitList(card.fields["材质"]),
      setName,
    });
  }

  saveCanonicalAndIds("outfits", idsPath, registry, [srcRef], items, nowIso, mediaManifest);
  console.log(`[ingest] outfits=${items.length}, icons=${iconCount}/${items.length}`);
}

function preserveExistingCanonicalIcons(
  canonicalPath: string,
  items: unknown[],
  mediaManifest: MediaManifest,
): void {
  if (!existsSync(canonicalPath)) return;
  const previous = canonicalDomainFileSchema.parse(JSON.parse(readFileSync(canonicalPath, "utf8")));
  const prevById = new Map(previous.items.map((item) => [item.id, item]));
  const isAssetAvailable = (iconId: string | null): iconId is string => {
    if (!iconId) return false;
    const asset = mediaManifest.assets[iconId];
    return Boolean(asset && existsSync(path.join(MEDIA_DIR, asset.filename)));
  };

  for (const rawItem of items) {
    const item = rawItem as {
      id: string;
      domain?: string;
      icon: string | null;
      variants?: Array<{ key: string; icon: string | null }>;
    };
    const prev = prevById.get(item.id);
    if (!prev) continue;
    if (!item.icon && isAssetAvailable(prev.icon)) {
      item.icon = prev.icon;
    }
    if (item.domain === "flora" && prev.domain === "flora" && item.variants) {
      const prevVariants = new Map(prev.variants.map((v) => [v.key, v.icon]));
      for (const variant of item.variants) {
        const prevVariantIcon = prevVariants.get(variant.key) ?? null;
        if (!variant.icon && isAssetAvailable(prevVariantIcon)) {
          variant.icon = prevVariantIcon;
        }
      }
    }
  }
}

function saveCanonicalAndIds(
  domain: CatalogDomain,
  idsPath: string,
  registry: IdRegistryFile,
  sourceSummary: SourceRef[],
  items: unknown[],
  nowIso: string,
  mediaManifest?: MediaManifest,
) {
  const canonicalPath = path.join(ROOT, "data", "canonical", `${domain}.json`);
  mkdirSync(path.dirname(idsPath), { recursive: true });
  mkdirSync(path.dirname(canonicalPath), { recursive: true });

  if (mediaManifest) {
    preserveExistingCanonicalIcons(canonicalPath, items, mediaManifest);
  }

  writeFileSync(idsPath, `${JSON.stringify(idRegistryFileSchema.parse(registry), null, 2)}\n`);
  const canonicalFile = canonicalDomainFileSchema.parse({
    schemaVersion: 1,
    domain,
    generatedAt: nowIso,
    sourceSummary,
    items,
  });
  writeFileSync(canonicalPath, `${JSON.stringify(canonicalFile, null, 2)}\n`);
}

function pruneUnreferencedMedia(mediaManifest: MediaManifest): void {
  const referencedIds = new Set<string>();
  const collect = (
    items: ReadonlyArray<{
      icon: string | null;
      domain: string;
      variants?: Array<{ icon: string | null }>;
    }>,
  ) => {
    for (const item of items) {
      if (item.icon) referencedIds.add(item.icon);
      if (item.domain === "flora" && item.variants) {
        for (const variant of item.variants) {
          if (variant.icon) referencedIds.add(variant.icon);
        }
      }
    }
  };

  for (const domainDef of catalogDomains) {
    const canonicalPath = path.join(ROOT, "data", "canonical", `${domainDef.domain}.json`);
    if (existsSync(canonicalPath)) {
      const parsed = canonicalDomainFileSchema.parse(
        JSON.parse(readFileSync(canonicalPath, "utf8")),
      );
      collect(parsed.items);
    }
    // Also preserve any media referenced exclusively by add/override patches; abort pruning if any domain has patch conflicts
    const merged = loadMergedDomainCatalog(ROOT, domainDef.domain);
    if (merged) {
      if (merged.conflicts.length > 0) {
        console.warn(
          `[ingest:media] skipped orphan pruning due to ${merged.conflicts.length} patch conflict(s) in ${domainDef.domain}`,
        );
        return;
      }
      collect(merged.items);
    }
  }

  let prunedEntries = 0;
  for (const assetId of Object.keys(mediaManifest.assets)) {
    if (!referencedIds.has(assetId)) {
      delete mediaManifest.assets[assetId];
      prunedEntries++;
    }
  }

  const activeFilenames = new Set(Object.values(mediaManifest.assets).map((a) => a.filename));
  let prunedFiles = 0;
  if (existsSync(MEDIA_DIR)) {
    for (const file of readdirSync(MEDIA_DIR)) {
      if (file.startsWith(".")) continue;
      if (!activeFilenames.has(file)) {
        rmSync(path.join(MEDIA_DIR, file));
        prunedFiles++;
      }
    }
  }
  if (prunedEntries > 0 || prunedFiles > 0) {
    console.log(
      `[ingest:media] pruned ${prunedEntries} unreferenced manifest entries and ${prunedFiles} orphan files`,
    );
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      "cache-dir": { type: "string", default: CACHE_DIR },
      "from-cache": { type: "string", default: "false" },
      "offline-media": { type: "string", default: "false" },
      domain: { type: "string", default: "all" },
    },
    strict: false,
  });
  const cacheDir = typeof values["cache-dir"] === "string" ? values["cache-dir"] : CACHE_DIR;
  const useCacheOnly = values["from-cache"] === "true";
  const offlineMedia = values["offline-media"] === "true";
  const domainArg = typeof values.domain === "string" ? values.domain : "all";
  const nowIso = new Date().toISOString();

  const taxonomy = ingredientTaxonomyFileSchema.parse(
    JSON.parse(readFileSync(TAXONOMY_PATH, "utf8")),
  );
  const tagLookup = buildTagLookup(taxonomy.tags);
  const mirrorFiles = buildMirrorFileIndex(MIRROR_ASSETS_DIR);

  const mediaManifest: MediaManifest = existsSync(MEDIA_MANIFEST_PATH)
    ? mediaManifestSchema.parse(JSON.parse(readFileSync(MEDIA_MANIFEST_PATH, "utf8")))
    : { schemaVersion: 1, assets: {} };

  const targets =
    domainArg === "all"
      ? ["recipes", "creatures", "flora", "neighbors", "explore", "furniture", "outfits"]
      : domainArg.split(",").map((d) => d.trim());

  if (targets.includes("recipes")) {
    await ingestRecipes(cacheDir, useCacheOnly, offlineMedia, nowIso, tagLookup, mediaManifest);
  }
  if (targets.includes("creatures")) {
    await ingestCreatures(cacheDir, useCacheOnly, offlineMedia, nowIso, mirrorFiles, mediaManifest);
  }
  if (targets.includes("flora")) {
    await ingestFlora(cacheDir, useCacheOnly, offlineMedia, nowIso, mirrorFiles, mediaManifest);
  }
  if (targets.includes("neighbors")) {
    await ingestNeighbors(cacheDir, useCacheOnly, offlineMedia, nowIso, mirrorFiles, mediaManifest);
  }
  if (targets.includes("explore")) {
    await ingestExplore(cacheDir, useCacheOnly, offlineMedia, nowIso, mirrorFiles, mediaManifest);
  }
  if (targets.includes("furniture")) {
    await ingestFurniture(cacheDir, useCacheOnly, offlineMedia, nowIso, mediaManifest);
  }
  if (targets.includes("outfits")) {
    await ingestOutfits(cacheDir, useCacheOnly, offlineMedia, nowIso, mediaManifest);
  }

  if (domainArg === "all" && !offlineMedia && mediaFetchFailures === 0) {
    pruneUnreferencedMedia(mediaManifest);
  } else if (domainArg === "all" && (offlineMedia || mediaFetchFailures > 0)) {
    console.log(
      `[ingest:media] skipped orphan pruning (offlineMedia=${offlineMedia}, fetchFailures=${mediaFetchFailures})`,
    );
  }

  writeFileSync(
    MEDIA_MANIFEST_PATH,
    `${JSON.stringify(mediaManifestSchema.parse(mediaManifest), null, 2)}\n`,
  );
}

await main();
