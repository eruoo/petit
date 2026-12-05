<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import {
  catalogCounts,
  catalogIdsByDomain,
  ssrCreatures,
  ssrExplore,
  ssrFlora,
  ssrNeighbors,
  ssrRecipes,
} from "~/generated/catalog-manifest";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";
import GlobalSearchDialog from "~/components/site/GlobalSearchDialog.vue";
import { catalogDomains } from "#shared/routes";
import { siteMetadata } from "#shared/site";

useSiteSeo(siteMetadata);

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();
const searchOpen = ref(false);

const collectibleIds = computed(() => [
  ...ssrRecipes.map((r) => r.id),
  ...ssrCreatures.map((c) => c.id),
  ...ssrFlora.map((f) => f.id),
  ...ssrNeighbors.map((n) => n.id),
  ...ssrExplore.filter((e) => e.exploreCategory === "luca-fruit").map((e) => e.id),
  ...(catalogIdsByDomain.furniture ?? []),
  ...(catalogIdsByDomain.outfits ?? []),
]);
const collectedTotal = computed(() => checklist.countIn(collectibleIds.value));

// 兼容旧版首页菜谱链接（如 /?q=苹果&category=simple&ingredient=小麦）
onMounted(() => {
  const q = route.query;
  const legacyKeys = ["q", "category", "sort", "ingredient"];
  const hasLegacyRecipeQuery = legacyKeys.some((key) => key in q);
  if (hasLegacyRecipeQuery) {
    const nextQuery: Record<string, string> = {};
    const terms: string[] = [];
    if (typeof q.q === "string" && q.q.trim()) terms.push(q.q.trim());
    if (typeof q.ingredient === "string" && q.ingredient.trim()) {
      terms.push(q.ingredient.trim());
    } else if (Array.isArray(q.ingredient)) {
      for (const item of q.ingredient) {
        if (typeof item === "string" && item.trim()) terms.push(item.trim());
      }
    }
    if (terms.length > 0) nextQuery.q = [...new Set(terms)].join(" ");
    if (typeof q.category === "string" && q.category.trim()) nextQuery.category = q.category.trim();
    if (typeof q.sort === "string" && q.sort.trim()) nextQuery.sort = q.sort.trim();
    void router.replace({ path: "/recipes", query: nextQuery });
  }
});
</script>

<template>
  <main id="main-content" class="home-main">
    <section class="hero-band">
      <div class="hero-copy">
        <p class="hero-kicker">星布谷地 · 2026 公测版资料手册</p>
        <h1 class="hero-title">快速查阅全岛图鉴、配方与收集进度</h1>
        <p class="hero-desc">
          面向公测版本重建的纯静态资料站。支持中文与拼音首字母检索、食材类别反查与本地浏览器收集追踪。
        </p>
        <div class="hero-controls">
          <button type="button" class="hero-search-btn" @click="searchOpen = true">
            <span>搜索料理、生物、作物、家具、服饰或拼音…</span>
            <kbd>⌘K</kbd>
          </button>
          <NuxtLink to="/recipes" class="primary-button">浏览料理菜谱</NuxtLink>
        </div>
      </div>

      <aside class="progress-card" aria-label="本地收集进度">
        <div class="progress-head">
          <span class="progress-label">本地收集进度</span>
          <span class="progress-badge">仅存本机</span>
        </div>
        <div class="progress-metric">
          <strong>{{ collectedTotal }}</strong>
          <span>/ {{ collectibleIds.length }} 项图鉴</span>
        </div>
        <p class="progress-note">
          覆盖全部 7 个公测图鉴栏目与露卡果实，勾选后仅保存在当前浏览器。
          <NuxtLink to="/checklist" class="card-cta">管理进度与备份 →</NuxtLink>
        </p>
      </aside>
    </section>

    <section class="domains-section" aria-label="图鉴栏目">
      <div class="section-head">
        <h2>图鉴栏目</h2>
        <p>已接入全部 7 个公测核心数据模块，共 {{ collectibleIds.length }} 项可收集图鉴</p>
      </div>

      <div class="domains-grid">
        <template v-for="item in catalogDomains" :key="item.domain">
          <NuxtLink v-if="item.status === 'active'" :to="item.path" class="domain-card is-active">
            <div class="card-top">
              <h3>{{ item.label }}</h3>
              <span class="count-pill">{{ catalogCounts[item.domain] ?? 0 }} 条</span>
            </div>
            <p class="card-desc">{{ item.description }}</p>
            <span class="card-cta">进入查阅 →</span>
          </NuxtLink>

          <div v-else class="domain-card is-planned" aria-disabled="true">
            <div class="card-top">
              <h3>{{ item.label }}</h3>
              <span class="phase-pill">Phase {{ item.phase }} 接入</span>
            </div>
            <p class="card-desc">{{ item.description }}</p>
            <span class="card-cta is-muted">公测数据建设中</span>
          </div>
        </template>
      </div>
    </section>

    <GlobalSearchDialog v-model:open="searchOpen" />
  </main>
