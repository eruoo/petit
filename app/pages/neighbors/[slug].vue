<script setup lang="ts">
import { ssrNeighbors } from "~/generated/catalog-neighbors";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailPageShell from "~/components/catalog/EntityDetailPageShell.vue";
import NeighborDetailBody from "~/components/catalog/NeighborDetailBody.vue";

const route = useRoute();
const current = ssrNeighbors.find((item) => item.slug === String(route.params.slug ?? ""));

if (!current) {
  throw createError({ statusCode: 404, statusMessage: "Neighbor not found" });
}

const desc = [
  `《星布谷地》友邻「${current.name}」`,
  current.galaxy ? `星系：${current.galaxy}` : null,
  current.role ? `身份：${current.role}` : null,
  current.favoriteItems.length > 0 ? `偏爱：${current.favoriteItems.join("、")}` : null,
]
  .filter(Boolean)
  .join("；");

useSiteSeo({
  title: `${current.name} · 友邻居民 · Petit 星布谷地资料手册`,
  description: desc,
});
</script>

<template>
  <EntityDetailPageShell list-path="/neighbors" list-label="友邻居民" :entity-name="current.name">
    <NeighborDetailBody :neighbor="current" />
  </EntityDetailPageShell>
</template>
