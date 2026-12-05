<script setup lang="ts">
import { computed } from "vue";
import { useChecklist } from "~/composables/useChecklist";
import EntityIcon from "./EntityIcon.vue";
import EntityRelationsSection from "./EntityRelationsSection.vue";
import VersionBadge from "./VersionBadge.vue";
import type { EntityQuality, SourceRef, VersionStatus } from "#shared/catalog/schema";

const props = withDefaults(
  defineProps<{
    entityId: string;
    name: string;
    icon: string | null;
    quality?: EntityQuality | null;
    versionStatus: VersionStatus;
    description?: string | null;
    tags?: readonly string[];
    sources: readonly SourceRef[];
    fullPagePath?: string | null;
    collectedLabel?: string;
    uncollectedLabel?: string;
  }>(),
  {
    quality: null,
    description: null,
    tags: () => [],
    fullPagePath: null,
    collectedLabel: "已收集",
    uncollectedLabel: "标记已收集",
  },
);

const checklist = useChecklist();
const collected = computed(() => checklist.isChecked(props.entityId));
</script>

<template>
  <div class="detail-body">
    <div class="detail-hero">
      <EntityIcon
        :icon-id="props.icon"
        :name="props.name"
        :quality="props.quality"
        size="lg"
        eager
      />
      <div class="hero-meta">
        <div class="badge-row">
          <slot name="badges" />
          <VersionBadge :status="props.versionStatus" />
        </div>
        <h2 class="detail-title">{{ props.name }}<slot name="title-extra" /></h2>
        <slot name="subtitle" />
        <p v-if="props.description" class="detail-desc">{{ props.description }}</p>
        <div class="hero-actions">
          <button
            type="button"
            class="collect-button"
            :class="{ 'is-collected': collected }"
            :aria-pressed="collected"
            @click="checklist.toggle(props.entityId)"
          >
            {{ collected ? props.collectedLabel : props.uncollectedLabel }}
          </button>
          <NuxtLink v-if="props.fullPagePath" :to="props.fullPagePath" class="link-button">
            打开独立页面
          </NuxtLink>
        </div>
      </div>
    </div>

    <dl v-if="$slots.facts" class="facts-grid">
      <slot name="facts" />
    </dl>

    <slot />

    <section v-if="props.tags.length > 0" class="detail-section" aria-label="标签">
      <h3 class="section-title">标签</h3>
      <div class="tag-list">
        <span v-for="tag in props.tags" :key="tag" class="tag-pill">{{ tag }}</span>
      </div>
    </section>

    <EntityRelationsSection :entity-id="props.entityId" />

    <section class="detail-section source-section" aria-label="资料来源">
      <h3 class="section-title">数据来源与核验</h3>
      <ul class="source-list">
        <li v-for="(src, idx) in props.sources" :key="`${src.site}-${src.page}-${idx}`">
          <a :href="src.url" target="_blank" rel="noopener noreferrer">
            {{ src.site }} · {{ src.page }}
          </a>
          <span v-if="src.updatedAt" class="source-meta">（更新：{{ src.updatedAt }}）</span>
          <span v-if="src.note" class="source-note"> — {{ src.note }}</span>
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
  align-items: center;
  gap: 0.45rem;
}
.badge-row :deep(.category-chip) {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
.badge-row :deep(.set-chip) {
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-heading);
}
.detail-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.25;
  color: var(--petit-color-foreground-heading);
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
  color: var(--petit-color-foreground);
  font-size: 0.875rem;
  font-weight: 600;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}
.collect-button:hover {
  background: var(--petit-color-surface-hover);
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
.link-button:hover {
  background: var(--petit-color-surface-hover);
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
.facts-grid :deep(.fact-item dt) {
  font-size: 0.75rem;
  color: var(--petit-color-foreground-muted);
  margin-bottom: 0.15rem;
}
.facts-grid :deep(.fact-item dd) {
  margin: 0;
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--petit-color-foreground);
}
.detail-body :deep(.detail-section) {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}
.detail-body :deep(.section-title) {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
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
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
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
