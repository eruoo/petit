<script setup lang="ts">
import { entityPathById, entityPathByName } from "~/generated/catalog-links";
import { ssrIngredientTags } from "~/generated/catalog-manifest";
import EntityDetailShell from "./EntityDetailShell.vue";
import QualityBadge from "./QualityBadge.vue";
import { recipeCategoryLabels } from "#shared/catalog/search";
import type { IngredientTag, RecipeEntity } from "#shared/catalog/schema";

const tagById = new Map<string, IngredientTag>(ssrIngredientTags.map((tag) => [tag.id, tag]));

const props = defineProps<{
  recipe: RecipeEntity;
  showFullPageLink?: boolean;
}>();

const qualityText: Record<"blue" | "purple" | "gold", string> = {
  blue: "需蓝色品质",
  purple: "需紫色品质",
  gold: "需金色品质",
};

function formatBuffLimit(buff: NonNullable<RecipeEntity["buff"]>): string | null {
  if (buff.durationSeconds !== null && buff.durationSeconds !== undefined) {
    return `${buff.durationSeconds} 秒`;
  }
  if (buff.uses !== null && buff.uses !== undefined) {
    return `${buff.uses} 次`;
  }
  return null;
}

function getSlotTag(ref: string | undefined): IngredientTag | undefined {
  return ref ? tagById.get(ref) : undefined;
}
</script>

<template>
  <EntityDetailShell
    :entity-id="props.recipe.id"
    :name="props.recipe.name"
    :icon="props.recipe.icon"
    :quality="props.recipe.quality"
    :version-status="props.recipe.versionStatus"
    :description="props.recipe.description"
    :tags="props.recipe.tags"
    :sources="props.recipe.sources"
    :full-page-path="props.showFullPageLink ? `/recipes/${props.recipe.slug}` : null"
  >
    <template #badges>
      <span class="category-chip">{{ recipeCategoryLabels[props.recipe.category] }}</span>
      <QualityBadge :quality="props.recipe.quality" />
    </template>

    <template #facts>
      <div class="fact-item">
        <dt>厨具</dt>
        <dd>{{ props.recipe.cookware ?? "待确认" }}</dd>
      </div>
      <div class="fact-item">
        <dt>恢复力气</dt>
        <dd>{{ props.recipe.energy !== null ? props.recipe.energy : "待确认" }}</dd>
      </div>
      <div class="fact-item">
        <dt>获取方式</dt>
        <dd>{{ props.recipe.acquisition ?? "烹饪" }}</dd>
      </div>
      <div v-if="props.recipe.regionTag" class="fact-item">
        <dt>风味区域</dt>
        <dd>{{ props.recipe.regionTag }}</dd>
      </div>
      <div v-if="props.recipe.neighborSource" class="fact-item">
        <dt>秘方友邻</dt>
        <dd>
          <NuxtLink
            v-if="entityPathByName[props.recipe.neighborSource]"
            :to="entityPathByName[props.recipe.neighborSource] ?? '/neighbors'"
            class="inline-entity-link"
          >
            {{ props.recipe.neighborSource }}
          </NuxtLink>
          <template v-else>{{ props.recipe.neighborSource }}</template>
        </dd>
      </div>
      <div v-if="props.recipe.dishTypes.length > 0" class="fact-item">
        <dt>对应词条</dt>
        <dd>{{ props.recipe.dishTypes.join(" / ") }}</dd>
      </div>
    </template>

    <section class="detail-section" aria-label="食材配方">
      <h3 class="section-title">食材槽位</h3>
      <ol v-if="props.recipe.ingredients.length > 0" class="slot-list">
        <li
          v-for="slot in props.recipe.ingredients"
          :key="slot.slot"
          class="slot-card"
          :data-quality="slot.minQuality ?? 'none'"
        >
          <div class="slot-head">
            <span class="slot-index">槽位 {{ slot.slot }}</span>
            <NuxtLink
              v-if="slot.kind === 'entity' && slot.ref && entityPathById[slot.ref]"
              :to="entityPathById[slot.ref] ?? '/flora'"
              class="slot-label inline-entity-link"
            >
              {{ slot.label }}
            </NuxtLink>
            <strong v-else class="slot-label">{{ slot.label }}</strong>
            <span v-if="slot.quantity > 1" class="slot-qty">×{{ slot.quantity }}</span>
            <span v-if="slot.minQuality" class="slot-quality">
              {{ qualityText[slot.minQuality] }}
            </span>
          </div>
          <p v-if="slot.kind === 'tag' && getSlotTag(slot.ref)" class="slot-hint">
            类别可替代：{{ getSlotTag(slot.ref)?.description }}（常见如：{{
              getSlotTag(slot.ref)?.exampleItems.join("、")
            }}）
          </p>
          <p v-else-if="slot.kind === 'any-of' && slot.options" class="slot-hint">
            任选其一：{{ slot.options.map((opt) => opt.label).join(" 或 ") }}
          </p>
        </li>
      </ol>
      <p v-else-if="props.recipe.category === 'miracle'" class="muted-note">
        奇迹盛宴为对应类型料理烹饪时概率产出，无固定食材槽位。
      </p>
      <p v-else class="muted-note">暂无食材槽位记录，欢迎在公测期间核验补充。</p>
    </section>

    <section class="detail-section" aria-label="特殊效果">
      <h3 class="section-title">特殊效果</h3>
      <div v-if="props.recipe.buff" class="buff-box">
        <div class="buff-main">
          <strong>{{ props.recipe.buff.name }}</strong>
          <span v-if="props.recipe.buff.tier" class="buff-tier">
            {{ props.recipe.buff.tier }} 阶
          </span>
          <span v-if="formatBuffLimit(props.recipe.buff)" class="buff-limit">
            {{ formatBuffLimit(props.recipe.buff) }}
          </span>
        </div>
        <p class="buff-raw">原文：{{ props.recipe.buff.raw }}</p>
      </div>
      <p v-else class="muted-note">无特殊效果或暂未收录。</p>
    </section>
  </EntityDetailShell>
</template>

<style scoped>
.slot-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}
.slot-card {
  padding: 0.75rem 0.9rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
}
.slot-card[data-quality="purple"] {
  border-color: #c8acd8;
  background: #f8f3fb;
}
.slot-card[data-quality="gold"] {
  border-color: #e4c17a;
  background: #fdf8eb;
}
.slot-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}
.slot-index {
  font-size: 0.75rem;
  color: var(--petit-color-foreground-muted);
}
.slot-label {
  font-size: 0.95rem;
  color: var(--petit-color-foreground);
}
.inline-entity-link {
  color: var(--petit-color-link);
  font-weight: 700;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.slot-qty {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-foreground-muted);
}
.slot-quality {
  margin-left: auto;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--petit-color-foreground-accent);
}
.slot-hint {
  margin: 0.35rem 0 0;
  font-size: 0.82rem;
  line-height: 1.5;
  color: var(--petit-color-foreground-muted);
}
.buff-box {
  padding: 0.85rem 1rem;
  border-radius: var(--petit-radius-md);
  background: var(--petit-color-surface-accent-soft);
  border: 1px solid color-mix(in srgb, var(--petit-color-border-selected) 35%, transparent);
}
.buff-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.95rem;
}
.buff-tier,
.buff-limit {
  font-size: 0.82rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  background: var(--petit-color-surface);
  font-weight: 600;
}
.buff-raw {
  margin: 0.35rem 0 0;
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
}
.muted-note {
  margin: 0;
  font-size: 0.875rem;
  color: var(--petit-color-foreground-muted);
}
</style>
