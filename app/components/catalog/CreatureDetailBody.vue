<script setup lang="ts">
import EntityDetailShell from "./EntityDetailShell.vue";
import QualityBadge from "./QualityBadge.vue";
import { creatureSubCategoryLabels } from "#shared/catalog/search";
import type { CreatureEntity } from "#shared/catalog/schema";

const props = defineProps<{
  creature: CreatureEntity;
  showFullPageLink?: boolean;
}>();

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
  <EntityDetailShell
    :entity-id="props.creature.id"
    :name="props.creature.name"
    :icon="props.creature.icon"
    :quality="props.creature.quality"
    :version-status="props.creature.versionStatus"
    :description="props.creature.description"
    :sources="props.creature.sources"
    :full-page-path="props.showFullPageLink ? `/creatures/${props.creature.slug}` : null"
  >
    <template #badges>
      <span class="category-chip">{{ creatureSubCategoryLabels[props.creature.subCategory] }}</span>
      <QualityBadge :quality="props.creature.quality" />
    </template>

    <template #subtitle>
      <p v-if="props.creature.scientificName" class="sci-name">
        {{ props.creature.scientificName }}
      </p>
    </template>

    <template #facts>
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
    </template>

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
  </EntityDetailShell>
</template>

<style scoped>
.sci-name {
  margin: 0;
  font-size: 0.82rem;
  font-style: italic;
  color: var(--petit-color-foreground-muted);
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
</style>
