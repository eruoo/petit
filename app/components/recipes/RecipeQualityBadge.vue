<script setup lang="ts">
import { recipeQualityLabel } from "#shared/recipes/qualities";
import type { RecipeQuality } from "../../../shared/recipes/qualities";

defineProps<{ quality?: RecipeQuality }>();
</script>

<template>
  <span
    class="quality-badge dish-quality"
    :data-quality="quality && quality.status !== 'unknown' ? quality.color : 'unknown'"
    >{{ recipeQualityLabel(quality) }}</span
  >
</template>

<style scoped>
.quality-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  color: var(--dish-quality-foreground, var(--petit-color-foreground-muted));
  font-size: 0.75rem;
  line-height: 1.5;
}
.quality-badge::before {
  content: "";
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
  flex-shrink: 0;
}
</style>
