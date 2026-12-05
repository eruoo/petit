<script setup lang="ts">
import { computed } from "vue";
import { useChecklist } from "~/composables/useChecklist";
import EntityIcon from "./EntityIcon.vue";
import EntityRelationsSection from "./EntityRelationsSection.vue";
import QualityBadge from "./QualityBadge.vue";
import VersionBadge from "./VersionBadge.vue";
import { creatureSubCategoryLabels } from "#shared/catalog/search";
import type { CreatureEntity } from "#shared/catalog/schema";

const props = defineProps<{
  creature: CreatureEntity;
  showFullPageLink?: boolean;
}>();

const checklist = useChecklist();
const collected = computed(() => checklist.isChecked(props.creature.id));

const timeLabels: Record<"all" | "day" | "night", string> = {
  all: "全天",
  day: "白天",
  night: "夜晚",
};

const weatherLabels: Record<"any" | "rain" | "snow", string> = {
  any: "任意天气",
  rain: "雨天",
  snow: "雪天",
};
</script>

<template>
  <div class="detail-body">
    <div class="detail-hero">
      <EntityIcon
        :icon-id="props.creature.icon"
        :name="props.creature.name"
        :quality="props.creature.quality"
        size="lg"
        eager
      />
      <div class="hero-meta">
        <div class="badge-row">
          <span class="category-chip">{{
            creatureSubCategoryLabels[props.creature.subCategory]
          }}</span>
          <QualityBadge :quality="props.creature.quality" />
          <VersionBadge :status="props.creature.versionStatus" />
        </div>
        <h2 class="detail-title">{{ props.creature.name }}</h2>
        <p v-if="props.creature.scientificName" class="sci-name">
          {{ props.creature.scientificName }}
        </p>
        <p v-if="props.creature.description" class="detail-desc">
          {{ props.creature.description }}
        </p>
        <div class="hero-actions">
          <button
            type="button"
            class="collect-button"
            :class="{ 'is-collected': collected }"
            :aria-pressed="collected"
            @click="checklist.toggle(props.creature.id)"
          >
            {{ collected ? "已收集" : "标记已收集" }}
          </button>
          <NuxtLink
            v-if="props.showFullPageLink"
            :to="`/creatures/${props.creature.slug}`"
            class="link-button"
          >
            打开独立页面
          </NuxtLink>
        </div>
      </div>
    </div>

    <dl class="facts-grid">
      <div v-if="props.creature.catalogNumber" class="fact-item">
        <dt>图鉴编号</dt>
        <dd>#{{ props.creature.catalogNumber }}</dd>
      </div>
      <div v-if="props.creature.speciesType" class="fact-item">
        <dt>生物类别</dt>
        <dd>{{ props.creature.speciesType }}</dd>
      </div>
      <div v-if="props.creature.series" class="fact-item">
        <dt>图鉴系列</dt>
        <dd>{{ props.creature.series }}</dd>
      </div>
      <div
        v-if="props.creature.sizeMin !== null || props.creature.sizeMax !== null"
        class="fact-item"
      >
        <dt>尺寸范围</dt>
        <dd>{{ props.creature.sizeMin ?? "?" }} – {{ props.creature.sizeMax ?? "?" }}</dd>
      </div>
      <div v-if="props.creature.acquisition" class="fact-item">
        <dt>捕获方式</dt>
        <dd>{{ props.creature.acquisition }}</dd>
      </div>
    </dl>

    <section class="detail-section" aria-label="出没条件">
      <h3 class="section-title">出没条件</h3>
      <div v-for="(spawn, idx) in props.creature.spawns" :key="idx" class="spawn-card">
        <div>
          <span>地区</span><strong>{{ spawn.region ?? "待确认" }}</strong>
        </div>
        <div>
          <span>栖息地</span><strong>{{ spawn.habitat ?? "待确认" }}</strong>
        </div>
        <div>
          <span>活跃季节</span><strong>{{ spawn.seasons.join(" / ") || "待确认" }}</strong>
        </div>
        <div>
          <span>出没时段</span>
          <strong>{{ spawn.timeOfDay ? timeLabels[spawn.timeOfDay] : "待确认" }}</strong>
        </div>
        <div>
          <span>活跃天气</span>
          <strong>{{ spawn.weather ? weatherLabels[spawn.weather] : "待确认" }}</strong>
        </div>
      </div>
      <p v-if="props.creature.habit" class="habit-note">习性提示：{{ props.creature.habit }}</p>
    </section>

    <EntityRelationsSection :entity-id="props.creature.id" />

    <section class="detail-section source-section" aria-label="资料来源">
      <h3 class="section-title">数据来源与核验</h3>
      <ul class="source-list">
        <li v-for="(src, idx) in props.creature.sources" :key="`${src.site}-${src.page}-${idx}`">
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
.sci-name {
  margin: 0;
  font-size: 0.82rem;
  font-style: italic;
  color: var(--petit-color-foreground-muted);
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
.spawn-card {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 0.75rem;
  padding: 0.95rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
}
.spawn-card > div {
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.spawn-card span {
  font-size: 0.75rem;
  color: var(--petit-color-foreground-muted);
}
.spawn-card strong {
  font-size: 0.9rem;
}
.habit-note {
  margin: 0;
  font-size: 0.85rem;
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
