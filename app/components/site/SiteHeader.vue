<script setup lang="ts">
import { ref } from "vue";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "reka-ui";
import GlobalSearchDialog from "./GlobalSearchDialog.vue";
import { catalogDomains } from "#shared/routes";

const searchOpen = useState<boolean>("petit-search-open", () => false);
const mobileMenuOpen = ref(false);
</script>

<template>
  <header class="site-header">
    <div class="header-inner">
      <NuxtLink to="/" class="brand" aria-label="Petit 首页">
        <img class="brand-icon" src="/brand-mark.svg" width="44" height="44" alt="" />
        <span>Petit<span class="brand-dot">.</span></span>
      </NuxtLink>
      <div class="header-context">星布谷地 · 公测资料手册</div>

      <nav class="site-nav" aria-label="主导航">
        <NuxtLink to="/" exact-active-class="is-current">总览</NuxtLink>
        <NuxtLink
          v-for="item in catalogDomains"
          :key="item.domain"
          :to="item.path"
          active-class="is-current"
        >
          {{ item.shortLabel }}
        </NuxtLink>
        <NuxtLink to="/checklist" exact-active-class="is-current">收集</NuxtLink>
        <NuxtLink to="/about" exact-active-class="is-current">关于</NuxtLink>
      </nav>

      <div class="header-actions">
        <button
          type="button"
          class="search-trigger"
          aria-label="打开全站搜索"
          @click="searchOpen = true"
        >
          <span class="search-trigger-label">搜索资料</span>
          <kbd class="search-kbd">⌘K</kbd>
        </button>

        <button
          type="button"
          class="mobile-menu-button icon-button"
          aria-label="打开导航菜单"
          @click="mobileMenuOpen = true"
        >
          <span aria-hidden="true">☰</span>
        </button>
      </div>
    </div>

    <GlobalSearchDialog v-model:open="searchOpen" />

    <DialogRoot v-model:open="mobileMenuOpen">
      <DialogPortal>
        <DialogOverlay class="mobile-overlay" />
        <DialogContent class="mobile-drawer" aria-describedby="mobile-nav-desc">
          <div class="mobile-drawer-head">
            <DialogTitle class="mobile-drawer-title">导航菜单</DialogTitle>
            <DialogDescription id="mobile-nav-desc" class="sr-only">
              在 Petit 星布谷地资料手册的各个栏目之间切换。
            </DialogDescription>
            <DialogClose class="icon-button" aria-label="关闭导航菜单">
              <span aria-hidden="true">✕</span>
            </DialogClose>
          </div>
          <nav class="mobile-nav" aria-label="移动端主导航">
            <NuxtLink to="/" exact-active-class="is-current" @click="mobileMenuOpen = false">
              总览首页
            </NuxtLink>
            <NuxtLink
              v-for="item in catalogDomains"
              :key="item.domain"
              :to="item.path"
              active-class="is-current"
              @click="mobileMenuOpen = false"
            >
              {{ item.label }}
            </NuxtLink>
            <NuxtLink
              to="/checklist"
              exact-active-class="is-current"
              @click="mobileMenuOpen = false"
            >
              本地收集进度
            </NuxtLink>
            <NuxtLink to="/about" exact-active-class="is-current" @click="mobileMenuOpen = false">
              关于与数据来源
            </NuxtLink>
          </nav>
        </DialogContent>
      </DialogPortal>
    </DialogRoot>
  </header>
</template>

<style scoped>
.site-header {
  border-bottom: 1px solid color-mix(in srgb, var(--petit-color-border-strong) 20%, transparent);
}
.header-inner {
  width: min(1344px, calc(100% - 96px));
  margin: auto;
  display: flex;
  height: 76px;
  align-items: center;
  gap: 2rem;
}
.brand {
  display: inline-flex;
  align-items: center;
  gap: 0.7rem;
  flex-shrink: 0;
  font-family: Georgia, "Times New Roman", serif;
  font-size: 1.9rem;
  font-weight: 700;
  letter-spacing: -0.06em;
  color: var(--petit-color-foreground);
}
.brand-icon {
  width: 40px;
  height: 40px;
  flex-shrink: 0;
}
.brand-dot {
  color: var(--petit-color-link);
}
.header-context {
  font-size: 0.78rem;
  color: var(--petit-color-foreground-muted);
  white-space: nowrap;
}
.site-nav {
  display: flex;
  align-items: center;
  gap: 1.5rem;
  margin-left: auto;
  flex-shrink: 0;
  font-size: 0.9rem;
  font-weight: 500;
  color: var(--petit-color-foreground-muted);
}
.site-nav a {
  display: flex;
  align-items: center;
  min-height: 44px;
  border-bottom: 2px solid transparent;
}
.site-nav a:hover,
.site-nav .is-current {
  color: var(--petit-color-foreground);
}
.site-nav .is-current {
  font-weight: 600;
  border-bottom-color: var(--petit-color-border-selected);
}
.header-actions {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex-shrink: 0;
}
.search-trigger {
  display: inline-flex;
  align-items: center;
  gap: 0.65rem;
  min-height: 40px;
  padding: 0 0.85rem;
  border-radius: 999px;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  color: var(--petit-color-foreground-muted);
  font-size: 0.84rem;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}
.search-trigger:hover {
  background: var(--petit-color-surface-hover);
  border-color: var(--petit-color-border-strong);
  color: var(--petit-color-foreground);
}
.search-kbd {
  font-family: inherit;
  font-size: 0.72rem;
  padding: 0.1rem 0.35rem;
  border-radius: 4px;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
.mobile-menu-button {
  display: none;
  color: var(--petit-color-foreground);
  font-size: 1.15rem;
}
.mobile-overlay {
  position: fixed;
  inset: 0;
  z-index: 65;
  background: var(--petit-color-scrim);
}
.mobile-drawer {
  position: fixed;
  z-index: 66;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(300px, 85vw);
  background: var(--petit-color-background);
  border-left: 1px solid var(--petit-color-border);
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}
.mobile-drawer-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--petit-color-border);
  padding-bottom: 0.75rem;
}
.mobile-drawer-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
}
.mobile-nav {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}
.mobile-nav a {
  display: flex;
  align-items: center;
  min-height: 44px;
  padding: 0 0.75rem;
  border-radius: var(--petit-radius-md);
  font-size: 0.95rem;
  font-weight: 500;
  color: var(--petit-color-foreground);
}
.mobile-nav a:hover,
.mobile-nav .is-current {
  background: var(--petit-color-surface-accent-soft);
  font-weight: 600;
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
  .header-inner {
    width: calc(100% - 48px);
    gap: 1rem;
  }
  .header-context {
    display: none;
  }
}
@media (max-width: 640px) {
  .header-inner {
    width: calc(100% - 32px);
    height: 64px;
  }
  .brand {
    font-size: 1.65rem;
  }
  .brand-icon {
    width: 34px;
    height: 34px;
  }
  .site-nav {
    display: none;
  }
  .header-actions {
    margin-left: auto;
  }
  .search-kbd {
    display: none;
  }
  .mobile-menu-button {
    display: inline-flex;
  }
}
</style>
