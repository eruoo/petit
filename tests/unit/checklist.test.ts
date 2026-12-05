import { describe, expect, it } from "vitest";
import {
  createEmptyChecklist,
  mergeChecklists,
  parseChecklistJson,
} from "../../shared/catalog/checklist.ts";

describe("checklist serialization and legacy ID migration", () => {
  it("migrates legacy IDs on import while preserving unknown IDs", () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      updatedAt: "2026-12-05T00:00:00.000Z",
      checked: {
        "old-recipe-001": true,
        "recipe:keep-me": true,
      },
    });
    const parsed = parseChecklistJson(raw, { "old-recipe-001": "recipe:he-xu-hua-guo-cha" });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.migratedCount).toBe(1);
    expect(parsed.data.checked).toEqual({
      "recipe:he-xu-hua-guo-cha": true,
      "recipe:keep-me": true,
    });
  });

  it("supports merge and replace import modes cleanly", () => {
    const current = {
      ...createEmptyChecklist("2026-12-05T00:00:00.000Z"),
      checked: { "recipe:a": true as const },
    };
    const incoming = {
      ...createEmptyChecklist("2026-12-05T01:00:00.000Z"),
      checked: { "recipe:b": true as const },
    };

    expect(mergeChecklists(current, incoming, "merge").checked).toEqual({
      "recipe:a": true,
      "recipe:b": true,
    });
    expect(mergeChecklists(current, incoming, "replace").checked).toEqual({
      "recipe:b": true,
    });
  });

  it("rejects malformed JSON and wrong schema versions safely", () => {
    expect(parseChecklistJson("{broken").ok).toBe(false);
    expect(parseChecklistJson(JSON.stringify({ schemaVersion: 99, checked: {} })).ok).toBe(false);
  });
});
