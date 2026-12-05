<script setup lang="ts">
import { computed } from "vue";
import { ssrNeighbors } from "~/generated/catalog-neighbors";
import { useSiteSeo } from "~/composables/useSiteSeo";
import NeighborDetailBody from "~/components/catalog/NeighborDetailBody.vue";

const route = useRoute();
const slug = computed(() => String(route.params.slug ?? ""));
const neighbor = computed(() => ssrNeighbors.find((item) => item.slug === slug.value) ?? null);

if (!neighbor.value) {
  throw createError({ statusCode: 404, statusMessage: "Neighbor not found" });
}

const current = neighbor.value;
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
  <main id="main-content" class="detail-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <NuxtLink to="/">首页</NuxtLink>
      <span aria-hidden="true">/</span>
      <NuxtLink to="/neighbors">友邻居民</NuxtLink>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ current.name }}</span>
    </nav>

    <article class="detail-card">
      <NeighborDetailBody :neighbor="current" />
    </article>

    <div class="detail-footer">
      <NuxtLink to="/neighbors" class="back-link">← 返回友邻居民列表</NuxtLink>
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
