<script setup lang="ts">
import { ssrFlora } from "~/generated/catalog-flora";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailPageShell from "~/components/catalog/EntityDetailPageShell.vue";
import FloraDetailBody from "~/components/catalog/FloraDetailBody.vue";
import { floraSubCategoryLabels } from "#shared/catalog/search";

const route = useRoute();
const current = ssrFlora.find((item) => item.slug === String(route.params.slug ?? ""));

if (!current) {
  throw createError({ statusCode: 404, statusMessage: "Flora not found" });
}

const desc = [
  `《星布谷地》${floraSubCategoryLabels[current.subCategory]}「${current.name}」`,
  current.variants.length > 0 ? `含 ${current.variants.length} 种收获形态` : null,
  current.acquisition ? `获取：${current.acquisition}` : null,
]
  .filter(Boolean)
  .join("；");

useSiteSeo({
  title: `${current.name} · 种植与采集 · Petit 星布谷地资料手册`,
  description: desc,
});
</script>

<template>
  <EntityDetailPageShell list-path="/flora" list-label="种植与采集" :entity-name="current.name">
    <FloraDetailBody :flora="current" />
  </EntityDetailPageShell>
</template>
