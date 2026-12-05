<script setup lang="ts">
import { entityPathById, entityPathByName } from "~/generated/catalog-links";
import EntityDetailShell from "./EntityDetailShell.vue";
import type { FurnitureEntity } from "#shared/catalog/schema";

const props = defineProps<{
  furniture: FurnitureEntity;
}>();

function resolveMaterialPath(mat: { name: string; ref?: string }): string | null {
  if (mat.ref && entityPathById[mat.ref]) {
    return entityPathById[mat.ref] ?? null;
  }
  return entityPathByName[mat.name] ?? null;
}
</script>

<template>
  <EntityDetailShell
    :entity-id="props.furniture.id"
    :name="props.furniture.name"
    :icon="props.furniture.icon"
    :quality="props.furniture.quality"
    :version-status="props.furniture.versionStatus"
    :description="props.furniture.description"
    :tags="props.furniture.tags"
    :sources="props.furniture.sources"
  >
    <template #badges>
      <span v-if="props.furniture.furnitureCategory" class="category-chip">
        {{ props.furniture.furnitureCategory }}
      </span>
      <span v-if="props.furniture.setName" class="set-chip">
        {{ props.furniture.setName }}套组
      </span>
    </template>

    <template #facts>
      <div v-if="props.furniture.furnitureCategory" class="fact-item">
        <dt>家具分类</dt>
        <dd>{{ props.furniture.furnitureCategory }}</dd>
      </div>
      <div v-if="props.furniture.setName" class="fact-item">
        <dt>所属套组</dt>
        <dd>{{ props.furniture.setName }}</dd>
      </div>
      <div v-if="props.furniture.materials.length > 0" class="fact-item">
        <dt>材质</dt>
        <dd>{{ props.furniture.materials.join("、") }}</dd>
      </div>
      <div v-if="props.furniture.colors.length > 0" class="fact-item">
        <dt>配色</dt>
        <dd>{{ props.furniture.colors.join("、") }}</dd>
      </div>
      <div v-if="props.furniture.acquisition" class="fact-item">
        <dt>获取方式</dt>
        <dd>{{ props.furniture.acquisition }}</dd>
      </div>
    </template>

    <section
      v-if="props.furniture.craftMaterials.length > 0"
      class="detail-section"
      aria-label="手工制作材料"
    >
      <h3 class="section-title">蓝图制作材料</h3>
      <ul class="material-list">
        <li v-for="mat in props.furniture.craftMaterials" :key="`${mat.name}-${mat.quantity}`">
          <NuxtLink
            v-if="resolveMaterialPath(mat)"
            :to="resolveMaterialPath(mat) ?? '/flora'"
            class="material-pill is-link"
          >
            <span>{{ mat.name }}</span>
            <strong class="qty-badge">×{{ mat.quantity }}</strong>
          </NuxtLink>
          <span v-else class="material-pill">
            <span>{{ mat.name }}</span>
            <strong class="qty-badge">×{{ mat.quantity }}</strong>
          </span>
        </li>
      </ul>
    </section>
  </EntityDetailShell>
</template>

<style scoped>
.material-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.55rem;
}
.material-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.86rem;
  font-weight: 600;
}
.material-pill.is-link {
  color: var(--petit-color-link);
}
.material-pill.is-link:hover {
  border-color: var(--petit-color-border-selected);
  background: var(--petit-color-surface-hover);
}
.qty-badge {
  font-size: 0.8rem;
  color: var(--petit-color-foreground-accent);
}
</style>
