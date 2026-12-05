<script setup lang="ts">
import { computed } from "vue";
import { ssrRecipes } from "~/generated/catalog-manifest";
import { useSiteSeo } from "~/composables/useSiteSeo";
import RecipeDetailBody from "~/components/catalog/RecipeDetailBody.vue";

const route = useRoute();
const slug = computed(() => String(route.params.slug ?? ""));
const recipe = computed(() => ssrRecipes.find((item) => item.slug === slug.value) ?? null);

if (!recipe.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Recipe not found",
  });
}

const currentRecipe = recipe.value;

const ingredientSummary =
  currentRecipe.ingredients.length > 0
    ? currentRecipe.ingredients.map((s) => s.label).join(" + ")
    : "无固定食材槽位";

const descriptionParts = [
  `《星布谷地》料理「${currentRecipe.name}」`,
  currentRecipe.cookware ? `厨具：${currentRecipe.cookware}` : null,
  currentRecipe.energy !== null ? `力气：${currentRecipe.energy}` : null,
  `食材：${ingredientSummary}`,
  currentRecipe.buff ? `效果：${currentRecipe.buff.raw}` : null,
].filter(Boolean);

useSiteSeo({
  title: `${currentRecipe.name} · 料理菜谱 · Petit 星布谷地资料手册`,
  description: descriptionParts.join("；"),
});
</script>

<template>
  <main id="main-content" class="detail-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <NuxtLink to="/">首页</NuxtLink>
      <span aria-hidden="true">/</span>
      <NuxtLink to="/recipes">料理菜谱</NuxtLink>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ currentRecipe.name }}</span>
    </nav>

    <article class="detail-card">
      <RecipeDetailBody :recipe="currentRecipe" />
    </article>

    <div class="detail-footer">
      <NuxtLink to="/recipes" class="back-link">← 返回料理菜谱列表</NuxtLink>
    </div>
  </main>
</template>

<style scoped>
.detail-page {
  width: min(820px, calc(100% - 48px));
  margin: 0 auto;
  padding: 2rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.breadcrumb {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.45rem;
  font-size: 0.85rem;
  color: var(--petit-color-foreground-muted);
}
.breadcrumb a {
  color: var(--petit-color-link);
}
.detail-card {
  padding: 1.75rem;
  border-radius: var(--petit-radius-lg);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
}
.detail-footer {
  display: flex;
}
.back-link {
  color: var(--petit-color-link);
  font-size: 0.9rem;
  font-weight: 600;
}
@media (max-width: 600px) {
  .detail-page {
    width: calc(100% - 32px);
    padding: 1.25rem 0 3rem;
  }
  .detail-card {
    padding: 1.25rem;
  }
}
</style>
