<script setup lang="ts">
defineProps<{
  listPath: string;
  listLabel: string;
  entityName: string;
}>();
</script>

<template>
  <main id="main-content" class="detail-page">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <NuxtLink to="/">首页</NuxtLink>
      <span aria-hidden="true">/</span>
      <NuxtLink :to="listPath">{{ listLabel }}</NuxtLink>
      <span aria-hidden="true">/</span>
      <span aria-current="page">{{ entityName }}</span>
    </nav>

    <article class="detail-card">
      <slot />
    </article>

    <div class="detail-footer">
      <NuxtLink :to="listPath" class="back-link">← 返回{{ listLabel }}列表</NuxtLink>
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
