import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { filterCreatures, filterFlora, filterNeighbors } from "../../shared/catalog/search.ts";
import {
  canonicalDomainFileSchema,
  type CreatureEntity,
  type FloraEntity,
  type NeighborEntity,
} from "../../shared/catalog/schema.ts";

const ROOT = process.cwd();

function loadDomain<T>(domain: string): T[] {
  const raw = JSON.parse(
    readFileSync(path.join(ROOT, `data/canonical/${domain}.json`), "utf8"),
  ) as unknown;
  return canonicalDomainFileSchema.parse(raw).items as T[];
}

describe("Phase 2 domain canonical datasets & filters", () => {
  it("filters creatures accurately by subCategory, region, season, timeOfDay, and weather", () => {
    const creatures = loadDomain<CreatureEntity>("creatures");
    expect(creatures.length).toBeGreaterThanOrEqual(250);
    // Ensure upstream duplicate rows are cleanly deduplicated
    expect(creatures.filter((c) => c.name === "银鱼")).toHaveLength(1);

    const snowfallFish = filterCreatures(creatures, {
      subCategory: "aquatic",
      region: "沐雪",
      season: "冬",
      timeOfDay: "day",
      weather: "snow",
    });
    expect(snowfallFish.length).toBeGreaterThan(0);
    for (const fish of snowfallFish) {
      expect(fish.subCategory).toBe("aquatic");
      expect(fish.spawns.some((s) => (s.region ?? "").includes("沐雪"))).toBe(true);
    }
  });

  it("aggregates 5-form crop variants under parent flora entities and supports variant search", () => {
    const flora = loadDomain<FloraEntity>("flora");
    const wheat = flora.find((f) => f.name === "小麦");
    expect(wheat).toBeDefined();
    expect(wheat!.subCategory).toBe("crop");
    expect(wheat!.variants.length).toBe(5);
    expect(wheat!.variants.some((v) => v.name === "梦幻果王小麦")).toBe(true);

    // Search by variant name finds parent crop
    const found = filterFlora(flora, { query: "梦幻果王小麦" });
    expect(found.map((f) => f.name)).toContain("小麦");

    // Snowfall DIY materials parsed properly (not broken as 星湾)
    expect(flora.some((f) => f.name === "寒松木")).toBe(true);
    expect(flora.some((f) => f.name === "纯净雪花")).toBe(true);
  });

  it("filters neighbors by galaxy and favorite gift keywords", () => {
    const neighbors = loadDomain<NeighborEntity>("neighbors");
    expect(neighbors.length).toBe(12);
    const hexia = filterNeighbors(neighbors, { galaxy: "禾夏星系" });
    expect(hexia.length).toBeGreaterThanOrEqual(4);
    const likesAppleIce = filterNeighbors(neighbors, { query: "竹香苹果冰" });
    expect(likesAppleIce.map((n) => n.name)).toContain("云果");
  });
});
