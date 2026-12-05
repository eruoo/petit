<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import {
  catalogCounts,
  catalogIdsByDomain,
  catalogShards,
  furnitureFacets,
} from "~/generated/catalog-manifest";
import { ssrFurniturePreview } from "~/generated/catalog-previews";
import { useCatalogShards } from "~/composables/useCatalogShards";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailDrawer from "~/components/catalog/EntityDetailDrawer.vue";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import { filterFurniture } from "#shared/catalog/search";
import type { FurnitureEntity } from "#shared/catalog/schema";
import { getDomainRoute } from "#shared/routes";

const PAGE_SIZE = 48;

const domainDef = getDomainRoute("furniture");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

if (catalogShards.domains.furniture) {
  useHead({
    link: [
      {
        rel: "preload",
        as: "fetch",
        href: catalogShards.domains.furniture,
        crossorigin: "anonymous",
      },
    ],
  });
}

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();
const {
  furnitureItems,
  fullPinyinMap,
  loadingFurniture,
  loadFurnitureShard,
  loadSearchIndexShard,
} = useCatalogShards();

const allItems = computed<readonly FurnitureEntity[]>(
  () => furnitureItems.value ?? ssrFurniturePreview,
);
const totalCount = catalogCounts.furniture ?? ssrFurniturePreview.length;
const allFurnitureIds = catalogIdsByDomain.furniture ?? ssrFurniturePreview.map((x) => x.id);

const hydrated = ref(false);
const category = ref<string>("all");
const material = ref<string>("all");
const color = ref<string>("all");
const onlyCraftable = ref(false);
const onlyUncollected = ref(false);
const query = ref("");
const visibleCount = ref(PAGE_SIZE);

const activeItem = ref<FurnitureEntity | null>(null);
const drawerOpen = ref(false);

const categoryOptions = ["all", ...furnitureFacets.categories];

function applyRouteQuery() {
  const q = route.query;
  if (typeof q.category === "string" && categoryOptions.includes(q.category)) {
    category.value = q.category;
  }
  if (typeof q.material === "string" && furnitureFacets.materials.includes(q.material)) {
    material.value = q.material;
  }
  if (typeof q.color === "string" && furnitureFacets.colors.includes(q.color)) {
    color.value = q.color;
  }
  if (q.craftable === "1" || q.craftable === "true") {
    onlyCraftable.value = true;
  }
  if (typeof q.q === "string") {
    query.value = q.q;
  }
}

function buildFilterQuery(itemSlug?: string | null): Record<string, string> {
  const next: Record<string, string> = {};
  if (category.value !== "all") next.category = category.value;
  if (material.value !== "all") next.material = material.value;
  if (color.value !== "all") next.color = color.value;
  if (onlyCraftable.value) next.craftable = "1";
  if (query.value.trim()) next.q = query.value;
  if (itemSlug) next.item = itemSlug;
  return next;
}

watch([category, material, color, onlyCraftable, query], () => {
  visibleCount.value = PAGE_SIZE;
  if (!hydrated.value) return;
  const currentItem = typeof route.query.item === "string" ? route.query.item : null;
  void router.replace({ path: "/furniture", query: buildFilterQuery(currentItem) });
});

watch(onlyUncollected, () => {
  visibleCount.value = PAGE_SIZE;
});

function syncDrawerFromQuery() {
  const slug = typeof route.query.item === "string" ? route.query.item.trim() : "";
  if (!slug) {
    if (drawerOpen.value) {
      drawerOpen.value = false;
      activeItem.value = null;
    }
    return;
  }
  const found = allItems.value.find((item) => item.slug === slug);
  if (found) {
    activeItem.value = found;
    drawerOpen.value = true;
  }
}

watch([() => route.query.item, allItems], () => {
  if (!hydrated.value) return;
  syncDrawerFromQuery();
});

const filtered = computed(() =>
  filterFurniture(allItems.value, {
    category: category.value,
    material: material.value,
    color: color.value,
    onlyCraftable: onlyCraftable.value,
    onlyUncollected: onlyUncollected.value,
    collectedIds: checklist.checkedSet.value,
    query: query.value,
    pinyinMap: fullPinyinMap.value,
  }),
);

const visibleItems = computed(() => filtered.value.slice(0, visibleCount.value));
const remainingCount = computed(() =>
  Math.max(0, filtered.value.length - visibleItems.value.length),
);
const collectedCount = computed(() => checklist.countIn(allFurnitureIds));

const hasActiveFilter = computed(
  () =>
    category.value !== "all" ||
    material.value !== "all" ||
    color.value !== "all" ||
    onlyCraftable.value ||
    onlyUncollected.value ||
    Boolean(query.value.trim()),
);

function openDrawer(item: FurnitureEntity, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  event.preventDefault();
  activeItem.value = item;
  drawerOpen.value = true;
  void router.replace({ path: "/furniture", query: buildFilterQuery(item.slug) });
}

function handleDrawerClosed() {
  activeItem.value = null;
  if (typeof route.query.item === "string") {
    void router.replace({ path: "/furniture", query: buildFilterQuery(null) });
  }
}

function resetFilters() {
  category.value = "all";
  material.value = "all";
  color.value = "all";
  onlyCraftable.value = false;
  onlyUncollected.value = false;
  query.value = "";
  visibleCount.value = PAGE_SIZE;
}

