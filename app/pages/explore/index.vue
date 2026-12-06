<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from "vue";
import { ssrExplore } from "~/generated/catalog-explore";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";
import EntityIcon from "~/components/catalog/EntityIcon.vue";
import VersionBadge from "~/components/catalog/VersionBadge.vue";
import { getDomainRoute } from "#shared/routes";

const domainDef = getDomainRoute("explore");
useSiteSeo({
  title: domainDef.seoTitle,
  description: domainDef.seoDescription,
});

const route = useRoute();
const checklist = useChecklist();
const copyStatus = ref<{ code: string; ok: boolean } | null>(null);
const showCbtEvents = ref(false);
const highlightedSlug = ref<string | null>(null);

const redeemCodes = computed(() =>
  ssrExplore.filter((item) => item.exploreCategory === "redeem-code"),
);
const events = computed(() =>
  ssrExplore.filter(
    (item) =>
      item.exploreCategory === "event" &&
      (showCbtEvents.value || item.versionStatus !== "cbt-only"),
  ),
);
const galaxies = computed(() => ssrExplore.filter((item) => item.exploreCategory === "galaxy"));
const lucaFruits = computed(() =>
  ssrExplore.filter((item) => item.exploreCategory === "luca-fruit"),
);

const galaxyFilterMap: Record<string, string> = {
  "explore:hexia": "禾夏",
  "explore:taffeh": "塔法",
  "explore:snowfall-islands": "沐雪",
};

async function focusQueryItem() {
  if (!import.meta.client) return;
  const slug = typeof route.query.item === "string" ? route.query.item.trim() : "";
  if (!slug) {
    highlightedSlug.value = null;
    return;
  }
  const matched = ssrExplore.find((item) => item.slug === slug);
  if (!matched) {
    highlightedSlug.value = null;
    return;
  }
  if (matched.exploreCategory === "event" && matched.versionStatus === "cbt-only") {
    showCbtEvents.value = true;
  }
  highlightedSlug.value = slug;
  await nextTick();
  document
    .getElementById(`explore-${slug}`)
    ?.scrollIntoView({ behavior: "smooth", block: "center" });
}

watch(
  () => route.query.item,
  () => {
    void focusQueryItem();
  },
);

onMounted(() => {
  void focusQueryItem();
});

async function copyCode(code: string) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(code);
    ok = true;
  } catch {
    ok = false;
  }
  copyStatus.value = { code, ok };
  window.setTimeout(() => {
    if (copyStatus.value?.code === code) copyStatus.value = null;
  }, 2000);
}
</script>

