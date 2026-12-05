<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { ssrFlora } from "~/generated/catalog-flora";
import { entityPinyinMap } from "~/generated/catalog-links";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailDrawer from "~/components/catalog/EntityDetailDrawer.vue";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import { filterFlora, floraSubCategoryLabels } from "#shared/catalog/search";
import type { FloraEntity } from "#shared/catalog/schema";
import { getDomainRoute } from "#shared/routes";

const domainDef = getDomainRoute("flora");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();

const subOptions: Array<FloraEntity["subCategory"] | "all"> = [
  "all",
  "crop",
  "flower",
  "forage",
  "environment",
  "material",
];

const hydrated = ref(false);
const subCategory = ref<FloraEntity["subCategory"] | "all">("all");
const query = ref("");
const onlyUncollected = ref(false);

const activeFlora = ref<FloraEntity | null>(null);
const drawerOpen = ref(false);
const savedListUrl = ref<string | null>(null);

function applyRouteQuery() {
  const q = route.query;
  if (typeof q.sub === "string" && subOptions.includes(q.sub as FloraEntity["subCategory"])) {
    subCategory.value = q.sub as FloraEntity["subCategory"];
  }
  if (typeof q.q === "string") query.value = q.q;
}

watch([subCategory, query], () => {
  if (!hydrated.value || drawerOpen.value) return;
  const next: Record<string, string> = {};
  if (subCategory.value !== "all") next.sub = subCategory.value;
  if (query.value.trim()) next.q = query.value;
  void router.replace({ path: "/flora", query: next });
});

const filtered = computed(() =>
  filterFlora(ssrFlora, {
    subCategory: subCategory.value,
    query: query.value,
    onlyUncollected: onlyUncollected.value,
    collectedIds: checklist.checkedSet.value,
    pinyinMap: entityPinyinMap,
  }),
);

const collectedCount = computed(() => checklist.countIn(ssrFlora.map((f) => f.id)));

function openDrawer(item: FloraEntity, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  event.preventDefault();
  savedListUrl.value = `${window.location.pathname}${window.location.search}`;
  activeFlora.value = item;
  drawerOpen.value = true;
  window.history.pushState({ petitDrawer: item.slug }, "", `/flora/${item.slug}`);
}

function handleDrawerClosed() {
  activeFlora.value = null;
  if (import.meta.client && savedListUrl.value && window.location.pathname !== "/flora") {
    window.history.replaceState(null, "", savedListUrl.value);
  }
  savedListUrl.value = null;
}

function handlePopState() {
  if (drawerOpen.value && window.location.pathname === "/flora") {
    drawerOpen.value = false;
    activeFlora.value = null;
    savedListUrl.value = null;
  }
}

function resetFilters() {
  subCategory.value = "all";
  query.value = "";
  onlyUncollected.value = false;
}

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
      <h1>种植与采集</h1>
      <p class="page-sub">
        共收录 {{ ssrFlora.length }} 项作物（聚合 5 形态变体）、花卉、植物与 DIY 材料 · 已收集
        {{ collectedCount }}/{{ ssrFlora.length }}
      </p>
    </header>

    <section class="controls-panel" aria-label="植采筛选">
      <fieldset class="category-strip" :disabled="!hydrated">
        <legend class="sr-only">植采分类</legend>
        <label
          v-for="opt in subOptions"
          :key="opt"
          class="category-pill"
          :class="{ 'is-selected': subCategory === opt }"
        >
          <input v-model="subCategory" type="radio" name="flora-sub" :value="opt" />
          <span>{{ floraSubCategoryLabels[opt] }}</span>
        </label>
      </fieldset>

      <div class="search-row">
        <div class="search-box">
          <input
            v-model="query"
            type="search"
            class="search-input"
            :disabled="!hydrated"
            placeholder="搜索作物、变体名（如梦幻果王）、花卉或 DIY 材料…"
            aria-label="搜索种植与采集"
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
      <span>显示 {{ filtered.length }} 项条目</span>
      <button
        v-if="subCategory !== 'all' || query || onlyUncollected"
        type="button"
        class="reset-link"
        @click="resetFilters"
      >
        重置筛选
      </button>
    </div>

    <div v-if="filtered.length === 0" class="empty-state">
      <p>没有匹配的植物或材料条目。</p>
      <button type="button" class="primary-button" @click="resetFilters">清除搜索条件</button>
    </div>

    <div v-else class="entity-grid">
      <article v-for="item in filtered" :key="item.id" class="entity-card">
        <a :href="`/flora/${item.slug}`" class="card-link" @click="openDrawer(item, $event)">
          <div class="card-visual">
            <EntityIcon :icon-id="item.icon" :name="item.name" :quality="item.quality" size="md" />
          </div>
          <div class="card-body">
            <h2 class="card-name">{{ item.name }}</h2>
            <div class="card-badges">
              <span class="sub-chip">{{ floraSubCategoryLabels[item.subCategory] }}</span>
              <span v-if="item.variants.length > 0" class="variant-chip">
                {{ item.variants.length }} 形态
              </span>
              <VersionBadge :status="item.versionStatus" />
            </div>
            <p class="card-facts">{{ item.acquisition ?? item.regionTag ?? "采集获取" }}</p>
          </div>
        </a>
        <button
          type="button"
          class="card-check-btn"
          :class="{ 'is-checked': checklist.isChecked(item.id) }"
          :aria-pressed="checklist.isChecked(item.id)"
          :aria-label="
            checklist.isChecked(item.id) ? `取消标记 ${item.name}` : `标记已收集 ${item.name}`
          "
          @click.stop="checklist.toggle(item.id)"
        >
          {{ checklist.isChecked(item.id) ? "✓" : "○" }}
        </button>
      </article>
    </div>

    <EntityDetailDrawer
      v-model:open="drawerOpen"
      :entity="activeFlora"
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
  contain-intrinsic-size: 220px;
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
.sub-chip {
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
.variant-chip {
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
.card-facts {
  margin: 0;
  font-size: 0.78rem;
  color: var(--petit-color-foreground-muted);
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
