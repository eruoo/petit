<script setup lang="ts">
import { computed } from "vue";
import { entityLinkById, entityLinkByName } from "~/generated/catalog-links";
import { ssrIngredientTags } from "~/generated/catalog-manifest";
import { useChecklist } from "~/composables/useChecklist";
import EntityIcon from "./EntityIcon.vue";
import EntityRelationsSection from "./EntityRelationsSection.vue";
import QualityBadge from "./QualityBadge.vue";
import VersionBadge from "./VersionBadge.vue";
import { recipeCategoryLabels } from "#shared/catalog/search";
import type { IngredientTag, RecipeEntity } from "#shared/catalog/schema";

const props = defineProps<{
  recipe: RecipeEntity;
  showFullPageLink?: boolean;
}>();

const checklist = useChecklist();
const collected = computed(() => checklist.isChecked(props.recipe.id));

const tagById = computed(() => {
  const map = new Map<string, IngredientTag>();
  for (const tag of ssrIngredientTags) {
    map.set(tag.id, tag);
  }
  return map;
});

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
  return ref ? tagById.value.get(ref) : undefined;
}
</script>

<template>
  <div class="detail-body">
    <div class="detail-hero">
      <EntityIcon
        :icon-id="props.recipe.icon"
        :name="props.recipe.name"
        :quality="props.recipe.quality"
        size="lg"
        eager
      />
      <div class="hero-meta">
        <div class="badge-row">
          <span class="category-chip">{{ recipeCategoryLabels[props.recipe.category] }}</span>
          <QualityBadge :quality="props.recipe.quality" />
          <VersionBadge :status="props.recipe.versionStatus" />
        </div>
        <h2 class="detail-title">{{ props.recipe.name }}</h2>
        <p v-if="props.recipe.description" class="detail-desc">{{ props.recipe.description }}</p>
        <div class="hero-actions">
          <button
            type="button"
            class="collect-button"
            :class="{ 'is-collected': collected }"
            :aria-pressed="collected"
            @click="checklist.toggle(props.recipe.id)"
          >
            {{ collected ? "已收集" : "标记已收集" }}
          </button>
          <NuxtLink
            v-if="props.showFullPageLink"
            :to="`/recipes/${props.recipe.slug}`"
            class="link-button"
          >
            打开独立页面
          </NuxtLink>
        </div>
      </div>
    </div>

    <dl class="facts-grid">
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
            v-if="entityLinkByName[props.recipe.neighborSource]"
            :to="entityLinkByName[props.recipe.neighborSource]?.path ?? '/neighbors'"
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
    </dl>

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
              v-if="slot.kind === 'entity' && slot.ref && entityLinkById[slot.ref]"
              :to="entityLinkById[slot.ref]?.path ?? '/flora'"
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
      <p v-else class="muted-note">当前资料暂未收录具体食材槽位，待公测补充核验。</p>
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

    <section v-if="props.recipe.tags.length > 0" class="detail-section" aria-label="标签">
      <h3 class="section-title">标签</h3>
      <div class="tag-list">
        <span v-for="tag in props.recipe.tags" :key="tag" class="tag-pill">{{ tag }}</span>
      </div>
    </section>

    <EntityRelationsSection :entity-id="props.recipe.id" />

    <section class="detail-section source-section" aria-label="资料来源">
      <h3 class="section-title">数据来源与核验</h3>
      <ul class="source-list">
        <li v-for="(src, idx) in props.recipe.sources" :key="`${src.site}-${src.page}-${idx}`">
          <a :href="src.url" target="_blank" rel="noopener noreferrer">
            {{ src.site }} · {{ src.page }}
          </a>
          <span v-if="src.updatedAt" class="source-meta">（更新：{{ src.updatedAt }}）</span>
          <span v-if="src.note" class="source-note"> — {{ src.note }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 1.5rem;
}
.detail-hero {
  display: flex;
  gap: 1.25rem;
  align-items: flex-start;
}
.hero-meta {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}
.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
}
.category-chip {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
.detail-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.25;
  color: var(--petit-color-foreground-heading);
}
.detail-desc {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.6;
  color: var(--petit-color-foreground-muted);
}
.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  margin-top: 0.25rem;
}
.collect-button {
  min-height: 40px;
  padding: 0.45rem 1rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  color: var(--petit-color-foreground);
  font-size: 0.875rem;
  font-weight: 600;
  transition:
    background 0.15s ease,
    border-color 0.15s ease;
}
.collect-button:hover {
  background: var(--petit-color-surface-hover);
}
.collect-button.is-collected {
  background: var(--petit-color-primary);
  border-color: var(--petit-color-border-selected);
  color: var(--petit-color-on-primary);
}
.link-button {
  display: inline-flex;
  align-items: center;
  min-height: 40px;
  padding: 0.45rem 0.9rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--petit-color-link);
}
.link-button:hover {
  background: var(--petit-color-surface-hover);
}
.facts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 0.75rem;
  margin: 0;
  padding: 1rem;
  border-radius: var(--petit-radius-md);
  background: var(--petit-color-surface-band);
}
.fact-item dt {
  font-size: 0.75rem;
  color: var(--petit-color-foreground-muted);
  margin-bottom: 0.2rem;
}
.fact-item dd {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--petit-color-foreground);
}
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}
.section-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--petit-color-foreground-heading);
}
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
.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.tag-pill {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.78rem;
  background: var(--petit-color-surface-band);
  color: var(--petit-color-foreground-muted);
}
.source-section {
  padding-top: 1rem;
  border-top: 1px solid var(--petit-color-border);
}
.source-list {
  margin: 0;
  padding-left: 1.1rem;
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.82rem;
  color: var(--petit-color-foreground-muted);
}
.source-list a {
  color: var(--petit-color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
}
@media (max-width: 600px) {
  .detail-hero {
    flex-direction: column;
  }
}
</style>
