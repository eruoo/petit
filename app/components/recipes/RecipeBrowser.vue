<script setup lang="ts">
import { computed, nextTick, shallowRef } from "vue";
import type { Recipe } from "../../../shared/recipes/schema";
import { useRecipeBrowser } from "../../composables/useRecipeBrowser";
import type { RecipeCategory, RecipeSort, RecipeView } from "../../utils/recipes";
import RecipeCategoryFilter from "./RecipeCategoryFilter.vue";
import RecipeSearch from "./RecipeSearch.vue";
import RecipeList from "./RecipeList.vue";
import RecipeDetails from "./RecipeDetails.vue";
import RecipeViewToggle from "./RecipeViewToggle.vue";

const { ready, search, recipes, hasSearchQuery, updateSearch, resetSearch } = useRecipeBrowser();
const category = computed({
  get: () => search.value.category,
  set: (category: RecipeCategory) => {
    void updateSearch({ category });
  },
});
const searchQuery = computed({
  get: () => search.value.query,
  set: (query: string) => {
    void updateSearch({ query });
  },
});
const selectedRecipe = shallowRef<Recipe | null>(null);
const detailsOpen = shallowRef(false);
const view = shallowRef<RecipeView>("grid");
const detailTrigger = shallowRef<HTMLButtonElement | null>(null);
function openRecipe(recipe: Recipe, trigger: HTMLButtonElement) {
  detailTrigger.value = trigger;
  selectedRecipe.value = recipe;
  detailsOpen.value = true;
}
async function restoreFocus() {
  await nextTick();
  if (detailTrigger.value?.isConnected) detailTrigger.value.focus({ preventScroll: true });
}
</script>

<template>
  <div class="recipe-app">
    <main id="main-content" class="app-main" tabindex="-1">
      <div class="page-heading">
        <h1>菜谱速查</h1>
      </div>
      <div class="browser-layout">
        <div class="search-controls">
          <RecipeCategoryFilter v-model="category" :disabled="!ready" />
          <RecipeSearch v-model="searchQuery" :disabled="!ready" />
        </div>
        <section
          id="recipe-results"
          class="results"
          :aria-busy="!ready"
          aria-labelledby="results-heading"
          tabindex="-1"
        >
          <div class="results-toolbar">
            <h2 id="results-heading">
              <strong>{{ recipes.length }}</strong> 道菜谱<span
                v-if="hasSearchQuery"
                class="search-label"
              >
                搜索结果</span
              >
            </h2>
            <div class="results-actions">
              <RecipeViewToggle v-model="view" :disabled="!ready" />
              <label class="sort-label"
                ><span>排序</span
                ><select
                  aria-label="菜谱排序"
                  :disabled="!ready"
                  :value="search.sort"
                  @change="
                    updateSearch({
                      sort: ($event.target as HTMLSelectElement).value as RecipeSort,
                    })
                  "
                >
                  <option value="source">原图顺序</option>
                  <option value="energy-desc">力气由高到低</option>
                  <option value="energy-asc">力气由低到高</option>
                </select></label
              >
            </div>
          </div>
          <p class="sr-only" role="status" aria-live="polite">共找到 {{ recipes.length }} 道菜谱</p>
          <RecipeList
            :recipes="recipes"
            :view="view"
            :disabled="!ready"
            @select="openRecipe"
            @reset="resetSearch"
          />
          <footer v-if="recipes.length" class="results-footer">
            <span>已显示全部 {{ recipes.length }} 道菜谱</span
            ><a href="#recipe-search">回到搜索 ↑</a>
          </footer>
        </section>
      </div>
    </main>
    <RecipeDetails
      v-model:open="detailsOpen"
      :recipe="selectedRecipe"
      @restore-focus="restoreFocus"
    />
  </div>
</template>

<style scoped>
.app-main {
  max-width: 1440px;
  margin: 0 auto;
  padding: 3rem 48px;
}
.page-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 2.5rem;
}
.page-heading h1 {
  font-size: clamp(1.75rem, 3vw, 2.25rem);
  font-weight: 700;
  letter-spacing: -0.04em;
  color: var(--petit-color-foreground);
  line-height: 1.3;
}
.browser-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  align-items: start;
}
.results {
  min-width: 0;
  scroll-margin-top: 1.5rem;
}
.search-controls {
  display: grid;
  gap: 0.75rem;
}
.results-toolbar {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 1rem;
  margin: 0 0 1rem;
}
.results-actions {
  display: flex;
  align-items: center;
  gap: 1rem;
}
.results-toolbar h2 {
  font-size: 1.125rem;
  font-weight: 600;
  color: var(--petit-color-foreground);
}
.results-toolbar h2 strong {
  font-weight: 700;
  margin-right: 0.25rem;
  font-variant-numeric: tabular-nums;
}
.search-label {
  margin-left: 0.75rem;
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--petit-color-foreground-muted);
}
.sort-label {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  color: var(--petit-color-foreground-muted);
}
.sort-label select {
  min-height: 40px;
  padding: 0.5rem 0.25rem;
  background: transparent;
  color: var(--petit-color-foreground);
  cursor: pointer;
  font-size: 0.875rem;
}
.results-footer {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
  padding-top: 2rem;
  color: var(--petit-color-foreground-muted);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
}
.results-footer a {
  color: var(--petit-color-link);
  text-decoration: underline;
  text-underline-offset: 4px;
}
@media (max-width: 900px) {
  .app-main {
    padding: 2rem 24px 2.5rem;
  }
  .page-heading {
    margin-bottom: 2rem;
  }
}
@media (max-width: 600px) {
  .app-main {
    padding-top: 2rem;
  }
  .page-heading {
    margin-bottom: 1.5rem;
  }
  .results-toolbar {
    gap: 0.75rem;
  }
  .results-actions {
    width: 100%;
    justify-content: space-between;
    gap: 0.5rem;
  }
  .sort-label > span {
    display: none;
  }
  .search-label {
    display: none;
  }
}
</style>
