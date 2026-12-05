<script setup lang="ts">
import EntityDetailShell from "./EntityDetailShell.vue";
import QualityBadge from "./QualityBadge.vue";
import { floraSubCategoryLabels } from "#shared/catalog/search";
import type { FloraEntity } from "#shared/catalog/schema";

const props = defineProps<{
  flora: FloraEntity;
  showFullPageLink?: boolean;
}>();
</script>

<template>
  <EntityDetailShell
    :entity-id="props.flora.id"
    :name="props.flora.name"
    :icon="props.flora.icon"
    :quality="props.flora.quality"
    :version-status="props.flora.versionStatus"
    :description="props.flora.description"
    :tags="props.flora.tags"
    :sources="props.flora.sources"
    :full-page-path="props.showFullPageLink ? `/flora/${props.flora.slug}` : null"
  >
    <template #badges>
      <span class="category-chip">{{ floraSubCategoryLabels[props.flora.subCategory] }}</span>
      <QualityBadge v-if="props.flora.quality" :quality="props.flora.quality" />
    </template>

    <template #facts>
      <div class="fact-item">
        <dt>分类</dt>
        <dd>{{ floraSubCategoryLabels[props.flora.subCategory] }}</dd>
      </div>
      <div v-if="props.flora.acquisition" class="fact-item">
        <dt>获取方式</dt>
        <dd>{{ props.flora.acquisition }}</dd>
      </div>
      <div v-if="props.flora.regionTag" class="fact-item">
        <dt>区域标签</dt>
        <dd>{{ props.flora.regionTag }}</dd>
      </div>
      <div v-if="props.flora.color" class="fact-item">
        <dt>颜色</dt>
        <dd>{{ props.flora.color }}</dd>
      </div>
    </template>

    <section
      v-if="props.flora.variants.length > 0"
      class="detail-section"
      aria-label="作物形态变体"
    >
      <h3 class="section-title">收获形态变体（{{ props.flora.variants.length }} 种）</h3>
      <div class="variant-grid">
        <div v-for="v in props.flora.variants" :key="v.key" class="variant-card">
          <div class="variant-head">
            <strong>{{ v.name }}</strong>
            <QualityBadge :quality="v.quality" />
          </div>
          <p v-if="v.description" class="variant-desc">{{ v.description }}</p>
        </div>
      </div>
    </section>
  </EntityDetailShell>
</template>

<style scoped>
.variant-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 0.65rem;
}
.variant-card {
  padding: 0.75rem 0.9rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.variant-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.4rem;
  font-size: 0.9rem;
}
.variant-desc {
  margin: 0;
  font-size: 0.8rem;
  line-height: 1.5;
  color: var(--petit-color-foreground-muted);
}
</style>
