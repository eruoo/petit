<script setup lang="ts">
import type { EntityQuality } from "#shared/catalog/schema";

const props = defineProps<{
  quality: EntityQuality | null;
}>();

const labels: Record<EntityQuality, string> = {
  white: "白色品质",
  green: "绿色品质",
  blue: "蓝色品质",
  purple: "紫色品质",
  gold: "金色品质",
};
</script>

<template>
  <span v-if="props.quality" class="quality-badge" :data-quality="props.quality">
    {{ labels[props.quality] }}
  </span>
  <span v-else class="quality-badge" data-quality="unknown">品质待确认</span>
</template>

<style scoped>
.quality-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}
.quality-badge[data-quality="white"] {
  background: #eceae4;
  color: #5c574d;
}
.quality-badge[data-quality="green"] {
  background: #dfeee2;
  color: #2f6b3f;
}
.quality-badge[data-quality="blue"] {
  background: #dceaf0;
  color: #365f78;
}
.quality-badge[data-quality="purple"] {
  background: #e8dcf0;
  color: #704985;
}
.quality-badge[data-quality="gold"] {
  background: #f5dfb8;
  color: #805719;
}
.quality-badge[data-quality="unknown"] {
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
</style>
