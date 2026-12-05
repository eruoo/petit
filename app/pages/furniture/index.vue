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
import { useQueryEntityDrawer } from "~/composables/useQueryEntityDrawer";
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

useHead({
  link: [
    {
      rel: "preload",
      as: "fetch",
      href: catalogShards.furniture,
      crossorigin: "anonymous",
    },
  ],
});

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

const {
  activeEntity: activeItem,
  drawerOpen,
  syncDrawerFromQuery,
  openDrawer,
  handleDrawerClosed,
} = useQueryEntityDrawer<FurnitureEntity>({
  basePath: "/furniture",
  allItems,
  hydrated,
  buildFilterQuery,
});

watch([category, material, color, onlyCraftable, query], () => {
  visibleCount.value = PAGE_SIZE;
  if (!hydrated.value) return;
  const currentItem = typeof route.query.item === "string" ? route.query.item : null;
  void router.replace({ path: "/furniture", query: buildFilterQuery(currentItem) });
});

watch(onlyUncollected, () => {
  visibleCount.value = PAGE_SIZE;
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
.craft-chip {
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
</style>
