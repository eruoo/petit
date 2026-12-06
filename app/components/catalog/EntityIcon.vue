<script setup lang="ts">
import { computed, ref, watch } from "vue";
import { useCatalogMedia } from "~/composables/useCatalogMedia";
import type { EntityQuality } from "#shared/catalog/schema";

const props = withDefaults(
  defineProps<{
    iconId: string | null;
    name: string;
    quality?: EntityQuality | null;
    size?: "sm" | "md" | "lg";
    eager?: boolean;
    decorative?: boolean;
  }>(),
  {
    quality: null,
    size: "md",
    eager: false,
    decorative: false,
  },
);

const { resolveIconUrl } = useCatalogMedia();
const src = computed(() => resolveIconUrl(props.iconId));
const failed = ref(false);

watch(src, () => {
  failed.value = false;
});
</script>

<template>
  <div
    class="entity-icon"
    :data-size="props.size"
    :data-quality="props.quality ?? 'unknown'"
    :aria-hidden="props.decorative ? 'true' : undefined"
  >
    <img
      v-if="src && !failed"
      :src="src"
      :alt="props.decorative ? '' : props.name"
      :loading="props.eager ? 'eager' : 'lazy'"
      decoding="async"
      @error="failed = true"
    />
    <span v-else class="fallback-glyph" aria-hidden="true">{{ props.name.slice(0, 1) }}</span>
  </div>
</template>

<style scoped>
.entity-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  border-radius: var(--petit-radius-md);
  background: var(--petit-color-surface-band);
  overflow: hidden;
  padding: 0.35rem;
}
.entity-icon[data-quality="white"] {
  background: #f1efe9;
}
.entity-icon[data-quality="green"] {
  background: #e3f1e6;
}
.entity-icon[data-quality="blue"] {
  background: #dceaf0;
}
.entity-icon[data-quality="purple"] {
  background: #e8dcf0;
}
.entity-icon[data-quality="gold"] {
  background: #f5dfb8;
}
.entity-icon[data-size="sm"] {
  width: 48px;
  height: 48px;
}
.entity-icon[data-size="md"] {
  width: 84px;
  height: 84px;
}
.entity-icon[data-size="lg"] {
  width: 112px;
  height: 112px;
}
.entity-icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
}
.fallback-glyph {
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--petit-color-foreground-muted);
}
</style>
