<script setup lang="ts">
import { computed, onMounted, watch } from "vue";
import { useCatalogShards } from "~/composables/useCatalogShards";
import type { EntityRelations } from "#shared/catalog/schema";

const props = defineProps<{
  entityId: string;
}>();

const { relationsMap, loadRelationsShard } = useCatalogShards();

const { data: ssrSingleRel } = await useAsyncData<EntityRelations | null>(
  () => `entity-rel:${props.entityId}`,
  async () => {
    if (import.meta.server) {
      const mod = await import("~/generated/catalog-relations");
      return mod.ssrRelations[props.entityId] ?? null;
    }
    if (relationsMap.value) {
      return relationsMap.value[props.entityId] ?? null;
    }
    const map = await loadRelationsShard();
    return map[props.entityId] ?? null;
  },
  { watch: [() => props.entityId] },
);

onMounted(() => {
  if (!ssrSingleRel.value && !relationsMap.value) {
    void loadRelationsShard();
  }
});

watch(
  () => props.entityId,
  () => {
    if (import.meta.client && !relationsMap.value) {
      void loadRelationsShard();
    }
  },
);

const rel = computed<EntityRelations | null>(
  () => relationsMap.value?.[props.entityId] ?? ssrSingleRel.value ?? null,
);

const hasAny = computed(() => {
  const r = rel.value;
  if (!r) return false;
  return (
    r.usedInRecipesDirect.length > 0 ||
    r.usedInRecipesByTag.length > 0 ||
    r.giftedToNeighbors.length > 0 ||
    r.secretRecipesFromNeighbor.length > 0 ||
    r.usedInFurnitureCraft.length > 0 ||
    r.sameSetItems.length > 0
  );
});
</script>

<template>
  <section v-if="rel && hasAny" class="relations-section" aria-label="关联图鉴">
    <h3 class="section-title">关联图鉴</h3>

    <div v-if="rel.secretRecipesFromNeighbor.length > 0" class="rel-group">
      <h4>专属秘制料理</h4>
      <div class="pill-wrap">
        <NuxtLink
          v-for="item in rel.secretRecipesFromNeighbor"
          :key="item.id"
          :to="item.path"
          class="rel-pill"
        >
          {{ item.name }}
        </NuxtLink>
      </div>
    </div>

    <div v-if="rel.giftedToNeighbors.length > 0" class="rel-group">
      <h4>喜爱此物品的友邻</h4>
      <div class="pill-wrap">
        <NuxtLink
          v-for="item in rel.giftedToNeighbors"
          :key="item.id"
          :to="item.path"
          class="rel-pill is-accent"
        >
          {{ item.name }}
        </NuxtLink>
      </div>
    </div>

    <div v-if="rel.usedInRecipesDirect.length > 0" class="rel-group">
      <h4>配方直接点名使用（{{ rel.usedInRecipesDirect.length }}）</h4>
      <div class="pill-wrap">
        <NuxtLink
          v-for="item in rel.usedInRecipesDirect"
          :key="item.id"
          :to="item.path"
          class="rel-pill"
        >
          {{ item.name }}
        </NuxtLink>
      </div>
    </div>

    <div v-if="rel.usedInRecipesByTag.length > 0" class="rel-group">
      <h4>符合可替代类别的料理（{{ rel.usedInRecipesByTag.length }}）</h4>
      <div class="pill-wrap">
        <NuxtLink
          v-for="item in rel.usedInRecipesByTag.slice(0, 24)"
          :key="`${item.id}-${item.viaTag}`"
          :to="item.path"
          class="rel-pill is-soft"
        >
          <span>{{ item.name }}</span>
          <span v-if="item.viaTag" class="via-tag">{{ item.viaTag }}</span>
        </NuxtLink>
      </div>
      <p v-if="rel.usedInRecipesByTag.length > 24" class="more-note">
        另有 {{ rel.usedInRecipesByTag.length - 24 }} 道料理可通过对应食材类别替代使用。
      </p>
    </div>

    <div v-if="rel.usedInFurnitureCraft.length > 0" class="rel-group">
      <h4>用于家具合成（{{ rel.usedInFurnitureCraft.length }}）</h4>
      <div class="pill-wrap">
        <NuxtLink
          v-for="item in rel.usedInFurnitureCraft.slice(0, 24)"
          :key="item.id"
          :to="item.path"
          class="rel-pill"
        >
          {{ item.name }}<span v-if="item.quantity" class="via-tag">×{{ item.quantity }}</span>
        </NuxtLink>
      </div>
      <p v-if="rel.usedInFurnitureCraft.length > 24" class="more-note">
        另有 {{ rel.usedInFurnitureCraft.length - 24 }} 件家具使用此材料合成。
      </p>
    </div>

    <div v-if="rel.sameSetItems.length > 0" class="rel-group">
      <h4>同套组 / 同套装（{{ rel.sameSetItems.length }}）</h4>
      <div class="pill-wrap">
        <NuxtLink
          v-for="item in rel.sameSetItems.slice(0, 24)"
          :key="item.id"
          :to="item.path"
          class="rel-pill is-soft"
        >
          {{ item.name }}
        </NuxtLink>
      </div>
      <p v-if="rel.sameSetItems.length > 24" class="more-note">
        另有 {{ rel.sameSetItems.length - 24 }} 件同套组物品。
      </p>
    </div>
  </section>
</template>

<style scoped>
.relations-section {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
  padding-top: 1rem;
  border-top: 1px solid var(--petit-color-border);
}
.section-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
}
.rel-group {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.rel-group h4 {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--petit-color-foreground-muted);
}
.pill-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.rel-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--petit-color-link);
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}
.rel-pill:hover {
  border-color: var(--petit-color-border-selected);
  background: var(--petit-color-surface-hover);
}
.rel-pill.is-accent {
  background: var(--petit-color-surface-accent-soft);
  border-color: color-mix(in srgb, var(--petit-color-border-selected) 45%, transparent);
  color: var(--petit-color-foreground-heading);
}
.rel-pill.is-soft {
  background: var(--petit-color-surface-band);
}
.via-tag {
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--petit-color-foreground-muted);
}
.more-note {
  margin: 0;
  font-size: 0.78rem;
  color: var(--petit-color-foreground-muted);
}
</style>
