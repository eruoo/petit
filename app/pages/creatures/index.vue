<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { ssrCreatures } from "~/generated/catalog-creatures";
import { entityPinyinMap } from "~/generated/catalog-links";
import { useChecklist } from "~/composables/useChecklist";
import { usePathEntityDrawer } from "~/composables/usePathEntityDrawer";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailDrawer from "~/components/catalog/EntityDetailDrawer.vue";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import QualityBadge from "~/components/catalog/QualityBadge.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import { creatureSubCategoryLabels, filterCreatures } from "#shared/catalog/search";
import type { CreatureEntity, EntityQuality } from "#shared/catalog/schema";
import { getDomainRoute } from "#shared/routes";

const domainDef = getDomainRoute("creatures");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();
const {
  activeEntity: activeCreature,
  drawerOpen,
  openDrawer,
  handleDrawerClosed,
} = usePathEntityDrawer<CreatureEntity>("/creatures");

const subOptions: Array<CreatureEntity["subCategory"] | "all"> = [
  "all",
  "aquatic",
  "terrestrial",
  "coastal",
];
const seasonOptions = ["all", "春", "夏", "冬"] as const;
const timeOptions = [
  { value: "all", label: "全部时段" },
  { value: "day", label: "白天" },
  { value: "night", label: "夜晚" },
] as const;
const weatherOptions = [
  { value: "all", label: "全部天气" },
  { value: "any", label: "晴/常规" },
  { value: "rain", label: "雨天" },
  { value: "snow", label: "雪天" },
] as const;
const regionOptions = [
  { value: "all", label: "全部地区" },
  { value: "禾夏", label: "禾夏星系" },
  { value: "塔法", label: "塔法星系" },
  { value: "沐雪", label: "沐雪季星屿" },
  { value: "星屿", label: "所有星屿特产" },
] as const;

const hydrated = ref(false);
const subCategory = ref<CreatureEntity["subCategory"] | "all">("all");
const season = ref<string>("all");
const timeOfDay = ref<"all" | "day" | "night">("all");
const weather = ref<"all" | "any" | "rain" | "snow">("all");
const region = ref<string>("all");
const quality = ref<EntityQuality | "all">("all");
const query = ref("");
const onlyUncollected = ref(false);

function applyRouteQuery() {
  const q = route.query;
  if (typeof q.sub === "string" && subOptions.includes(q.sub as CreatureEntity["subCategory"])) {
    subCategory.value = q.sub as CreatureEntity["subCategory"];
  }
  if (
    typeof q.season === "string" &&
    seasonOptions.includes(q.season as (typeof seasonOptions)[number])
  ) {
    season.value = q.season;
  }
  if (q.time === "day" || q.time === "night") timeOfDay.value = q.time;
  if (q.weather === "any" || q.weather === "rain" || q.weather === "snow")
    weather.value = q.weather;
  if (typeof q.region === "string" && regionOptions.some((r) => r.value === q.region)) {
    region.value = q.region;
  }
  if (typeof q.q === "string") query.value = q.q;
}

watch([subCategory, season, timeOfDay, weather, region, query], () => {
  if (!hydrated.value || drawerOpen.value) return;
  const next: Record<string, string> = {};
  if (subCategory.value !== "all") next.sub = subCategory.value;
  if (season.value !== "all") next.season = season.value;
  if (timeOfDay.value !== "all") next.time = timeOfDay.value;
  if (weather.value !== "all") next.weather = weather.value;
  if (region.value !== "all") next.region = region.value;
  if (query.value.trim()) next.q = query.value;
  void router.replace({ path: "/creatures", query: next });
});

const filtered = computed(() =>
  filterCreatures(ssrCreatures, {
    subCategory: subCategory.value,
    season: season.value,
    timeOfDay: timeOfDay.value,
    weather: weather.value,
    region: region.value,
    quality: quality.value,
    query: query.value,
    onlyUncollected: onlyUncollected.value,
    collectedIds: checklist.checkedSet.value,
    pinyinMap: entityPinyinMap,
  }),
);

const collectedCount = computed(() => checklist.countIn(ssrCreatures.map((c) => c.id)));

function resetFilters() {
  subCategory.value = "all";
  season.value = "all";
  timeOfDay.value = "all";
  weather.value = "all";
  region.value = "all";
  quality.value = "all";
  query.value = "";
  onlyUncollected.value = false;
}

const timeLabels: Record<"all" | "day" | "night", string> = {
  all: "全天",
  day: "白天",
  night: "夜晚",
};

onMounted(() => {
  applyRouteQuery();
  hydrated.value = true;
});
</script>

