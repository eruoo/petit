import { catalogEntitySchema, type CatalogEntity, type PatchEntry } from "./schema.ts";

export interface PatchConflict {
  patchId: string;
  entityId: string;
  path?: string;
  reason: string;
  expectedBase?: unknown;
  actualBase?: unknown;
  targetValue?: unknown;
}

export interface StalePatchWarning {
  patchId: string;
  entityId: string;
  path?: string;
  reason: string;
}

export interface PatchApplicationResult<T extends CatalogEntity = CatalogEntity> {
  items: T[];
  conflicts: PatchConflict[];
  staleWarnings: StalePatchWarning[];
  appliedPatchIds: string[];
}

function stableEquals(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function getByPath(target: Record<string, unknown>, path: string): unknown {
  const segments = path.split(".");
  let current: unknown = target;
  for (const segment of segments) {
    if (current === null || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segment];
  }
  return current;
}

function setByPath(target: Record<string, unknown>, path: string, value: unknown): void {
  const segments = path.split(".");
  let current: Record<string, unknown> = target;
  for (let i = 0; i < segments.length - 1; i++) {
    const segment = segments[i]!;
    const next = current[segment];
    if (next === null || typeof next !== "object") {
      current[segment] = {};
    }
    current = current[segment] as Record<string, unknown>;
  }
  const leaf = segments[segments.length - 1]!;
  current[leaf] = structuredClone(value);
}

export function applyDomainPatches<T extends CatalogEntity>(
  baseItems: readonly T[],
  patches: readonly PatchEntry[],
): PatchApplicationResult<T> {
  const itemsById = new Map<string, T>();
  const orderedIds: string[] = [];

  for (const item of baseItems) {
    const cloned = structuredClone(item);
    itemsById.set(cloned.id, cloned);
    orderedIds.push(cloned.id);
  }

  const conflicts: PatchConflict[] = [];
  const staleWarnings: StalePatchWarning[] = [];
  const appliedPatchIds: string[] = [];

  for (const patch of patches) {
    if (patch.op === "add") {
      if (itemsById.has(patch.entityId)) {
        const existing = itemsById.get(patch.entityId);
        if (stableEquals(existing, patch.value)) {
          staleWarnings.push({
            patchId: patch.id,
            entityId: patch.entityId,
            reason: "上游已收录相同实体，该 add 补丁可清理",
          });
          continue;
        }
        conflicts.push({
          patchId: patch.id,
          entityId: patch.entityId,
          reason: "add 补丁目标实体已存在于上游底表且内容不同",
          actualBase: existing,
          targetValue: patch.value,
        });
        continue;
      }
      const parsedAdded = catalogEntitySchema.safeParse(patch.value);
      if (!parsedAdded.success) {
        conflicts.push({
          patchId: patch.id,
          entityId: patch.entityId,
          reason: `add 补丁实体结构校验失败：${parsedAdded.error.issues[0]?.message ?? "invalid entity"}`,
          targetValue: patch.value,
        });
        continue;
      }
      if (parsedAdded.data.id !== patch.entityId) {
        conflicts.push({
          patchId: patch.id,
          entityId: patch.entityId,
          reason: `add 补丁实体 id (${parsedAdded.data.id}) 与 entityId 不一致`,
          targetValue: patch.value,
        });
        continue;
      }
      itemsById.set(patch.entityId, structuredClone(parsedAdded.data) as T);
      orderedIds.push(patch.entityId);
      appliedPatchIds.push(patch.id);
      continue;
    }

    const entity = itemsById.get(patch.entityId);
    if (!entity) {
      conflicts.push({
        patchId: patch.id,
        entityId: patch.entityId,
        path: patch.path,
        reason: "孤儿补丁：上游底表中不存在该 entityId",
      });
      continue;
    }

    if (patch.op === "exclude") {
      itemsById.delete(patch.entityId);
      appliedPatchIds.push(patch.id);
      continue;
    }

    if (!patch.path) {
      conflicts.push({
        patchId: patch.id,
        entityId: patch.entityId,
        reason: "override 补丁必须指定字段路径 path",
      });
      continue;
    }

    const record = entity as unknown as Record<string, unknown>;
    const currentUpstream = getByPath(record, patch.path);

    if (stableEquals(currentUpstream, patch.value)) {
      staleWarnings.push({
        patchId: patch.id,
        entityId: patch.entityId,
        path: patch.path,
        reason: "上游字段值已与补丁目标值一致，补丁可清理",
      });
      if (patch.markVerified && !entity.verifiedFields.includes(patch.path)) {
        entity.verifiedFields.push(patch.path);
      }
      continue;
    }

    if (!("expectedBase" in patch)) {
      conflicts.push({
        patchId: patch.id,
        entityId: patch.entityId,
        path: patch.path,
        reason: "override 补丁缺少 expectedBase 基准值，无法执行三方合并检查",
        actualBase: currentUpstream,
        targetValue: patch.value,
      });
      continue;
    }

    if (!stableEquals(currentUpstream, patch.expectedBase)) {
      conflicts.push({
        patchId: patch.id,
        entityId: patch.entityId,
        path: patch.path,
        reason: "三方合并冲突：上游基线值已变更且与补丁目标值不同",
        expectedBase: patch.expectedBase,
        actualBase: currentUpstream,
        targetValue: patch.value,
      });
      continue;
    }

    const candidate = structuredClone(entity);
    const candidateRecord = candidate as unknown as Record<string, unknown>;
    setByPath(candidateRecord, patch.path, patch.value);
    if (patch.markVerified && !candidate.verifiedFields.includes(patch.path)) {
      candidate.verifiedFields.push(patch.path);
    }
    const parsedCandidate = catalogEntitySchema.safeParse(candidate);
    if (!parsedCandidate.success) {
      conflicts.push({
        patchId: patch.id,
        entityId: patch.entityId,
        path: patch.path,
        reason: `override 补丁应用后实体结构校验失败：${parsedCandidate.error.issues[0]?.message ?? "invalid field value"}`,
        actualBase: currentUpstream,
        targetValue: patch.value,
      });
      continue;
    }
    itemsById.set(patch.entityId, parsedCandidate.data as T);
    appliedPatchIds.push(patch.id);
  }

  const items: T[] = [];
  for (const id of orderedIds) {
    const item = itemsById.get(id);
    if (item) items.push(item);
  }

  return { items, conflicts, staleWarnings, appliedPatchIds };
}
