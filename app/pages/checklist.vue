<script setup lang="ts">
import { computed, ref } from "vue";
import {
  catalogIdsByDomain,
  ssrCreatures,
  ssrExplore,
  ssrFlora,
  ssrNeighbors,
  ssrRecipes,
} from "~/generated/catalog-manifest";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";

useSiteSeo({
  title: "本地收集进度 · Petit 星布谷地资料手册",
  description:
    "查看你在《星布谷地》料理、生物、种植采集、友邻、家具、服饰与露卡果实中的收集进度并导入导出备份。",
});

const checklist = useChecklist();
const importText = ref("");
const feedback = ref<string | null>(null);
const confirmClear = ref(false);

const lucaIds = computed(() =>
  ssrExplore.filter((e) => e.exploreCategory === "luca-fruit").map((e) => e.id),
);

const sections = computed(() => [
  {
    key: "recipes",
    label: "料理菜谱",
    path: "/recipes",
    ids: ssrRecipes.map((x) => x.id),
  },
  {
    key: "creatures",
    label: "生物图鉴",
    path: "/creatures",
    ids: ssrCreatures.map((x) => x.id),
  },
  {
    key: "flora",
    label: "种植与采集",
    path: "/flora",
    ids: ssrFlora.map((x) => x.id),
  },
  {
    key: "neighbors",
    label: "友邻居民",
    path: "/neighbors",
    ids: ssrNeighbors.map((x) => x.id),
  },
  {
    key: "explore",
    label: "露卡果实",
    path: "/explore",
    ids: lucaIds.value,
  },
  {
    key: "furniture",
    label: "家具与蓝图",
    path: "/furniture",
    ids: [...(catalogIdsByDomain.furniture ?? [])],
  },
  {
    key: "outfits",
    label: "服饰装扮",
    path: "/outfits",
    ids: [...(catalogIdsByDomain.outfits ?? [])],
  },
]);

const totalCollectible = computed(() => sections.value.reduce((acc, s) => acc + s.ids.length, 0));
const totalCollected = computed(() =>
  sections.value.reduce((acc, s) => acc + checklist.countIn(s.ids), 0),
);
const totalPercent = computed(() =>
  totalCollectible.value > 0
    ? Math.round((totalCollected.value / totalCollectible.value) * 100)
    : 0,
);

function sectionPercent(ids: readonly string[]): number {
  if (ids.length === 0) return 0;
  return Math.round((checklist.countIn(ids) / ids.length) * 100);
}

async function copyBackup() {
  const json = checklist.exportJson();
  try {
    await navigator.clipboard.writeText(json);
    feedback.value = "已复制本地收集记录 JSON 到剪贴板。";
  } catch {
    importText.value = json;
    feedback.value = "剪贴板不可用，已在下方文本框展示导出内容，可手动复制。";
  }
}

function handleImport(mode: "merge" | "replace") {
  const res = checklist.importJson(importText.value, mode);
  if (res.ok) {
    feedback.value = `导入成功，当前已保存 ${res.count} 条收集记录${res.migratedCount > 0 ? `（自动迁移 ${res.migratedCount} 条旧 ID）` : ""}。`;
    importText.value = "";
  } else {
    feedback.value = res.error;
  }
}

function handleClear() {
  if (!confirmClear.value) {
    confirmClear.value = true;
    return;
  }
  checklist.clearAll();
  confirmClear.value = false;
  feedback.value = "已清空当前浏览器的收集记录。";
}
</script>