</template>

<style scoped>
.home-main {
  width: min(1344px, calc(100% - 96px));
  margin: 0 auto;
  padding: 2.5rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 3rem;
}
.hero-band {
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(260px, 0.9fr);
  gap: 2rem;
  align-items: stretch;
  padding: 2rem;
  border-radius: var(--petit-radius-lg);
  background: var(--petit-color-surface);
  border: 1px solid var(--petit-color-border);
}
.hero-copy {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}
.hero-kicker {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--petit-color-foreground-accent);
}
.hero-title {
  margin: 0;
  font-size: clamp(1.6rem, 2.8vw, 2.25rem);
  font-weight: 800;
  line-height: 1.25;
  color: var(--petit-color-foreground-heading);
}
.hero-desc {
  margin: 0;
  max-width: 56ch;
  font-size: 0.95rem;
  line-height: 1.65;
  color: var(--petit-color-foreground-muted);
}
.hero-controls {
  display: flex;
  flex-wrap: wrap;
  gap: 0.85rem;
  margin-top: 0.5rem;
}
.hero-search-btn {
  flex: 1 1 260px;
  min-height: 46px;
  padding: 0 1rem;
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-background);
  color: var(--petit-color-foreground-muted);
  font-size: 0.9rem;
}
.hero-search-btn:hover {
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-foreground);
}
.hero-search-btn kbd {
  font-family: inherit;
  font-size: 0.75rem;
  padding: 0.15rem 0.4rem;
  border-radius: 4px;
  background: var(--petit-color-surface-band);
}
.progress-card {
  padding: 1.35rem;
  border-radius: var(--petit-radius-md);
  background: var(--petit-color-surface-band);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.75rem;
}
.progress-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.progress-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
}
.progress-badge {
  font-size: 0.72rem;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: var(--petit-color-surface);
  color: var(--petit-color-foreground-muted);
}
.progress-metric {
  display: flex;
  align-items: baseline;
  gap: 0.4rem;
}
.progress-metric strong {
  font-size: 2rem;
  font-weight: 800;
  color: var(--petit-color-foreground-heading);
}
.progress-metric span {
  font-size: 0.9rem;
  color: var(--petit-color-foreground-muted);
}
.progress-note {
  margin: 0;
  font-size: 0.82rem;
  line-height: 1.5;
  color: var(--petit-color-foreground-muted);
}
.domains-section {
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.section-head h2 {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
}
.section-head p {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: var(--petit-color-foreground-muted);
}
.domains-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}
.domain-card {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding: 1.25rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  transition:
    border-color 0.15s ease,
    transform 0.15s ease,
    background 0.15s ease;
}
.domain-card.is-active:hover {
  border-color: var(--petit-color-border-selected);
  background: var(--petit-color-surface-hover);
  transform: translateY(-1px);
}
.domain-card.is-planned {
  opacity: 0.72;
  background: var(--petit-color-surface-band);
}
.card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.card-top h3 {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
}
.count-pill {
  font-size: 0.75rem;
  font-weight: 700;
  padding: 0.15rem 0.55rem;
  border-radius: 999px;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
.phase-pill {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 0.15rem 0.5rem;
  border-radius: 999px;
  background: var(--petit-color-surface);
  color: var(--petit-color-foreground-muted);
}
.card-desc {
  margin: 0;
  flex: 1;
  font-size: 0.875rem;
  line-height: 1.55;
  color: var(--petit-color-foreground-muted);
}
.card-cta {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-link);
}
.card-cta.is-muted {
  color: var(--petit-color-foreground-muted);
}
@media (max-width: 900px) {
  .home-main {
    width: calc(100% - 48px);
  }
  .hero-band {
    grid-template-columns: 1fr;
    padding: 1.5rem;
  }
}
@media (max-width: 600px) {
  .home-main {
    width: calc(100% - 32px);
    padding: 1.5rem 0 3rem;
  }
  .hero-band {
    padding: 1.25rem;
  }
}
</style>
