<script setup lang="ts">
import { ssrCreatures } from "~/generated/catalog-creatures";
import { useSiteSeo } from "~/composables/useSiteSeo";
import CreatureDetailBody from "~/components/catalog/CreatureDetailBody.vue";
import EntityDetailPageShell from "~/components/catalog/EntityDetailPageShell.vue";
import { creatureSubCategoryLabels } from "#shared/catalog/search";

const route = useRoute();
const current = ssrCreatures.find((item) => item.slug === String(route.params.slug ?? ""));

if (!current) {
  throw createError({ statusCode: 404, statusMessage: "Creature not found" });
}

const spawn = current.spawns[0];
const desc = [
  `《星布谷地》${creatureSubCategoryLabels[current.subCategory]}「${current.name}」`,
  spawn?.region ? `地区：${spawn.region}` : null,
  spawn?.habitat ? `栖息地：${spawn.habitat}` : null,
  spawn?.seasons.length ? `季节：${spawn.seasons.join("/")}` : null,
]
  .filter(Boolean)
  .join("；");

useSiteSeo({
  title: `${current.name} · 生物图鉴 · Petit 星布谷地资料手册`,
  description: desc,
});
</script>

<template>
  <EntityDetailPageShell list-path="/creatures" list-label="生物图鉴" :entity-name="current.name">
    <CreatureDetailBody :creature="current" />
  </EntityDetailPageShell>
</template>
