<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { recipePinyinMap } from "~/generated/catalog-links";
import { ssrRecipes } from "~/generated/catalog-recipes";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailDrawer from "~/components/catalog/EntityDetailDrawer.vue";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import QualityBadge from "~/components/catalog/QualityBadge.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import {
  filterAndSortRecipes,
  recipeCategoryLabels,
  type RecipeSortMode,
} from "#shared/catalog/search";
import type { RecipeCategory, RecipeEntity } from "#shared/catalog/schema";
import { getDomainRoute } from "#shared/routes";

const domainDef = getDomainRoute("recipes");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();

const categoryOptions: Array<RecipeCategory | "all"> = [
  "all",
  "simple",
  "signature",
  "guest",
  "neighbor",
  "miracle",
  "free",
];
const cookwareOptions = ["all", "煮锅", "烤箱", "榨汁机"] as const;

const hydrated = ref(false);
const selectedCategory = ref<RecipeCategory | "all">("all");
const selectedCookware = ref<string>("all");
const query = ref("");
const sort = ref<RecipeSortMode>("default");
const viewMode = ref<"grid" | "list">("grid");
const onlyUncollected = ref(false);

const activeRecipe = ref<RecipeEntity | null>(null);
const drawerOpen = ref(false);
const savedListUrl = ref<string | null>(null);

function parseCategoryParam(value: unknown): RecipeCategory | "all" {
  if (typeof value === "string" && categoryOptions.includes(value as RecipeCategory | "all")) {
    return value as RecipeCategory | "all";
  }
  return "all";
}

function parseSortParam(value: unknown): RecipeSortMode {
  if (value === "energy-desc" || value === "energy-asc") return value;
  return "default";
}

function parseCookwareParam(value: unknown): string {
  if (
    typeof value === "string" &&
    cookwareOptions.includes(value as (typeof cookwareOptions)[number])
  ) {
    return value;
  }
  return "all";
}

function applyRouteQuery() {
  selectedCategory.value = parseCategoryParam(route.query.category);
  selectedCookware.value = parseCookwareParam(route.query.cookware);
  sort.value = parseSortParam(route.query.sort);
  query.value = typeof route.query.q === "string" ? route.query.q : "";
}

function syncUrlQuery() {
  if (!hydrated.value || drawerOpen.value) return;
  const nextQuery: Record<string, string> = {};
  if (selectedCategory.value !== "all") nextQuery.category = selectedCategory.value;
  if (selectedCookware.value !== "all") nextQuery.cookware = selectedCookware.value;
  if (query.value.trim()) nextQuery.q = query.value;
  if (sort.value !== "default") nextQuery.sort = sort.value;
  void router.replace({ path: "/recipes", query: nextQuery });
}

watch([selectedCategory, selectedCookware, sort, query], () => {
  syncUrlQuery();
});

const filteredRecipes = computed(() =>
  filterAndSortRecipes(ssrRecipes, {
    category: selectedCategory.value,
    cookware: selectedCookware.value,
    query: query.value,
    sort: sort.value,
    onlyUncollected: onlyUncollected.value,
    collectedIds: checklist.checkedSet.value,
    pinyinMap: recipePinyinMap,
  }),
);

const collectedCount = computed(() => checklist.countIn(ssrRecipes.map((r) => r.id)));

function openRecipeDrawer(recipe: RecipeEntity, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  event.preventDefault();
  savedListUrl.value = `${window.location.pathname}${window.location.search}`;
  activeRecipe.value = recipe;
  drawerOpen.value = true;
  window.history.pushState({ petitDrawer: recipe.slug }, "", `/recipes/${recipe.slug}`);
}

function handleDrawerClosed() {
  activeRecipe.value = null;
  if (import.meta.client && savedListUrl.value && window.location.pathname !== "/recipes") {
    window.history.replaceState(null, "", savedListUrl.value);
  }
  savedListUrl.value = null;
}

function handlePopState() {
  if (drawerOpen.value && window.location.pathname === "/recipes") {
    drawerOpen.value = false;
    activeRecipe.value = null;
    savedListUrl.value = null;
  }
}

