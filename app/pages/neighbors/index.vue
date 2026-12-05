<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { entityPinyinMap } from "~/generated/catalog-links";
import { ssrNeighbors } from "~/generated/catalog-neighbors";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityDetailDrawer from "~/components/catalog/EntityDetailDrawer.vue";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import { filterNeighbors } from "#shared/catalog/search";
import type { NeighborEntity } from "#shared/catalog/schema";
import { getDomainRoute } from "#shared/routes";

const domainDef = getDomainRoute("neighbors");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

const route = useRoute();
const router = useRouter();
const checklist = useChecklist();

const galaxyOptions = ["all", "禾夏星系", "塔法星系", "诺森星系", "帕沙星系"] as const;
const hydrated = ref(false);
const galaxy = ref<string>("all");
const query = ref("");
const onlyUncollected = ref(false);

const activeNeighbor = ref<NeighborEntity | null>(null);
const drawerOpen = ref(false);
const savedListUrl = ref<string | null>(null);

watch([galaxy, query], () => {
  if (!hydrated.value || drawerOpen.value) return;
  const next: Record<string, string> = {};
  if (galaxy.value !== "all") next.galaxy = galaxy.value;
  if (query.value.trim()) next.q = query.value;
  void router.replace({ path: "/neighbors", query: next });
});

const filtered = computed(() =>
  filterNeighbors(ssrNeighbors, {
    galaxy: galaxy.value,
    query: query.value,
    onlyUncollected: onlyUncollected.value,
    collectedIds: checklist.checkedSet.value,
    pinyinMap: entityPinyinMap,
  }),
);

const collectedCount = computed(() => checklist.countIn(ssrNeighbors.map((n) => n.id)));

function openDrawer(item: NeighborEntity, event: MouseEvent) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
    return;
  }
  event.preventDefault();
  savedListUrl.value = `${window.location.pathname}${window.location.search}`;
  activeNeighbor.value = item;
  drawerOpen.value = true;
  window.history.pushState({ petitDrawer: item.slug }, "", `/neighbors/${item.slug}`);
}

function handleDrawerClosed() {
  activeNeighbor.value = null;
  if (import.meta.client && savedListUrl.value && window.location.pathname !== "/neighbors") {
    window.history.replaceState(null, "", savedListUrl.value);
  }
  savedListUrl.value = null;
}

function handlePopState() {
  if (drawerOpen.value && window.location.pathname === "/neighbors") {
    drawerOpen.value = false;
    activeNeighbor.value = null;
    savedListUrl.value = null;
  }
}

onMounted(() => {
  if (typeof route.query.galaxy === "string") galaxy.value = route.query.galaxy;
  if (typeof route.query.q === "string") query.value = route.query.q;
  hydrated.value = true;
  window.addEventListener("popstate", handlePopState);
});

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener("popstate", handlePopState);
  }
});
</script>

