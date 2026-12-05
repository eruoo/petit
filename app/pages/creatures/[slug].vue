<script setup lang="ts">
import { computed } from "vue";
import { ssrCreatures } from "~/generated/catalog-creatures";
import { useSiteSeo } from "~/composables/useSiteSeo";
import CreatureDetailBody from "~/components/catalog/CreatureDetailBody.vue";
import { creatureSubCategoryLabels } from "#shared/catalog/search";

const route = useRoute();
const slug = computed(() => String(route.params.slug ?? ""));
const creature = computed(() => ssrCreatures.find((item) => item.slug === slug.value) ?? null);

if (!creature.value) {
  throw createError({ statusCode: 404, statusMessage: "Creature not found" });
}

const current = creature.value;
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
  <main id="main-content" class="detail-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <NuxtLink to="/">首页</NuxtLink>
      <span aria-hidden="true">/</span>
      <NuxtLink to="/creatures">生物图鉴</NuxtLink>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ current.name }}</span>
    </nav>

    <article class="detail-card">
      <CreatureDetailBody :creature="current" />
    </article>

    <div class="detail-footer">
      <NuxtLink to="/creatures" class="back-link">← 返回生物图鉴列表</NuxtLink>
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
