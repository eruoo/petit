<script setup lang="ts">
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogOverlay,
  DialogPortal,
  DialogRoot,
  DialogTitle,
} from "reka-ui";
import CreatureDetailBody from "./CreatureDetailBody.vue";
import FloraDetailBody from "./FloraDetailBody.vue";
import FurnitureDetailBody from "./FurnitureDetailBody.vue";
import NeighborDetailBody from "./NeighborDetailBody.vue";
import OutfitDetailBody from "./OutfitDetailBody.vue";
import RecipeDetailBody from "./RecipeDetailBody.vue";
import type { CatalogEntity } from "#shared/catalog/schema";

const props = defineProps<{
  open: boolean;
  entity: CatalogEntity | null;
}>();

const emit = defineEmits<{
  "update:open": [value: boolean];
  closed: [];
}>();

function handleOpenChange(next: boolean) {
  emit("update:open", next);
  if (!next) {
    emit("closed");
  }
}
</script>

<template>
  <DialogRoot :open="props.open" @update:open="handleOpenChange">
    <DialogPortal>
      <DialogOverlay class="drawer-overlay" />
      <DialogContent class="drawer-content" aria-describedby="drawer-desc">
        <div class="drawer-header">
          <DialogTitle class="drawer-title">
            {{ props.entity?.name ?? "图鉴详情" }}
          </DialogTitle>
          <DialogDescription id="drawer-desc" class="sr-only">
            查看当前图鉴条目的详细属性、关联实体与数据来源。
          </DialogDescription>
          <DialogClose class="icon-button drawer-close" aria-label="关闭详情">
            <span aria-hidden="true">✕</span>
          </DialogClose>
        </div>
        <div class="drawer-scroll">
          <RecipeDetailBody
            v-if="props.entity?.domain === 'recipes'"
            :recipe="props.entity"
            show-full-page-link
          />
          <CreatureDetailBody
            v-else-if="props.entity?.domain === 'creatures'"
            :creature="props.entity"
            show-full-page-link
          />
          <FloraDetailBody
            v-else-if="props.entity?.domain === 'flora'"
            :flora="props.entity"
            show-full-page-link
          />
          <NeighborDetailBody
            v-else-if="props.entity?.domain === 'neighbors'"
            :neighbor="props.entity"
            show-full-page-link
          />
          <FurnitureDetailBody
            v-else-if="props.entity?.domain === 'furniture'"
            :furniture="props.entity"
          />
          <OutfitDetailBody v-else-if="props.entity?.domain === 'outfits'" :outfit="props.entity" />
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>

<style scoped>
.drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: var(--petit-color-scrim);
}
.drawer-content {
  position: fixed;
  z-index: 61;
  top: 0;
  right: 0;
  bottom: 0;
  width: min(580px, 100vw);
  display: flex;
  flex-direction: column;
  background: var(--petit-color-background);
  border-left: 1px solid var(--petit-color-border);
  box-shadow: -8px 0 32px rgba(42, 30, 16, 0.14);
}
.drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--petit-color-border);
}
.drawer-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--petit-color-foreground-muted);
}
.drawer-close {
  color: var(--petit-color-foreground);
  font-size: 1rem;
}
.drawer-scroll {
  flex: 1;
  overflow-y: auto;
  padding: 1.25rem;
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