<template>
  <main id="main-content" class="catalog-main">
    <header class="page-head">
      <h1>友邻居民</h1>
      <p class="page-sub">
        共收录 {{ ssrNeighbors.length }} 位公测友邻 · 已结识 {{ collectedCount }}/{{
          ssrNeighbors.length
        }}
      </p>
    </header>

    <section class="controls-panel" aria-label="友邻筛选">
      <fieldset class="category-strip" :disabled="!hydrated">
        <legend class="sr-only">按星系筛选</legend>
        <label
          v-for="g in galaxyOptions"
          :key="g"
          class="category-pill"
          :class="{ 'is-selected': galaxy === g }"
        >
          <input v-model="galaxy" type="radio" name="neighbor-galaxy" :value="g" />
          <span>{{ g === "all" ? "全部星系" : g }}</span>
        </label>
      </fieldset>

      <div class="search-row">
        <div class="search-box">
          <input
            v-model="query"
            type="search"
            class="search-input"
            :disabled="!hydrated"
            placeholder="搜索友邻名、拼音、职业、喜爱礼物、好感或反感标签…"
            aria-label="搜索友邻居民"
          />
          <button v-if="query" type="button" class="clear-btn" @click="query = ''">清空</button>
        </div>
        <label class="checkbox-toggle">
          <input v-model="onlyUncollected" type="checkbox" :disabled="!hydrated" />
          <span>仅看未结识</span>
        </label>
      </div>
    </section>

    <div class="neighbor-grid">
      <article v-for="neighbor in filtered" :key="neighbor.id" class="neighbor-card">
        <a
          :href="`/neighbors/${neighbor.slug}`"
          class="card-link"
          @click="openDrawer(neighbor, $event)"
        >
          <div class="card-top">
            <EntityIcon :icon-id="neighbor.icon" :name="neighbor.name" quality="blue" size="md" />
            <div class="card-head">
              <h2>{{ neighbor.name }}</h2>
              <p class="role-line">
                {{ neighbor.role ?? "友邻" }} · {{ neighbor.galaxy ?? "星海" }}
              </p>
              <div class="badge-row">
                <VersionBadge :status="neighbor.versionStatus" />
                <span v-if="neighbor.birthday" class="birth-chip">{{ neighbor.birthday }}</span>
              </div>
            </div>
          </div>
          <div v-if="neighbor.favoriteItems.length > 0" class="pref-line">
            <strong>偏爱：</strong>{{ neighbor.favoriteItems.join("、") }}
          </div>
          <div v-if="neighbor.likedTags.length > 0" class="pref-line is-muted">
            <strong>好感标签：</strong>{{ neighbor.likedTags.join("、") }}
          </div>
        </a>
        <button
          type="button"
          class="card-check-btn"
          :class="{ 'is-checked': checklist.isChecked(neighbor.id) }"
          :aria-pressed="checklist.isChecked(neighbor.id)"
          :aria-label="
            checklist.isChecked(neighbor.id)
              ? `取消标记 ${neighbor.name}`
              : `标记已结识 ${neighbor.name}`
          "
          @click.stop="checklist.toggle(neighbor.id)"
        >
          {{ checklist.isChecked(neighbor.id) ? "✓" : "○" }}
        </button>
      </article>
    </div>

    <EntityDetailDrawer
      v-model:open="drawerOpen"
      :entity="activeNeighbor"
      @closed="handleDrawerClosed"
    />
  </main>
</template>

<style scoped>
.catalog-main {
  width: min(1344px, calc(100% - 96px));
  margin: 0 auto;
  padding: 2rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}
.page-head h1 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
}
.page-sub {
  margin: 0.25rem 0 0;
  font-size: 0.875rem;
  color: var(--petit-color-foreground-muted);
}
.controls-panel {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.category-strip {
  margin: 0;
  padding: 0;
  border: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
}
.category-pill {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0 0.9rem;
  border-radius: 999px;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-foreground-muted);
  cursor: pointer;
}
.category-pill input {
  position: absolute;
  opacity: 0;
  inset: 0;
  margin: 0;
}
.category-pill.is-selected {
  background: var(--petit-color-surface-accent-soft);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-foreground-heading);
}
.search-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  align-items: center;
}
.search-box {
  flex: 1 1 280px;
  display: flex;
  align-items: center;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  padding-right: 0.4rem;
}
.search-input {
  flex: 1;
  min-width: 0;
  min-height: 44px;
  padding: 0 0.85rem;
  border: 0;
  background: transparent;
  font-size: 0.92rem;
  color: var(--petit-color-foreground);
  outline: none;
}
.clear-btn {
  padding: 0.3rem 0.6rem;
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
}
.checkbox-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  min-height: 44px;
  padding: 0 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.85rem;
  cursor: pointer;
}
.neighbor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(310px, 1fr));
  gap: 1rem;
}
.neighbor-card {
  position: relative;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
}
.neighbor-card:hover {
  border-color: var(--petit-color-border-selected);
}
.card-link {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 1.1rem;
  height: 100%;
}
.card-top {
  display: flex;
  gap: 0.9rem;
  align-items: center;
}
.card-head {
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  padding-right: 2rem;
}
.card-head h2 {
  margin: 0;
  font-size: 1.1rem;
  font-weight: 700;
}
.role-line {
  margin: 0;
  font-size: 0.82rem;
  color: var(--petit-color-foreground-muted);
}
.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  align-items: center;
}
.birth-chip {
  font-size: 0.72rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
.pref-line {
  font-size: 0.82rem;
  line-height: 1.5;
}
.pref-line.is-muted {
  color: var(--petit-color-foreground-muted);
}
.card-check-btn {
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-background);
  color: var(--petit-color-foreground-muted);
  font-weight: 700;
}
.card-check-btn.is-checked {
  background: var(--petit-color-primary);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-on-primary);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (max-width: 900px) {
  .catalog-main {
    width: calc(100% - 48px);
  }
}
@media (max-width: 600px) {
  .catalog-main {
    width: calc(100% - 32px);
    padding: 1.25rem 0 3rem;
  }
  .neighbor-grid {
    grid-template-columns: 1fr;
  }
}
</style>
