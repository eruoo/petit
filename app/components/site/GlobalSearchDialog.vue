<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "reka-ui";
import { catalogShards, ssrSearchIndex } from "~/generated/catalog-manifest";
import EntityIcon from "../catalog/EntityIcon.vue";
import { filterSearchIndex } from "#shared/catalog/search";
import { getDomainRoute } from "#shared/routes";
import type { SearchIndexEntry } from "#shared/catalog/schema";

const open = defineModel<boolean>("open", { default: false });
const query = ref("");
const inputRef = ref<HTMLInputElement | null>(null);
const entries = ref<readonly SearchIndexEntry[]>(ssrSearchIndex);
const loadedFullIndex = ref(false);

async function ensureFullIndex() {
  if (loadedFullIndex.value || !import.meta.client) return;
  try {
    const data = await $fetch<SearchIndexEntry[]>(catalogShards.searchIndex);
    if (Array.isArray(data)) {
      entries.value = data;
      loadedFullIndex.value = true;
    }
  } catch {
    // Keep SSR fallback index
  }
}

watch(open, async (isOpen) => {
  if (isOpen) {
    void ensureFullIndex();
    await nextTick();
    inputRef.value?.focus();
  } else {
    query.value = "";
  }
});

const results = computed(() => filterSearchIndex(entries.value, query.value).slice(0, 24));

function onGlobalKeydown(event: KeyboardEvent) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
    event.preventDefault();
    open.value = !open.value;
  }
}

onMounted(() => {
  window.addEventListener("keydown", onGlobalKeydown);
});

onUnmounted(() => {
  if (import.meta.client) {
    window.removeEventListener("keydown", onGlobalKeydown);
  }
});

const router = useRouter();

function selectEntry(entry: SearchIndexEntry) {
  open.value = false;
  void router.push(entry.path);
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="search-overlay" />
      <DialogContent class="search-dialog" aria-describedby="global-search-desc">
        <DialogTitle class="sr-only">全站资料搜索</DialogTitle>
        <DialogDescription id="global-search-desc" class="sr-only">
          输入名称、拼音首字母、食材或厨具快速跳转到对应图鉴详情页。
        </DialogDescription>
        <div class="search-bar">
          <input
            ref="inputRef"
            v-model="query"
            type="search"
            class="search-input"
            placeholder="搜索料理名、拼音首字母、食材、厨具或增益…"
            aria-label="全站搜索"
          />
          <DialogClose class="icon-button" aria-label="关闭搜索">
            <span aria-hidden="true">✕</span>
          </DialogClose>
        </div>
        <div class="search-results">
          <p v-if="results.length === 0" class="empty-tip">
            没有找到匹配的条目，试试更换关键词或拼音。
          </p>
          <ul v-else class="result-list">
            <li v-for="entry in results" :key="entry.id">
              <button type="button" class="result-row" @click="selectEntry(entry)">
                <EntityIcon
                  :icon-id="entry.icon"
                  :name="entry.name"
                  :quality="entry.quality"
                  size="sm"
                />
                <div class="result-text">
                  <div class="result-top">
                    <strong>{{ entry.name }}</strong>
                    <span class="domain-tag">{{ getDomainRoute(entry.domain).shortLabel }}</span>
                  </div>
                  <span class="result-sub">{{ entry.subtitle }}</span>
                </div>
              </button>
            </li>
          </ul>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.search-overlay {
  position: fixed;
  inset: 0;
  z-index: 70;
  background: var(--petit-color-scrim);
}
.search-dialog {
  position: fixed;
  z-index: 71;
  top: 10vh;
  left: 50%;
  transform: translateX(-50%);
  width: min(620px, calc(100vw - 24px));
  max-height: 75vh;
  display: flex;
  flex-direction: column;
  background: var(--petit-color-background);
  border: 1px solid var(--petit-color-border-strong);
  border-radius: var(--petit-radius-lg);
  box-shadow: 0 20px 50px rgba(42, 30, 16, 0.22);
  overflow: hidden;
}
.search-bar {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1rem;
  border-bottom: 1px solid var(--petit-color-border);
}
.search-input {
  flex: 1;
  min-width: 0;
  min-height: 40px;
  border: 0;
  background: transparent;
  font-size: 1rem;
  color: var(--petit-color-foreground);
  outline: none;
}
.search-results {
  overflow-y: auto;
  padding: 0.5rem;
}
.empty-tip {
  margin: 1.5rem 0;
  text-align: center;
  font-size: 0.9rem;
  color: var(--petit-color-foreground-muted);
}
.result-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.result-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.55rem 0.7rem;
  border-radius: var(--petit-radius-md);
  text-align: left;
  transition: background 0.12s ease;
}
.result-row:hover {
  background: var(--petit-color-surface-hover);
}
.result-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.15rem;
}
.result-top {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}
.domain-tag {
  font-size: 0.72rem;
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
.result-sub {
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
</style>