onMounted(async () => {
  applyRouteQuery();
  hydrated.value = true;
  syncDrawerFromQuery();
  void loadSearchIndexShard();
  await loadFurnitureShard();
  syncDrawerFromQuery();
});
</script>

<template>
  <main id="main-content" class="catalog-main">
    <header class="page-head">
      <h1>家具与蓝图</h1>
      <p class="page-sub">
        共收录 {{ totalCount }} 件公测家具（含 {{ furnitureFacets.craftableCount }} 件手工蓝图配方）
        · 已收集 {{ collectedCount }}/{{ totalCount }}
      </p>
    </header>

    <section class="controls-panel" aria-label="家具筛选">
      <fieldset class="category-strip" :disabled="!hydrated">
        <legend class="sr-only">家具分类</legend>
        <label
          v-for="opt in categoryOptions"
          :key="opt"
          class="category-pill"
          :class="{ 'is-selected': category === opt }"
        >
          <input v-model="category" type="radio" name="furniture-category" :value="opt" />
          <span>{{ opt === "all" ? "全部分类" : opt }}</span>
        </label>
      </fieldset>

      <div class="search-row">
        <div class="search-box">
          <input
            v-model="query"
            type="search"
            class="search-input"
            :disabled="!hydrated"
            placeholder="搜索家具名、套组、合成材料（如树胶、雪晶）或拼音…"
            aria-label="搜索家具与蓝图"
          />
          <button v-if="query" type="button" class="clear-btn" @click="query = ''">清空</button>
        </div>

        <select
          v-model="material"
          class="filter-select"
          :disabled="!hydrated"
          aria-label="按材质筛选"
        >
          <option value="all">全部材质</option>
          <option v-for="m in furnitureFacets.materials" :key="m" :value="m">{{ m }}</option>
        </select>

        <select v-model="color" class="filter-select" :disabled="!hydrated" aria-label="按颜色筛选">
          <option value="all">全部颜色</option>
          <option v-for="c in furnitureFacets.colors" :key="c" :value="c">{{ c }}</option>
        </select>

        <label class="checkbox-toggle">
          <input v-model="onlyCraftable" type="checkbox" :disabled="!hydrated" />
          <span>仅看可合成</span>
        </label>

        <label class="checkbox-toggle">
          <input v-model="onlyUncollected" type="checkbox" :disabled="!hydrated" />
          <span>仅看未收集</span>
        </label>
      </div>
    </section>

    <div class="result-meta" aria-live="polite">
      <span>
        <template v-if="loadingFurniture && !furnitureItems">
          正在载入全量 {{ totalCount }} 件家具数据（当前先预览 {{ visibleItems.length }} 件）…
        </template>
        <template v-else> 显示 {{ visibleItems.length }} / {{ filtered.length }} 件家具 </template>
      </span>
      <button v-if="hasActiveFilter" type="button" class="reset-link" @click="resetFilters">
        重置筛选
      </button>
    </div>

    <div v-if="filtered.length === 0" class="empty-state">
      <p>没有匹配的家具条目，试试放宽材质、颜色或蓝图筛选条件。</p>
      <button type="button" class="primary-button" @click="resetFilters">清除搜索条件</button>
    </div>

    <template v-else>
      <div class="entity-grid">
        <article v-for="item in visibleItems" :key="item.id" class="entity-card">
          <a
            :href="`/furniture?item=${item.slug}`"
            class="card-link"
            @click="openDrawer(item, $event)"
          >
            <div class="card-visual">
              <EntityIcon
                :icon-id="item.icon"
                :name="item.name"
                :quality="item.quality"
                size="md"
              />
            </div>
            <div class="card-body">
              <h2 class="card-name">{{ item.name }}</h2>
              <div class="card-badges">
                <span v-if="item.furnitureCategory" class="sub-chip">
                  {{ item.furnitureCategory }}
                </span>
                <span v-if="item.craftMaterials.length > 0" class="craft-chip">可合成</span>
                <VersionBadge :status="item.versionStatus" />
              </div>
              <p class="card-facts">
                <template v-if="item.setName">{{ item.setName }}套组</template>
                <template v-if="item.setName && item.acquisition"> · </template>
                <template v-if="item.acquisition">{{ item.acquisition }}</template>
                <template v-if="!item.setName && !item.acquisition">
                  {{ item.materials.join("、") || "家具图鉴" }}
                </template>
              </p>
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

      <div v-if="remainingCount > 0" class="load-more-wrap">
        <button type="button" class="load-more-btn" @click="visibleCount += PAGE_SIZE">
          加载更多（还有 {{ remainingCount }} 件）
        </button>
      </div>
    </template>

    <EntityDetailDrawer
      v-model:open="drawerOpen"
      :entity="activeItem"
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
  flex: 1 1 260px;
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
.filter-select {
  min-height: 44px;
  padding: 0 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  font-size: 0.86rem;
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
.craft-chip {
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
.load-more-wrap {
  display: flex;
  justify-content: center;
  padding-top: 0.75rem;
}
.load-more-btn {
  min-height: 44px;
  padding: 0 1.6rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--petit-color-foreground-heading);
}
.load-more-btn:hover {
  border-color: var(--petit-color-border-selected);
  background: var(--petit-color-surface-hover);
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