<template>
  <main id="main-content" class="explore-main">
    <header class="page-head">
      <h1>星屿与探索</h1>
      <p class="page-sub">公测兑换码、限时卡池日历、星系星屿特产索引与露卡树地貌解锁资料。</p>
    </header>

    <section class="explore-section" aria-label="公测兑换码">
      <h2>公测兑换码（{{ redeemCodes.length }}）</h2>
      <div class="code-grid">
        <article
          v-for="item in redeemCodes"
          :id="`explore-${item.slug}`"
          :key="item.id"
          class="code-card"
          :class="{ 'is-highlighted': highlightedSlug === item.slug }"
        >
          <div class="code-top">
            <div class="code-head">
              <code class="code-value">{{ item.code }}</code>
              <span v-if="item.tags.includes('国际服')" class="sub-chip">国际服</span>
              <span v-else class="sub-chip">国服</span>
            </div>
            <button type="button" class="copy-btn" @click="item.code && copyCode(item.code)">
              <template v-if="copyStatus?.code === item.code">
                {{ copyStatus.ok ? "已复制" : "请手动复制" }}
              </template>
              <template v-else>复制</template>
            </button>
          </div>
          <p class="code-rewards">{{ item.rewards ?? "公测奖励" }}</p>
          <span class="code-meta">{{ item.endDate ?? "公测有效" }}</span>
        </article>
      </div>
    </section>

    <section class="explore-section" aria-label="星系与星屿生态区">
      <h2>星系与星屿特产索引</h2>
      <div class="galaxy-grid">
        <article
          v-for="g in galaxies"
          :id="`explore-${g.slug}`"
          :key="g.id"
          class="galaxy-card"
          :class="{ 'is-highlighted': highlightedSlug === g.slug }"
        >
          <div class="galaxy-head">
            <h3>{{ g.name }}</h3>
            <VersionBadge :status="g.versionStatus" />
          </div>
          <p class="galaxy-desc">{{ g.description }}</p>
          <div class="galaxy-links">
            <NuxtLink
              :to="{ path: '/creatures', query: { region: galaxyFilterMap[g.id] ?? '全地区' } }"
              class="inline-cta"
            >
              查看该区出没生物 →
            </NuxtLink>
          </div>
        </article>
      </div>
    </section>

    <section class="explore-section" aria-label="公测限时活动日历">
      <div class="section-row">
        <h2>限时活动日历</h2>
        <label class="toggle-inline">
          <input v-model="showCbtEvents" type="checkbox" />
          <span>显示测试期历史记录</span>
        </label>
      </div>
      <div class="event-list">
        <article
          v-for="ev in events"
          :id="`explore-${ev.slug}`"
          :key="ev.id"
          class="event-card"
          :class="{ 'is-highlighted': highlightedSlug === ev.slug }"
        >
          <div class="event-lead">
            <EntityIcon v-if="ev.icon" :icon-id="ev.icon" :name="ev.name" size="sm" decorative />
            <div class="event-info">
              <strong>{{ ev.name }}</strong>
              <span class="event-dates">{{ ev.startDate ?? "?" }} — {{ ev.endDate ?? "?" }}</span>
            </div>
          </div>
          <VersionBadge :status="ev.versionStatus" />
        </article>
      </div>
    </section>

    <section class="explore-section" aria-label="露卡果实">
      <h2>露卡果实 · 地貌解锁（{{ lucaFruits.length }}）</h2>
      <div class="luca-grid">
        <article
          v-for="item in lucaFruits"
          :id="`explore-${item.slug}`"
          :key="item.id"
          class="luca-card"
          :class="{ 'is-highlighted': highlightedSlug === item.slug }"
        >
          <EntityIcon :icon-id="item.icon" :name="item.name" size="sm" />
          <div class="luca-body">
            <div class="luca-head">
              <strong>{{ item.name }}</strong>
              <span v-if="item.subType" class="sub-chip">{{ item.subType }}</span>
            </div>
            <p v-if="item.unlockCondition" class="luca-unlock">{{ item.unlockCondition }}</p>
            <p v-if="item.description" class="luca-desc">{{ item.description }}</p>
          </div>
          <button
            type="button"
            class="luca-check"
            :class="{ 'is-checked': checklist.isChecked(item.id) }"
            :aria-pressed="checklist.isChecked(item.id)"
            :aria-label="
              checklist.isChecked(item.id) ? `取消标记 ${item.name}` : `标记已解锁 ${item.name}`
            "
            @click="checklist.toggle(item.id)"
          >
            {{ checklist.isChecked(item.id) ? "✓" : "○" }}
          </button>
        </article>
      </div>
    </section>
  </main>
</template>

<style scoped>
.explore-main {
  width: min(1344px, calc(100% - 96px));
  margin: 0 auto;
  padding: 2rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 2.5rem;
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
.explore-section {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.explore-section h2 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
}
.section-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
}
.toggle-inline {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.84rem;
  color: var(--petit-color-foreground-muted);
}
.code-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(250px, 1fr));
  gap: 0.85rem;
}
.code-card {
  padding: 1rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.code-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.code-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.45rem;
  min-width: 0;
}
.code-value {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 1rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
}
.copy-btn {
  flex-shrink: 0;
  white-space: nowrap;
  padding: 0.25rem 0.65rem;
  border-radius: var(--petit-radius-sm);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-background);
  font-size: 0.78rem;
  font-weight: 600;
}
.code-rewards {
  margin: 0;
  font-size: 0.85rem;
}
.code-meta {
  font-size: 0.75rem;
  color: var(--petit-color-foreground-muted);
}
.galaxy-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
}
.galaxy-card {
  padding: 1.25rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}
.galaxy-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}
.galaxy-head h3 {
  margin: 0;
  font-size: 1.05rem;
}
.galaxy-desc {
  margin: 0;
  flex: 1;
  font-size: 0.875rem;
  line-height: 1.6;
  color: var(--petit-color-foreground-muted);
}
.inline-cta {
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--petit-color-link);
}
.event-list {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
}
.event-card {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
}
.event-lead {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  min-width: 0;
}
.event-info {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
}
.event-dates {
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
}
.luca-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 0.85rem;
}
.luca-card {
  display: flex;
  align-items: flex-start;
  gap: 0.85rem;
  padding: 0.95rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
}
.luca-body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.luca-head {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}
.sub-chip {
  flex-shrink: 0;
  white-space: nowrap;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  font-size: 0.72rem;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
.luca-unlock {
  margin: 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--petit-color-foreground-accent);
}
.luca-desc {
  margin: 0;
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
}
.luca-check {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 50%;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-background);
  font-weight: 700;
}
.luca-check.is-checked {
  background: var(--petit-color-primary);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-on-primary);
}
.is-highlighted {
  border-color: var(--petit-color-border-selected);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--petit-color-primary) 28%, transparent);
}
@media (max-width: 900px) {
  .explore-main {
    width: calc(100% - 48px);
  }
}
@media (max-width: 600px) {
  .explore-main {
    width: calc(100% - 32px);
    padding: 1.25rem 0 3rem;
  }
}
</style>
