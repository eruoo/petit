<script setup lang="ts">
import { computed } from "vue";
import { ssrFlora } from "~/generated/catalog-manifest";
import { useSiteSeo } from "~/composables/useSiteSeo";
import FloraDetailBody from "~/components/catalog/FloraDetailBody.vue";
import { floraSubCategoryLabels } from "#shared/catalog/search";

const route = useRoute();
const slug = computed(() => String(route.params.slug ?? ""));
const flora = computed(() => ssrFlora.find((item) => item.slug === slug.value) ?? null);

if (!flora.value) {
  throw createError({ statusCode: 404, statusMessage: "Flora not found" });
}

const current = flora.value;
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
  <main id="main-content" class="detail-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <NuxtLink to="/">首页</NuxtLink>
      <span aria-hidden="true">/</span>
      <NuxtLink to="/flora">种植与采集</NuxtLink>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ current.name }}</span>
    </nav>

    <article class="detail-card">
      <FloraDetailBody :flora="current" />
    </article>

    <div class="detail-footer">
      <NuxtLink to="/flora" class="back-link">← 返回种植与采集列表</NuxtLink>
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
