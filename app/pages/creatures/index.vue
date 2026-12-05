<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { ssrCreatures } from "~/generated/catalog-creatures";
import { entityPinyinMap } from "~/generated/catalog-links";
import { useChecklist } from "~/composables/useChecklist";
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

const activeCreature = ref<CreatureEntity | null>(null);
const drawerOpen = ref(false);
const savedListUrl = ref<string | null>(null);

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
  if (typeof q.region === "string") region.value = q.region;
  if (typeof q.q === "string") query.value = q.q;
}

function syncUrlQuery() {
  if (!hydrated.value || drawerOpen.value) return;
  const next: Record<string, string> = {};
  if (subCategory.value !== "all") next.sub = subCategory.value;
  if (season.value !== "all") next.season = season.value;
  if (timeOfDay.value !== "all") next.time = timeOfDay.value;
  if (weather.value !== "all") next.weather = weather.value;
  if (region.value !== "all") next.region = region.value;
  if (query.value.trim()) next.q = query.value;
  void router.replace({ path: "/creatures", query: next });
}

watch([subCategory, season, timeOfDay, weather, region, query], () => syncUrlQuery());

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

function openDrawer(creature: CreatureEntity, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  event.preventDefault();
  savedListUrl.value = `${window.location.pathname}${window.location.search}`;
  activeCreature.value = creature;
  drawerOpen.value = true;
  window.history.pushState({ petitDrawer: creature.slug }, "", `/creatures/${creature.slug}`);
}

function handleDrawerClosed() {
  activeCreature.value = null;
  if (import.meta.client && savedListUrl.value && window.location.pathname !== "/creatures") {
    window.history.replaceState(null, "", savedListUrl.value);
  }
  savedListUrl.value = null;
}

function handlePopState() {
  if (drawerOpen.value && window.location.pathname === "/creatures") {
    drawerOpen.value = false;
    activeCreature.value = null;
    savedListUrl.value = null;
  }
}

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
  window.addEventListener("popstate", handlePopState);
});

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener("popstate", handlePopState);
  }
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
          class="control-select"
          aria-label="按地区星系筛选"
          :disabled="!hydrated"
        >
          <option v-for="r in regionOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
        </select>
        <select
          v-model="season"
          class="control-select"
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
          class="control-select"
          aria-label="按昼夜筛选"
          :disabled="!hydrated"
        >
          <option v-for="t in timeOptions" :key="t.value" :value="t.value">{{ t.label }}</option>
        </select>
        <select
          v-model="weather"
          class="control-select"
          aria-label="按天气筛选"
          :disabled="!hydrated"
        >
          <option v-for="w in weatherOptions" :key="w.value" :value="w.value">{{ w.label }}</option>
        </select>
        <select
          v-model="quality"
          class="control-select"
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
            <div class="card-facts">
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
.catalog-main {
  width: min(1344px, calc(100% - 96px));
  margin: 0 auto;
  padding: 2rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.page-head h1 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
}
.page-sub {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: var(--petit-color-foreground-muted);
}
.controls-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.category-strip {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.category-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-foreground-muted);
  cursor: pointer;
}
.category-pill input {
  position: absolute;
  opacity: 0;
  inset: 0;
  margin: 0;
}
.category-pill.is-selected {
  background: var(--petit-color-surface-accent-soft);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-foreground-heading);
}
.state-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.55rem;
  padding: 0.75rem 0.9rem;
  border-radius: var(--petit-radius-md);
  background: var(--petit-color-surface-band);
}
.state-label {
  font-size: 0.82rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
}
.search-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: center;
}
.search-box {
  flex: 1 1 280px;
  display: flex;
  align-items: center;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  padding-right: 0.4rem;
}
.search-input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  padding: 0 0.85rem;
  border: 0;
  background: transparent;
  font-size: 0.92rem;
  color: var(--petit-color-foreground);
  outline: none;
}
.clear-btn {
  padding: 0.3rem 0.6rem;
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
}
.control-select {
  min-height: 38px;
  padding: 0 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.84rem;
  color: var(--petit-color-foreground);
}
.checkbox-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.85rem;
  font-weight: 500;
  cursor: pointer;
}
.result-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.85rem;
  color: var(--petit-color-foreground-muted);
}
.reset-link {
  color: var(--petit-color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.empty-state {
  padding: 3rem 1.5rem;
  text-align: center;
  border-radius: var(--petit-radius-lg);
  background: var(--petit-color-surface);
  border: 1px dashed var(--petit-color-border-strong);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1rem;
}
.entity-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 1rem;
}
.entity-card {
  position: relative;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  content-visibility: auto;
  contain-intrinsic-size: 230px;
}
.entity-card:hover {
  border-color: var(--petit-color-border-selected);
}
.card-link {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding: 1rem;
  height: 100%;
}
.card-visual {
  display: flex;
  justify-content: center;
}
.card-body {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}
.card-name {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
}
.card-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}
.card-facts {
  font-size: 0.78rem;
  color: var(--petit-color-foreground-muted);
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
}
.card-check-btn {
  position: absolute;
  top: 0.55rem;
  right: 0.55rem;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-background);
  color: var(--petit-color-foreground-muted);
  font-weight: 700;
}
.card-check-btn.is-checked {
  background: var(--petit-color-primary);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-on-primary);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 900px) {
  .catalog-main {
    width: calc(100% - 48px);
  }
}
@media (max-width: 600px) {
  .catalog-main {
    width: calc(100% - 32px);
    padding: 1.25rem 0 3rem;
  }
  .entity-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }
}
</style>
