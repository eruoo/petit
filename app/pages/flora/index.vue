<script setup lang="ts">
import { computed, onMounted, ref, watch } from "vue";
import { ssrFlora } from "~/generated/catalog-flora";
import { entityPinyinMap } from "~/generated/catalog-links";
import { useChecklist } from "~/composables/useChecklist";
import { usePathEntityDrawer } from "~/composables/usePathEntityDrawer";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailDrawer from "~/components/catalog/EntityDetailDrawer.vue";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import { filterFlora, floraSubCategoryLabels } from "#shared/catalog/search";
import type { FloraEntity } from "#shared/catalog/schema";
import { getDomainRoute } from "#shared/routes";

const domainDef = getDomainRoute("flora");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();
const {
  activeEntity: activeFlora,
  drawerOpen,
  openDrawer,
  handleDrawerClosed,
} = usePathEntityDrawer<FloraEntity>("/flora");

const subOptions: Array<FloraEntity["subCategory"] | "all"> = [
  "all",
  "crop",
  "flower",
  "forage",
  "environment",
  "material",
];

const hydrated = ref(false);
const subCategory = ref<FloraEntity["subCategory"] | "all">("all");
const query = ref("");
const onlyUncollected = ref(false);

function applyRouteQuery() {
  const q = route.query;
  if (typeof q.sub === "string" && subOptions.includes(q.sub as FloraEntity["subCategory"])) {
    subCategory.value = q.sub as FloraEntity["subCategory"];
  }
  if (typeof q.q === "string") query.value = q.q;
}

watch([subCategory, query], () => {
  if (!hydrated.value || drawerOpen.value) return;
  const next: Record<string, string> = {};
  if (subCategory.value !== "all") next.sub = subCategory.value;
  if (query.value.trim()) next.q = query.value;
  void router.replace({ path: "/flora", query: next });
});

const filtered = computed(() =>
  filterFlora(ssrFlora, {
    subCategory: subCategory.value,
    query: query.value,
    onlyUncollected: onlyUncollected.value,
    collectedIds: checklist.checkedSet.value,
    pinyinMap: entityPinyinMap,
  }),
);

const collectedCount = computed(() => checklist.countIn(ssrFlora.map((f) => f.id)));

function resetFilters() {
  subCategory.value = "all";
  query.value = "";
  onlyUncollected.value = false;
}

onMounted(() => {
  applyRouteQuery();
  hydrated.value = true;
});
</script>

<template>
  <main id="main-content" class="catalog-main">
    <header class="page-head">
      <h1>种植与采集</h1>
      <p class="page-sub">
        共收录 {{ ssrFlora.length }} 项作物（聚合 5 形态变体）、花卉、植物与 DIY 材料 · 已收集
        {{ collectedCount }}/{{ ssrFlora.length }}
      </p>
    </header>

    <section class="controls-panel" aria-label="植采筛选">
      <fieldset class="category-strip" :disabled="!hydrated">
        <legend class="sr-only">植采分类</legend>
        <label
          v-for="opt in subOptions"
          :key="opt"
          class="category-pill"
          :class="{ 'is-selected': subCategory === opt }"
        >
          <input v-model="subCategory" type="radio" name="flora-sub" :value="opt" />
          <span>{{ floraSubCategoryLabels[opt] }}</span>
        </label>
      </fieldset>

      <div class="search-row">
        <div class="search-box">
          <input
            v-model="query"
            type="search"
            class="search-input"
            :disabled="!hydrated"
            placeholder="搜索作物、变体名（如梦幻果王）、花卉或 DIY 材料…"
            aria-label="搜索种植与采集"
          />
          <button v-if="query" type="button" class="clear-btn" @click="query = ''">清空</button>
        </div>
        <label class="checkbox-toggle">
          <input v-model="onlyUncollected" type="checkbox" :disabled="!hydrated" />
          <span>仅看未收集</span>
        </label>
      </div>
    </section>

    <div class="result-meta" aria-live="polite">
      <span>显示 {{ filtered.length }} 项条目</span>
      <button
        v-if="subCategory !== 'all' || query || onlyUncollected"
        type="button"
        class="reset-link"
        @click="resetFilters"
      >
        重置筛选
      </button>
    </div>

    <div v-if="filtered.length === 0" class="empty-state">
      <p>没有匹配的植物或材料条目。</p>
      <button type="button" class="primary-button" @click="resetFilters">清除搜索条件</button>
    </div>

    <div v-else class="entity-grid">
      <article v-for="item in filtered" :key="item.id" class="entity-card">
        <a :href="`/flora/${item.slug}`" class="card-link" @click="openDrawer(item, $event)">
          <div class="card-visual">
            <EntityIcon :icon-id="item.icon" :name="item.name" :quality="item.quality" size="md" />
          </div>
          <div class="card-body">
            <h2 class="card-name">{{ item.name }}</h2>
            <div class="card-badges">
              <span class="sub-chip">{{ floraSubCategoryLabels[item.subCategory] }}</span>
              <span v-if="item.variants.length > 0" class="variant-chip">
                {{ item.variants.length }} 形态
              </span>
              <VersionBadge :status="item.versionStatus" />
            </div>
            <p class="card-facts">{{ item.acquisition ?? item.regionTag ?? "采集获取" }}</p>
          </div>
        </a>
        <button
          type="button"
          class="card-check-btn"
          :class="{ 'is-checked': checklist.isChecked(item.id) }"
          :aria-pressed="checklist.isChecked(item.id)"
          :aria-label="
            checklist.isChecked(item.id) ? `取消标记 ${item.name}` : `标记已收集 ${item.name}`
          "
          @click.stop="checklist.toggle(item.id)"
        >
          {{ checklist.isChecked(item.id) ? "✓" : "○" }}
        </button>
      </article>
    </div>

    <EntityDetailDrawer
      v-model:open="drawerOpen"
      :entity="activeFlora"
      @closed="handleDrawerClosed"
    />
  </main>
</template>

<style scoped>
.variant-chip {
  padding: 0.12rem 0.45rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
</style>