<template>
  <main id="main-content" class="checklist-main">
    <header class="page-head">
      <h1>本地收集进度中心</h1>
      <p class="page-sub">
        所有进度仅保存在当前浏览器的
        <code>localStorage</code>（<code>petit.checklist.v1</code>），零登录、可随时导出备份。
      </p>
    </header>

    <section class="summary-banner" aria-label="总体收集进度">
      <div class="summary-numbers">
        <strong>{{ totalCollected }}</strong>
        <span>/ {{ totalCollectible }} 项（{{ totalPercent }}%）</span>
      </div>
      <div
        class="progress-track"
        role="progressbar"
        :aria-valuenow="totalPercent"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="progress-fill" :style="{ width: `${totalPercent}%` }" />
      </div>
    </section>

    <section class="section-grid" aria-label="分栏目收集进度">
      <article v-for="sec in sections" :key="sec.key" class="sec-card">
        <div class="sec-top">
          <h2>{{ sec.label }}</h2>
          <span class="sec-ratio">
            {{ checklist.countIn(sec.ids) }} / {{ sec.ids.length }}（{{
              sectionPercent(sec.ids)
            }}%）
          </span>
        </div>
        <div class="progress-track">
          <div class="progress-fill" :style="{ width: `${sectionPercent(sec.ids)}%` }" />
        </div>
        <NuxtLink :to="sec.path" class="sec-link">前往 {{ sec.label }} →</NuxtLink>
      </article>
    </section>

    <section class="backup-panel" aria-label="导出与导入备份">
      <h2>跨设备备份与恢复</h2>
      <div class="backup-actions">
        <button type="button" class="primary-button" @click="copyBackup">导出 / 复制 JSON</button>
        <button type="button" class="secondary-btn" @click="handleImport('merge')">合并导入</button>
        <button type="button" class="secondary-btn" @click="handleImport('replace')">
          覆盖导入
        </button>
        <button type="button" class="danger-btn" @click="handleClear">
          {{ confirmClear ? "再次点击确认清空" : "清空全部进度" }}
        </button>
      </div>
      <textarea
        v-model="importText"
        rows="5"
        class="backup-textarea"
        placeholder="粘贴导出的 petit.checklist.v1 JSON 内容后点击导入…"
        aria-label="收集记录 JSON 备份"
      />
      <p v-if="feedback" class="feedback-msg">{{ feedback }}</p>
    </section>
  </main>
</template>

<style scoped>
.checklist-main {
  width: min(1040px, calc(100% - 48px));
  margin: 0 auto;
  padding: 2rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 2rem;
}
.page-head h1 {
  margin: 0;
  font-size: 1.75rem;
  font-weight: 800;
}
.page-sub {
  margin: 0.3rem 0 0;
  font-size: 0.88rem;
  color: var(--petit-color-foreground-muted);
}
.summary-banner {
  padding: 1.5rem;
  border-radius: var(--petit-radius-lg);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}
.summary-numbers {
  display: flex;
  align-items: baseline;
  gap: 0.45rem;
}
.summary-numbers strong {
  font-size: 2.2rem;
  font-weight: 800;
}
.summary-numbers span {
  font-size: 0.95rem;
  color: var(--petit-color-foreground-muted);
}
.progress-track {
  height: 10px;
  border-radius: 999px;
  background: var(--petit-color-surface-band);
  overflow: hidden;
}
.progress-fill {
  height: 100%;
  background: var(--petit-color-primary);
  transition: width 0.2s ease;
}
.section-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 1rem;
}
.sec-card {
  padding: 1.2rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.sec-top {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}
.sec-top h2 {
  margin: 0;
  font-size: 1.05rem;
}
.sec-ratio {
  font-size: 0.82rem;
  color: var(--petit-color-foreground-muted);
}
.sec-link {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-link);
}
.backup-panel {
  padding: 1.5rem;
  border-radius: var(--petit-radius-lg);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  display: flex;
  flex-direction: column;
  gap: 0.85rem;
}
.backup-panel h2 {
  margin: 0;
  font-size: 1.15rem;
}
.backup-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}
.secondary-btn,
.danger-btn {
  min-height: 42px;
  padding: 0 1rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-background);
  font-size: 0.86rem;
  font-weight: 600;
}
.danger-btn {
  color: #a12c24;
  border-color: #d99b96;
}
.backup-textarea {
  width: 100%;
  padding: 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-background);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.82rem;
}
.feedback-msg {
  margin: 0;
  font-size: 0.88rem;
  font-weight: 600;
  color: var(--petit-color-foreground-accent);
}
</style>
