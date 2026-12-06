import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { loadMergedDomainCatalog } from "./lib/load-catalog.ts";

const ROOT = process.cwd();
const CACHE_DIR = path.join(ROOT, ".cache", "ingest", "petitplanetdb");
const BASE_URL = "https://petitplanetdb.wiki";

function fetchText(routePath: string, cacheName: string, fromCache: boolean): string | null {
  const cachePath = path.join(CACHE_DIR, cacheName);
  if (fromCache && existsSync(cachePath)) {
    return readFileSync(cachePath, "utf8");
  }
  try {
    const text = execFileSync("curl", ["-sSL", "-m", "10", `${BASE_URL}${routePath}`], {
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    });
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(cachePath, text);
    return text;
  } catch (error) {
    console.warn(`[crosscheck] 无法访问 ${BASE_URL}${routePath}: ${String(error)}`);
    return existsSync(cachePath) ? readFileSync(cachePath, "utf8") : null;
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/giu, " ")
    .replace(/<style[\s\S]*?<\/style>/giu, " ")
    .replace(/<[^>]+>/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

function main() {
  const { values } = parseArgs({
    options: {
      "from-cache": { type: "string", default: "false" },
    },
    strict: false,
  });
  const fromCache = values["from-cache"] === "true";

  console.log("=== Petit Secondary Source Cross-Check (petitplanetdb.wiki) ===");

  const sitemap = fetchText("/sitemap.xml", "sitemap.xml", fromCache);
  if (!sitemap) {
    console.log("跳过在线核对（无缓存且网络不可达）。");
    return;
  }

  const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>(?:<lastmod>([^<]+)<\/lastmod>)?/gu)].map(
    (m) => ({ loc: m[1]!, lastmod: m[2] ?? "unknown" }),
  );
  console.log(`- Sitemap entries: ${urls.length}`);
  for (const u of urls.filter((x) =>
    ["/codes", "/neighbors", "/recipes", "/season-of-snowfall"].some((p) => x.loc.endsWith(p)),
  )) {
    console.log(`  · ${u.loc} (lastmod: ${u.lastmod})`);
  }

  // 1. Cross-check redeem codes (Global active table vs local Global-tagged codes)
  const codesHtml = fetchText("/codes", "codes.html", fromCache);
  if (codesHtml) {
    const text = stripHtml(codesHtml);
    const startIdx = text.indexOf("Code &amp; Status");
    const endIdx = text.indexOf("Expired Codes Archive");
    if (startIdx === -1 || endIdx <= startIdx) {
      console.log("- Redeem codes: 未识别有效码表边界，跳过比对。");
    } else {
      const activeSection = text.slice(startIdx, endIdx);
      const globalCodes = [
        ...new Set(
          [...activeSection.matchAll(/\b(?:PTPL[A-Z0-9]{4,}|CUPTPL[A-Z0-9]{4,}|[A-Z0-9]{12})\b/gu)]
            .map((m) => m[0]!)
            .filter((c) => /[A-Z]/u.test(c) && /\d/u.test(c)),
        ),
      ];

      const exploreMerged = loadMergedDomainCatalog(ROOT, "explore");
      const allLocalCodes = (exploreMerged?.items ?? []).filter(
        (i) => i.domain === "explore" && i.exploreCategory === "redeem-code" && i.code,
      );
      const localGlobalCodes = new Set(
        allLocalCodes
          .filter((i) => i.tags.includes("国际服"))
          .map((i) => (i.domain === "explore" ? (i.code ?? "") : "")),
      );

      const overlap = globalCodes.filter((c) => localGlobalCodes.has(c));
      const globalOnly = globalCodes.filter((c) => !localGlobalCodes.has(c));
      console.log(
        `- Redeem codes: localTotal=${allLocalCodes.length} (localGlobal=${localGlobalCodes.size}), petitplanetdb(Active Global)=${globalCodes.length}, overlap=${overlap.length}`,
      );
      if (globalOnly.length > 0) {
        console.log(
          `  · Active Global codes not yet in local catalog: ${globalOnly.slice(0, 12).join(", ")}`,
        );
      }
    }
  }

  // 2. Cross-check neighbor launch wave count
  const neighborsHtml = fetchText("/neighbors", "neighbors.html", fromCache);
  if (neighborsHtml) {
    const text = stripHtml(neighborsHtml);
    const launchMatch = text.match(/Dec 4 Launch\s*\((\d+)\)/u);
    const snowfallMatch = text.match(/Dec 11 Snowfall\s*\((\d+)\)/u);
    const localNeighbors = loadMergedDomainCatalog(ROOT, "neighbors")?.items.length ?? 0;
    console.log(
      `- Neighbors roster: local=${localNeighbors}, petitplanetdb Dec4Launch=${launchMatch?.[1] ?? "?"}, Dec11Snowfall=${snowfallMatch?.[1] ?? "?"}`,
    );
  }
}

main();
