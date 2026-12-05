<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import {
  catalogCounts,
  catalogIdsByDomain,
  catalogShards,
  outfitFacets,
} from "~/generated/catalog-manifest";
import { ssrOutfitsPreview } from "~/generated/catalog-previews";
import { useCatalogShards } from "~/composables/useCatalogShards";
import { useChecklist } from "~/composables/useChecklist";
import { useQueryEntityDrawer } from "~/composables/useQueryEntityDrawer";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailDrawer from "~/components/catalog/EntityDetailDrawer.vue";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import { filterOutfits } from "#shared/catalog/search";
import type { OutfitEntity } from "#shared/catalog/schema";
import { getDomainRoute } from "#shared/routes";

const PAGE_SIZE = 48;

const domainDef = getDomainRoute("outfits");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

useHead({
  link: [
    {
      rel: "preload",
      as: "fetch",
      href: catalogShards.outfits,
      crossorigin: "anonymous",
    },
  ],
});

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();
const { outfitsItems, fullPinyinMap, loadingOutfits, loadOutfitsShard, loadSearchIndexShard } =
  useCatalogShards();

const allItems = computed<readonly OutfitEntity[]>(() => outfitsItems.value ?? ssrOutfitsPreview);
const totalCount = catalogCounts.outfits ?? ssrOutfitsPreview.length;
const allOutfitIds = catalogIdsByDomain.outfits ?? ssrOutfitsPreview.map((x) => x.id);

const hydrated = ref(false);
const category = ref<string>("all");
const style = ref<string>("all");
const color = ref<string>("all");
const onlyUncollected = ref(false);
const query = ref("");
const visibleCount = ref(PAGE_SIZE);

const categoryOptions = ["all", ...outfitFacets.categories];

function applyRouteQuery() {
  const q = route.query;
  if (typeof q.category === "string" && categoryOptions.includes(q.category)) {
    category.value = q.category;
  }
  if (typeof q.style === "string" && outfitFacets.styles.includes(q.style)) {
    style.value = q.style;
  }
  if (typeof q.color === "string" && outfitFacets.colors.includes(q.color)) {
    color.value = q.color;
  }
  if (typeof q.q === "string") {
    query.value = q.q;
  }
}

function buildFilterQuery(itemSlug?: string | null): Record<string, string> {
  const next: Record<string, string> = {};
  if (category.value !== "all") next.category = category.value;
  if (style.value !== "all") next.style = style.value;
  if (color.value !== "all") next.color = color.value;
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
} = useQueryEntityDrawer<OutfitEntity>({
  basePath: "/outfits",
  allItems,
  hydrated,
  buildFilterQuery,
});

watch([category, style, color, query], () => {
  visibleCount.value = PAGE_SIZE;
  if (!hydrated.value) return;
  const currentItem = typeof route.query.item === "string" ? route.query.item : null;
  void router.replace({ path: "/outfits", query: buildFilterQuery(currentItem) });
});

watch(onlyUncollected, () => {
  visibleCount.value = PAGE_SIZE;
});

const filtered = computed(() =>
  filterOutfits(allItems.value, {
    category: category.value,
    style: style.value,
    color: color.value,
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
const collectedCount = computed(() => checklist.countIn(allOutfitIds));

const hasActiveFilter = computed(
  () =>
    category.value !== "all" ||
    style.value !== "all" ||
    color.value !== "all" ||
    onlyUncollected.value ||
    Boolean(query.value.trim()),
);

function resetFilters() {
  category.value = "all";
  style.value = "all";
  color.value = "all";
  onlyUncollected.value = false;
  query.value = "";
  visibleCount.value = PAGE_SIZE;
}

onMounted(async () => {
  applyRouteQuery();
  hydrated.value = true;
  syncDrawerFromQuery();
  void loadSearchIndexShard();
  await loadOutfitsShard();
  syncDrawerFromQuery();
});
</script>

<template>
  <main id="main-content" class="catalog-main">
    <header class="page-head">
      <h1>服饰装扮</h1>
      <p class="page-sub">
        共收录 {{ totalCount }} 件公测服饰与饰品 · 已收集 {{ collectedCount }}/{{ totalCount }}
      </p>
    </header>

    <section class="controls-panel" aria-label="服饰筛选">
      <fieldset class="category-strip" :disabled="!hydrated">
        <legend class="sr-only">服饰部位</legend>
        <label
          v-for="opt in categoryOptions"
          :key="opt"
          class="category-pill"
          :class="{ 'is-selected': category === opt }"
        >
          <input v-model="category" type="radio" name="outfit-category" :value="opt" />
          <span>{{ opt === "all" ? "全部部位" : opt }}</span>
        </label>
      </fieldset>

      <div class="search-row">
        <div class="search-box">
          <input
            v-model="query"
            type="search"
            class="search-input"
            :disabled="!hydrated"
            placeholder="搜索服饰名、套装（如露草耕种）、风格或拼音…"
            aria-label="搜索服饰装扮"
          />
          <button v-if="query" type="button" class="clear-btn" @click="query = ''">清空</button>
        </div>

        <select v-model="style" class="filter-select" :disabled="!hydrated" aria-label="按风格筛选">
          <option value="all">全部风格</option>
          <option v-for="s in outfitFacets.styles" :key="s" :value="s">{{ s }}</option>
        </select>

        <select v-model="color" class="filter-select" :disabled="!hydrated" aria-label="按颜色筛选">
          <option value="all">全部颜色</option>
          <option v-for="c in outfitFacets.colors" :key="c" :value="c">{{ c }}</option>
        </select>

        <label class="checkbox-toggle">
          <input v-model="onlyUncollected" type="checkbox" :disabled="!hydrated" />
          <span>仅看未收集</span>
        </label>
      </div>
    </section>

    <div class="result-meta" aria-live="polite">
      <span>
        <template v-if="loadingOutfits && !outfitsItems">
          正在载入全量 {{ totalCount }} 件服饰数据（当前先预览 {{ visibleItems.length }} 件）…
        </template>
        <template v-else> 显示 {{ visibleItems.length }} / {{ filtered.length }} 件服饰 </template>
      </span>
      <button v-if="hasActiveFilter" type="button" class="reset-link" @click="resetFilters">
        重置筛选
      </button>
    </div>

    <div v-if="filtered.length === 0" class="empty-state">
      <p>没有匹配的服饰条目，试试放宽部位、风格或颜色筛选条件。</p>
      <button type="button" class="primary-button" @click="resetFilters">清除搜索条件</button>
    </div>

    <template v-else>
      <div class="entity-grid">
        <article v-for="item in visibleItems" :key="item.id" class="entity-card">
          <a
            :href="`/outfits?item=${item.slug}`"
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
                <span v-if="item.outfitCategory" class="sub-chip">{{ item.outfitCategory }}</span>
                <span v-if="item.styles[0]" class="style-chip">{{ item.styles[0] }}</span>
                <VersionBadge :status="item.versionStatus" />
              </div>
              <p class="card-facts">
                <template v-if="item.setName">{{ item.setName }}套装</template>
                <template v-if="item.setName && item.acquisition"> · </template>
                <template v-if="item.acquisition">{{ item.acquisition }}</template>
                <template v-if="!item.setName && !item.acquisition">
                  {{ item.styles.join("、") || "服饰图鉴" }}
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
.style-chip {
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
</style>
