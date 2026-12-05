import { computed, onMounted, onUnmounted } from "vue";
import { legacyIdMap } from "~/generated/catalog-manifest";
import {
  CHECKLIST_STORAGE_KEY,
  createEmptyChecklist,
  mergeChecklists,
  parseChecklistJson,
} from "#shared/catalog/checklist";
import type { ChecklistStorage } from "#shared/catalog/schema";

export function useChecklist() {
  const storage = useState<ChecklistStorage>("petit-checklist-storage", () =>
    createEmptyChecklist("1970-01-01T00:00:00.000Z"),
  );
  const hydrated = useState<boolean>("petit-checklist-hydrated", () => false);
  const storageUnavailable = useState<boolean>("petit-checklist-unavailable", () => false);

  function persist(next: ChecklistStorage) {
    storage.value = next;
    if (!import.meta.client) return;
    try {
      window.localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      storageUnavailable.value = false;
    } catch {
      storageUnavailable.value = true;
    }
  }

  function loadFromLocalStorage() {
    if (!import.meta.client) return;
    try {
      const raw = window.localStorage.getItem(CHECKLIST_STORAGE_KEY);
      if (!raw) {
        storage.value = createEmptyChecklist();
        storageUnavailable.value = false;
        return;
      }
      const parsed = parseChecklistJson(raw, legacyIdMap);
      if (parsed.ok) {
        storage.value = parsed.data;
        if (parsed.migratedCount > 0) {
          persist(parsed.data);
        }
      } else {
        storage.value = createEmptyChecklist();
      }
      storageUnavailable.value = false;
    } catch {
      storageUnavailable.value = true;
    }
  }

  function onStorageEvent(event: StorageEvent) {
    if (event.key === CHECKLIST_STORAGE_KEY) {
      loadFromLocalStorage();
    }
  }

  onMounted(() => {
    if (!hydrated.value) {
      loadFromLocalStorage();
      hydrated.value = true;
    }
    window.addEventListener("storage", onStorageEvent);
  });

  onUnmounted(() => {
    if (import.meta.client) {
      window.removeEventListener("storage", onStorageEvent);
    }
  });

  const checkedSet = computed(() => new Set(Object.keys(storage.value.checked)));
  const totalChecked = computed(() => checkedSet.value.size);

  function isChecked(id: string): boolean {
    if (!hydrated.value) return false;
    return Boolean(storage.value.checked[id]);
  }

  function toggle(id: string) {
    const nextChecked = { ...storage.value.checked };
    if (nextChecked[id]) {
      delete nextChecked[id];
    } else {
      nextChecked[id] = true;
    }
    persist({
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      checked: nextChecked,
    });
  }

  function countIn(ids: readonly string[]): number {
    if (!hydrated.value) return 0;
    let count = 0;
    for (const id of ids) {
      if (storage.value.checked[id]) count++;
    }
    return count;
  }

  function exportJson(): string {
    return JSON.stringify(storage.value, null, 2);
  }

  function importJson(
    raw: string,
    mode: "merge" | "replace" = "merge",
  ): { ok: true; count: number; migratedCount: number } | { ok: false; error: string } {
    const parsed = parseChecklistJson(raw, legacyIdMap);
    if (!parsed.ok) return parsed;
    const merged = mergeChecklists(storage.value, parsed.data, mode);
    persist(merged);
    return {
      ok: true,
      count: Object.keys(merged.checked).length,
      migratedCount: parsed.migratedCount,
    };
  }

  function clearAll() {
    persist(createEmptyChecklist());
  }

  return {
    hydrated,
    storageUnavailable,
    checkedSet,
    totalChecked,
    isChecked,
    toggle,
    countIn,
    exportJson,
    importJson,
    clearAll,
  };
}
