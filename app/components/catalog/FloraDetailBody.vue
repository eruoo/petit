<script setup lang="ts">
import { computed } from "vue";
import { useChecklist } from "~/composables/useChecklist";
import EntityIcon from "./EntityIcon.vue";
import EntityRelationsSection from "./EntityRelationsSection.vue";
import QualityBadge from "./QualityBadge.vue";
import VersionBadge from "./VersionBadge.vue";
import { floraSubCategoryLabels } from "#shared/catalog/search";
import type { FloraEntity } from "#shared/catalog/schema";

const props = defineProps<{
  flora: FloraEntity;
  showFullPageLink?: boolean;
}>();

const checklist = useChecklist();
const collected = computed(() => checklist.isChecked(props.flora.id));
</script>

<template>
  <div class="detail-body">
    <div class="detail-hero">
      <EntityIcon
        :icon-id="props.flora.icon"
        :name="props.flora.name"
        :quality="props.flora.quality"
        size="lg"
        eager
      />
      <div class="hero-meta">
        <div class="badge-row">
          <span class="category-chip">{{ floraSubCategoryLabels[props.flora.subCategory] }}</span>
          <QualityBadge v-if="props.flora.quality" :quality="props.flora.quality" />
          <VersionBadge :status="props.flora.versionStatus" />
        </div>
        <h2 class="detail-title">{{ props.flora.name }}</h2>
        <p v-if="props.flora.description" class="detail-desc">{{ props.flora.description }}</p>
        <div class="hero-actions">
          <button
            type="button"
            class="collect-button"
            :class="{ 'is-collected': collected }"
            :aria-pressed="collected"
            @click="checklist.toggle(props.flora.id)"
          >
            {{ collected ? "已收集" : "标记已收集" }}
          </button>
          <NuxtLink
            v-if="props.showFullPageLink"
            :to="`/flora/${props.flora.slug}`"
            class="link-button"
          >
            打开独立页面
          </NuxtLink>
        </div>
      </div>
    </div>

    <dl class="facts-grid">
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
    </dl>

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

    <section v-if="props.flora.tags.length > 0" class="detail-section" aria-label="标签">
      <h3 class="section-title">标签</h3>
      <div class="tag-list">
        <span v-for="tag in props.flora.tags" :key="tag" class="tag-pill">{{ tag }}</span>
      </div>
    </section>

    <EntityRelationsSection :entity-id="props.flora.id" />

    <section class="detail-section source-section" aria-label="资料来源">
      <h3 class="section-title">数据来源与核验</h3>
      <ul class="source-list">
        <li v-for="(src, idx) in props.flora.sources" :key="`${src.site}-${src.page}-${idx}`">
          <a :href="src.url" target="_blank" rel="noopener noreferrer">
            {{ src.site }} · {{ src.page }}
          </a>
          <span v-if="src.updatedAt">（更新：{{ src.updatedAt }}）</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
}
.detail-hero {
  display: flex;
  gap: 1.25rem;
  align-items: flex-start;
}
.hero-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.category-chip {
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
.detail-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
}
.detail-desc {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.6;
  color: var(--petit-color-foreground-muted);
}
.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 0.25rem;
}
.collect-button {
  min-height: 40px;
  padding: 0.45rem 1rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  font-size: 0.875rem;
  font-weight: 600;
}
.collect-button.is-collected {
  background: var(--petit-color-primary);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-on-primary);
}
.link-button {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0.45rem 0.9rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--petit-color-link);
}
.facts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 1rem;
  border-radius: var(--petit-radius-md);
  background: var(--petit-color-surface-band);
}
.fact-item dt {
  font-size: 0.75rem;
  color: var(--petit-color-foreground-muted);
}
.fact-item dd {
  margin: 0.15rem 0 0;
  font-size: 0.92rem;
  font-weight: 600;
}
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.section-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
}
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
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.tag-pill {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.78rem;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
.source-section {
  padding-top: 1rem;
  border-top: 1px solid var(--petit-color-border);
}
.source-list {
  margin: 0;
  padding-left: 1.1rem;
  font-size: 0.82rem;
  color: var(--petit-color-foreground-muted);
}
.source-list a {
  color: var(--petit-color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
}
@media (max-width: 600px) {
  .detail-hero {
    flex-direction: column;
  }
}
</style>