function resetFilters() {
  selectedCategory.value = "all";
  selectedCookware.value = "all";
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
      <div>
        <h1>料理菜谱</h1>
        <p class="page-sub">
          共收录 {{ ssrRecipes.length }} 道料理 · 已收集 {{ collectedCount }}/{{
            ssrRecipes.length
          }}
        </p>
      </div>
      <div class="view-toggle" role="group" aria-label="视图切换">
        <button
          type="button"
          :class="{ 'is-active': viewMode === 'grid' }"
          :aria-pressed="viewMode === 'grid'"
          :disabled="!hydrated"
          @click="viewMode = 'grid'"
        >
          图标视图
        </button>
        <button
          type="button"
          :class="{ 'is-active': viewMode === 'list' }"
          :aria-pressed="viewMode === 'list'"
          :disabled="!hydrated"
          @click="viewMode = 'list'"
        >
          列表视图
        </button>
      </div>
    </header>

    <section class="controls-panel" aria-label="筛选与搜索">
      <fieldset class="category-strip" :disabled="!hydrated">
        <legend class="sr-only">菜谱分类</legend>
        <label
          v-for="cat in categoryOptions"
          :key="cat"
          class="category-pill"
          :class="{ 'is-selected': selectedCategory === cat }"
        >
          <input v-model="selectedCategory" type="radio" name="recipe-category" :value="cat" />
          <span>{{ recipeCategoryLabels[cat] }}</span>
        </label>
      </fieldset>

      <div class="search-row">
        <div class="search-box">
          <input
            v-model="query"
            type="search"
            class="search-input"
            :disabled="!hydrated"
            placeholder="搜索菜名、拼音首字母、食材、厨具、增益或友邻（空格分隔多词）…"
            aria-label="搜索料理菜谱"
          />
          <button
            v-if="query"
            type="button"
            class="clear-btn"
            aria-label="清空搜索关键词"
            @click="query = ''"
          >
            清空
          </button>
        </div>

        <select
          v-model="selectedCookware"
          class="control-select"
          aria-label="按厨具筛选"
          :disabled="!hydrated"
        >
          <option v-for="cw in cookwareOptions" :key="cw" :value="cw">
            {{ cw === "all" ? "全部厨具" : cw }}
          </option>
        </select>

        <select v-model="sort" class="control-select" aria-label="排序方式" :disabled="!hydrated">
          <option value="default">默认顺序</option>
          <option value="energy-desc">力气从高到低</option>
          <option value="energy-asc">力气从低到高</option>
        </select>

        <label class="checkbox-toggle">
          <input v-model="onlyUncollected" type="checkbox" :disabled="!hydrated" />
          <span>仅看未收集</span>
        </label>
      </div>
    </section>

    <div class="result-meta" aria-live="polite">
      <span>显示 {{ filteredRecipes.length }} 道料理</span>
      <button
        v-if="selectedCategory !== 'all' || selectedCookware !== 'all' || query || onlyUncollected"
        type="button"
        class="reset-link"
        @click="resetFilters"
      >
        重置筛选
      </button>
    </div>

    <div v-if="filteredRecipes.length === 0" class="empty-state">
      <p>没有匹配的料理。可以尝试切换分类、厨具或更换关键词。</p>
      <button type="button" class="primary-button" @click="resetFilters">清除搜索条件</button>
    </div>

    <div v-else-if="viewMode === 'grid'" class="recipe-grid">
      <article v-for="recipe in filteredRecipes" :key="recipe.id" class="recipe-card">
        <a
          :href="`/recipes/${recipe.slug}`"
          class="card-link"
          @click="openRecipeDrawer(recipe, $event)"
        >
          <div class="card-visual">
            <EntityIcon
              :icon-id="recipe.icon"
              :name="recipe.name"
              :quality="recipe.quality"
              size="md"
            />
          </div>
          <div class="card-body">
            <h2 class="card-name">{{ recipe.name }}</h2>
            <div class="card-badges">
              <QualityBadge :quality="recipe.quality" />
              <VersionBadge :status="recipe.versionStatus" />
            </div>
            <div class="card-facts">
              <span>{{ recipeCategoryLabels[recipe.category] }}</span>
              <span v-if="recipe.cookware">· {{ recipe.cookware }}</span>
              <span v-if="recipe.energy !== null">· {{ recipe.energy }} 力气</span>
            </div>
          </div>
        </a>
        <button
          type="button"
          class="card-check-btn"
          :class="{ 'is-checked': checklist.isChecked(recipe.id) }"
          :aria-pressed="checklist.isChecked(recipe.id)"
          :aria-label="
            checklist.isChecked(recipe.id) ? `取消标记 ${recipe.name}` : `标记已收集 ${recipe.name}`
          "
          @click.stop="checklist.toggle(recipe.id)"
        >
          {{ checklist.isChecked(recipe.id) ? "✓" : "○" }}
        </button>
      </article>
    </div>

    <div v-else class="recipe-list">
      <article v-for="recipe in filteredRecipes" :key="recipe.id" class="list-row">
        <button
          type="button"
          class="row-check-btn"
          :class="{ 'is-checked': checklist.isChecked(recipe.id) }"
          :aria-pressed="checklist.isChecked(recipe.id)"
          :aria-label="
            checklist.isChecked(recipe.id) ? `取消标记 ${recipe.name}` : `标记已收集 ${recipe.name}`
          "
          @click="checklist.toggle(recipe.id)"
        >
          {{ checklist.isChecked(recipe.id) ? "✓" : "○" }}
        </button>
        <a
          :href="`/recipes/${recipe.slug}`"
          class="row-link"
          @click="openRecipeDrawer(recipe, $event)"
        >
          <EntityIcon
            :icon-id="recipe.icon"
            :name="recipe.name"
            :quality="recipe.quality"
            size="sm"
          />
          <div class="row-main">
            <div class="row-title">
              <strong>{{ recipe.name }}</strong>
              <QualityBadge :quality="recipe.quality" />
              <VersionBadge :status="recipe.versionStatus" />
            </div>
            <p class="row-ingredients">
              <template v-if="recipe.ingredients.length > 0">
                {{ recipe.ingredients.map((s) => s.label).join(" + ") }}
              </template>
              <template v-else-if="recipe.category === 'miracle'">
                概率产出（{{ recipe.dishTypes.join(" / ") || "奇迹盛宴" }}）
              </template>
              <template v-else>食材待补充</template>
            </p>
          </div>
          <div class="row-meta">
            <span>{{ recipe.cookware ?? "—" }}</span>
            <strong>{{ recipe.energy !== null ? `${recipe.energy} 力气` : "力气待确认" }}</strong>
            <span class="row-buff">{{ recipe.buff?.raw ?? "无特殊效果" }}</span>
          </div>
        </a>
      </article>
    </div>

    <EntityDetailDrawer
      v-model:open="drawerOpen"
      :entity="activeRecipe"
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
.page-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 1rem;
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
.view-toggle {
  display: inline-flex;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  overflow: hidden;
}
.view-toggle button {
  min-height: 40px;
  padding: 0 0.85rem;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-foreground-muted);
}
.view-toggle button.is-active {
  background: var(--petit-color-primary);
  color: var(--petit-color-on-primary);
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
  justify-content: center;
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
  cursor: pointer;
}
.category-pill.is-selected {
  background: var(--petit-color-surface-accent-soft);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-foreground-heading);
}
.category-pill:has(input:focus-visible) {
  outline: 2px solid var(--petit-color-focus);
  outline-offset: 2px;
}
.search-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: center;
}
.search-box {
  flex: 1 1 300px;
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
  min-height: 44px;
  padding: 0 0.85rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.875rem;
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
  font-size: 0.85rem;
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
.recipe-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
  gap: 1rem;
}
.recipe-card {
  position: relative;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  transition:
    border-color 0.15s ease,
    transform 0.15s ease;
}
.recipe-card:hover {
  border-color: var(--petit-color-border-selected);
  transform: translateY(-1px);
}
.card-link {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1rem;
  height: 100%;
}
.card-visual {
  display: flex;
  justify-content: center;
  padding-top: 0.25rem;
}
.card-body {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.card-name {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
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
  font-size: 0.85rem;
}
.card-check-btn.is-checked {
  background: var(--petit-color-primary);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-on-primary);
}
.recipe-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.list-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.7rem 0.9rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
}
.list-row:hover {
  border-color: var(--petit-color-border-selected);
}
.row-check-btn {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-background);
  color: var(--petit-color-foreground-muted);
  font-weight: 700;
}
.row-check-btn.is-checked {
  background: var(--petit-color-primary);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-on-primary);
}
.row-link {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 0.85rem;
}
.row-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.row-title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
}
.row-ingredients {
  margin: 0;
  font-size: 0.82rem;
  color: var(--petit-color-foreground-muted);
}
.row-meta {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 0.15rem;
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
  flex-shrink: 0;
}
.row-meta strong {
  color: var(--petit-color-foreground);
}
.row-buff {
  max-width: 180px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  .recipe-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
  }
  .row-link {
    flex-wrap: wrap;
  }
  .row-meta {
    width: 100%;
    flex-direction: row;
    flex-wrap: wrap;
    justify-content: flex-start;
    gap: 0.6rem;
  }
}
</style>
