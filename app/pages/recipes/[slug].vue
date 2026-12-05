<script setup lang="ts">
import { ssrRecipes } from "~/generated/catalog-recipes";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailPageShell from "~/components/catalog/EntityDetailPageShell.vue";
import RecipeDetailBody from "~/components/catalog/RecipeDetailBody.vue";

const route = useRoute();
const currentRecipe = ssrRecipes.find((item) => item.slug === String(route.params.slug ?? ""));

if (!currentRecipe) {
  throw createError({
    statusCode: 404,
    statusMessage: "Recipe not found",
  });
}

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
  <EntityDetailPageShell
    list-path="/recipes"
    list-label="料理菜谱"
    :entity-name="currentRecipe.name"
  >
    <RecipeDetailBody :recipe="currentRecipe" />
  </EntityDetailPageShell>
</template>