<template>
  <main id="main-content" class="catalog-main">
    <header class="page-head">
      <div>
        <h1>生物图鉴</h1>
        <p class="page-sub">
          共收录 {{ ssrCreatures.length }} 种水生、陆地与海岸生物 · 已收集 {{ collectedCount }}/{{
            ssrCreatures.length
          }}
        </p>
      </div>
    </header>

    <section class="controls-panel" aria-label="生物筛选与游戏状态快筛">
      <fieldset class="category-strip" :disabled="!hydrated">
        <legend class="sr-only">生物大类</legend>
        <label
          v-for="opt in subOptions"
          :key="opt"
          class="category-pill"
          :class="{ 'is-selected': subCategory === opt }"
        >
          <input v-model="subCategory" type="radio" name="creature-sub" :value="opt" />
          <span>{{ creatureSubCategoryLabels[opt] }}</span>
        </label>
      </fieldset>

      <div class="state-bar">
        <span class="state-label">当前环境快筛：</span>
        <select
          v-model="region"
          class="filter-select"
          aria-label="按地区星系筛选"
          :disabled="!hydrated"
        >
          <option v-for="r in regionOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
        </select>
        <select
          v-model="season"
          class="filter-select"
          aria-label="按季节筛选"
          :disabled="!hydrated"
        >
          <option value="all">全部季节</option>
          <option value="春">春季</option>
          <option value="夏">夏季</option>
          <option value="冬">冬季 / 沐雪季</option>
        </select>
        <select
          v-model="timeOfDay"
          class="filter-select"
          aria-label="按昼夜筛选"
          :disabled="!hydrated"
        >
          <option v-for="t in timeOptions" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
        <select
          v-model="weather"
          class="filter-select"
          aria-label="按天气筛选"
          :disabled="!hydrated"
        >
          <option v-for="w in weatherOptions" :key="w.value" :value="w.value">{{ w.label }}</option>
        </select>
        <select
          v-model="quality"
          class="filter-select"
          aria-label="按稀有度筛选"
          :disabled="!hydrated"
        >
          <option value="all">全部稀有度</option>
          <option value="white">白色</option>
          <option value="purple">紫色</option>
          <option value="gold">金色</option>
        </select>
      </div>

      <div class="search-row">
        <div class="search-box">
          <input
            v-model="query"
            type="search"
            class="search-input"
            :disabled="!hydrated"
            placeholder="搜索生物名、拼音首字母、栖息地、系列或学名…"
            aria-label="搜索生物图鉴"
          />
          <button v-if="query" type="button" class="clear-btn" @click="query = ''">清空</button>
        </div>
        <label class="checkbox-toggle">
          <input v-model="onlyUncollected" type="checkbox" :disabled="!hydrated" />
          <span>仅看未收集</span>
        </label>
      </div>
    </section>

    <div class="result-meta" aria-live="polite">
      <span>显示 {{ filtered.length }} 种生物</span>
      <button
        v-if="
          subCategory !== 'all' ||
          season !== 'all' ||
          timeOfDay !== 'all' ||
          weather !== 'all' ||
          region !== 'all' ||
          quality !== 'all' ||
          query ||
          onlyUncollected
        "
        type="button"
        class="reset-link"
        @click="resetFilters"
      >
        重置筛选
      </button>
    </div>

    <div v-if="filtered.length === 0" class="empty-state">
      <p>当前环境条件下没有匹配的生物，可以放宽季节、昼夜、天气或地区条件。</p>
      <button type="button" class="primary-button" @click="resetFilters">重置所有条件</button>
    </div>

    <div v-else class="entity-grid">
      <article v-for="creature in filtered" :key="creature.id" class="entity-card">
        <a
          :href="`/creatures/${creature.slug}`"
          class="card-link"
          @click="openDrawer(creature, $event)"
        >
          <div class="card-visual">
            <EntityIcon
              :icon-id="creature.icon"
              :name="creature.name"
              :quality="creature.quality"
              size="md"
            />
          </div>
          <div class="card-body">
            <h2 class="card-name">{{ creature.name }}</h2>
            <div class="card-badges">
              <QualityBadge :quality="creature.quality" />
              <VersionBadge :status="creature.versionStatus" />
            </div>
            <div class="card-facts creature-facts">
              <span>{{ creature.spawns[0]?.region ?? "全地区" }}</span>
              <span v-if="creature.spawns[0]?.habitat">· {{ creature.spawns[0].habitat }}</span>
              <span v-if="creature.spawns[0]?.timeOfDay">
                · {{ timeLabels[creature.spawns[0].timeOfDay] }}
              </span>
            </div>
          </div>
        </a>
        <button
          type="button"
          class="card-check-btn"
          :class="{ 'is-checked': checklist.isChecked(creature.id) }"
          :aria-pressed="checklist.isChecked(creature.id)"
          :aria-label="
            checklist.isChecked(creature.id)
              ? `取消标记 ${creature.name}`
              : `标记已收集 ${creature.name}`
          "
          @click.stop="checklist.toggle(creature.id)"
        >
          {{ checklist.isChecked(creature.id) ? "✓" : "○" }}
        </button>
      </article>
    </div>

    <EntityDetailDrawer
      v-model:open="drawerOpen"
      :entity="activeCreature"
      @closed="handleDrawerClosed"
    />
  </main>
</template>

<style scoped>
.state-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--petit-radius-md);
  background: var(--petit-color-surface-band);
}
.state-bar .filter-select {
  min-height: 38px;
  font-size: 0.84rem;
}
.state-label {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
}
.creature-facts {
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}
</style>
