import { checklistStorageSchema, type ChecklistStorage } from "./schema.ts";

export const CHECKLIST_STORAGE_KEY = "petit.checklist.v1";

export function createEmptyChecklist(now = new Date().toISOString()): ChecklistStorage {
  return {
    schemaVersion: 1,
    updatedAt: now,
    checked: {},
  };
}

export function migrateChecklistIds(
  storage: ChecklistStorage,
  legacyIdMap: Readonly<Record<string, string>>,
): { storage: ChecklistStorage; migratedCount: number } {
  const nextChecked: Record<string, true> = {};
  let migratedCount = 0;

  for (const key of Object.keys(storage.checked)) {
    const mapped = legacyIdMap[key];
    if (mapped && mapped !== key) {
      nextChecked[mapped] = true;
      migratedCount++;
    } else {
      nextChecked[key] = true;
    }
  }

  return {
    storage: {
      schemaVersion: 1,
      updatedAt: storage.updatedAt,
      checked: nextChecked,
    },
    migratedCount,
  };
}

export function parseChecklistJson(
  raw: string,
  legacyIdMap: Readonly<Record<string, string>> = {},
): { ok: true; data: ChecklistStorage; migratedCount: number } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "JSON 格式无效，无法解析收集记录。" };
  }

  const result = checklistStorageSchema.safeParse(parsed);
  if (!result.success) {
    return { ok: false, error: "收集记录格式不匹配（需要 petit.checklist.v1 结构）。" };
  }

  const { storage, migratedCount } = migrateChecklistIds(result.data, legacyIdMap);
  return { ok: true, data: storage, migratedCount };
}

export function mergeChecklists(
  current: ChecklistStorage,
  incoming: ChecklistStorage,
  mode: "merge" | "replace",
  now = new Date().toISOString(),
): ChecklistStorage {
  if (mode === "replace") {
    return {
      schemaVersion: 1,
      updatedAt: now,
      checked: { ...incoming.checked },
    };
  }
  return {
    schemaVersion: 1,
    updatedAt: now,
    checked: {
      ...current.checked,
      ...incoming.checked,
    },
  };
}
