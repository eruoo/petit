import { onMounted, onUnmounted, ref, shallowRef } from "vue";

export function usePathEntityDrawer<T extends { slug: string }>(basePath: string) {
  const activeEntity = shallowRef<T | null>(null);
  const drawerOpen = ref(false);
  const savedListUrl = ref<string | null>(null);

  function openDrawer(item: T, event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    savedListUrl.value = `${window.location.pathname}${window.location.search}`;
    activeEntity.value = item;
    drawerOpen.value = true;
    window.history.pushState({ petitDrawer: item.slug }, "", `${basePath}/${item.slug}`);
  }

  function handleDrawerClosed() {
    activeEntity.value = null;
    if (import.meta.client && savedListUrl.value && window.location.pathname !== basePath) {
      window.history.replaceState(null, "", savedListUrl.value);
    }
    savedListUrl.value = null;
  }

  function handlePopState() {
    if (drawerOpen.value && window.location.pathname === basePath) {
      drawerOpen.value = false;
      activeEntity.value = null;
      savedListUrl.value = null;
    }
  }

  onMounted(() => {
    window.addEventListener("popstate", handlePopState);
  });

  onUnmounted(() => {
    if (import.meta.client) {
      window.removeEventListener("popstate", handlePopState);
    }
  });

  return {
    activeEntity,
    drawerOpen,
    openDrawer,
    handleDrawerClosed,
  };
}
