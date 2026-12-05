import { ref, shallowRef, watch, type ComputedRef, type Ref } from "vue";

export function useQueryEntityDrawer<T extends { slug: string }>(options: {
  basePath: string;
  allItems: ComputedRef<readonly T[]>;
  hydrated: Ref<boolean>;
  buildFilterQuery: (itemSlug?: string | null) => Record<string, string>;
}) {
  const route = useRoute();
  const router = useRouter();

  const activeEntity = shallowRef<T | null>(null);
  const drawerOpen = ref(false);

  function syncDrawerFromQuery() {
    const slug = typeof route.query.item === "string" ? route.query.item.trim() : "";
    if (!slug) {
      if (drawerOpen.value) {
        drawerOpen.value = false;
        activeEntity.value = null;
      }
      return;
    }
    const found = options.allItems.value.find((item) => item.slug === slug);
    if (found) {
      activeEntity.value = found;
      drawerOpen.value = true;
    }
  }

  watch([() => route.query.item, options.allItems], () => {
    if (!options.hydrated.value) return;
    syncDrawerFromQuery();
  });

  function openDrawer(item: T, event: MouseEvent) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
      return;
    }
    event.preventDefault();
    activeEntity.value = item;
    drawerOpen.value = true;
    void router.replace({ path: options.basePath, query: options.buildFilterQuery(item.slug) });
  }

  function handleDrawerClosed() {
    activeEntity.value = null;
    if (typeof route.query.item === "string") {
      void router.replace({ path: options.basePath, query: options.buildFilterQuery(null) });
    }
  }

  return {
    activeEntity,
    drawerOpen,
    syncDrawerFromQuery,
    openDrawer,
    handleDrawerClosed,
  };
}
