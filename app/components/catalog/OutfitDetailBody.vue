<script setup lang="ts">
import EntityDetailShell from "./EntityDetailShell.vue";
import type { OutfitEntity } from "#shared/catalog/schema";

const props = defineProps<{
  outfit: OutfitEntity;
}>();
</script>

<template>
  <EntityDetailShell
    :entity-id="props.outfit.id"
    :name="props.outfit.name"
    :icon="props.outfit.icon"
    :quality="props.outfit.quality"
    :version-status="props.outfit.versionStatus"
    :description="props.outfit.description"
    :tags="props.outfit.tags"
    :sources="props.outfit.sources"
  >
    <template #badges>
      <span v-if="props.outfit.outfitCategory" class="category-chip">
        {{ props.outfit.outfitCategory }}
      </span>
      <span v-if="props.outfit.setName" class="set-chip"> {{ props.outfit.setName }}套装 </span>
    </template>

    <template #facts>
      <div v-if="props.outfit.outfitCategory" class="fact-item">
        <dt>服饰分类</dt>
        <dd>{{ props.outfit.outfitCategory }}</dd>
      </div>
      <div v-if="props.outfit.setName" class="fact-item">
        <dt>所属套装</dt>
        <dd>{{ props.outfit.setName }}</dd>
      </div>
      <div v-if="props.outfit.styles.length > 0" class="fact-item">
        <dt>风格</dt>
        <dd>{{ props.outfit.styles.join("、") }}</dd>
      </div>
      <div v-if="props.outfit.colors.length > 0" class="fact-item">
        <dt>配色</dt>
        <dd>{{ props.outfit.colors.join("、") }}</dd>
      </div>
      <div v-if="props.outfit.materials.length > 0" class="fact-item">
        <dt>材质</dt>
        <dd>{{ props.outfit.materials.join("、") }}</dd>
      </div>
      <div v-if="props.outfit.acquisition" class="fact-item">
        <dt>获取方式</dt>
        <dd>{{ props.outfit.acquisition }}</dd>
      </div>
    </template>
  </EntityDetailShell>
</template>
