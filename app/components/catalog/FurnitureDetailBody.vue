<script setup lang="ts">
import { computed } from "vue";
import { entityLinkById, entityLinkByName } from "~/generated/catalog-manifest";
import { useChecklist } from "~/composables/useChecklist";
import EntityIcon from "./EntityIcon.vue";
import EntityRelationsSection from "./EntityRelationsSection.vue";
import VersionBadge from "./VersionBadge.vue";
import type { FurnitureEntity } from "#shared/catalog/schema";

const props = defineProps<{
  furniture: FurnitureEntity;
}>();

const checklist = useChecklist();
const collected = computed(() => checklist.isChecked(props.furniture.id));

function resolveMaterialPath(mat: { name: string; ref?: string }): string | null {
  if (mat.ref && entityLinkById[mat.ref]) {
    return entityLinkById[mat.ref]?.path ?? null;
  }
  return entityLinkByName[mat.name]?.path ?? null;
}
</script>

<template>
  <div class="detail-body">
    <div class="detail-hero">
      <EntityIcon
        :icon-id="props.furniture.icon"
        :name="props.furniture.name"
        :quality="props.furniture.quality"
        size="lg"
        eager
      />
      <div class="hero-meta">
        <div class="badge-row">
          <span v-if="props.furniture.furnitureCategory" class="category-chip">
            {{ props.furniture.furnitureCategory }}
          </span>
          <span v-if="props.furniture.setName" class="set-chip">
            {{ props.furniture.setName }}套组
          </span>
          <VersionBadge :status="props.furniture.versionStatus" />
        </div>
        <h2 class="detail-title">{{ props.furniture.name }}</h2>
        <p v-if="props.furniture.description" class="detail-desc">
          {{ props.furniture.description }}
        </p>
        <div class="hero-actions">
          <button
            type="button"
            class="collect-button"
            :class="{ 'is-collected': collected }"
            :aria-pressed="collected"
            @click="checklist.toggle(props.furniture.id)"
          >
            {{ collected ? "已收集" : "标记已收集" }}
          </button>
        </div>
      </div>
    </div>

    <dl class="facts-grid">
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
    </dl>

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

    <section v-if="props.furniture.tags.length > 0" class="detail-section" aria-label="标签">
      <h3 class="section-title">标签</h3>
      <div class="tag-list">
        <span v-for="tag in props.furniture.tags" :key="tag" class="tag-pill">{{ tag }}</span>
      </div>
    </section>

    <EntityRelationsSection :entity-id="props.furniture.id" />

    <section class="detail-section source-section" aria-label="资料来源">
      <h3 class="section-title">数据来源与核验</h3>
      <ul class="source-list">
        <li v-for="(src, idx) in props.furniture.sources" :key="`${src.site}-${src.page}-${idx}`">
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
.set-chip {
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
