<script setup lang="ts">
import { entityPathByName } from "~/generated/catalog-links";
import EntityDetailShell from "./EntityDetailShell.vue";
import type { NeighborEntity } from "#shared/catalog/schema";

const props = defineProps<{
  neighbor: NeighborEntity;
  showFullPageLink?: boolean;
}>();
</script>

<template>
  <EntityDetailShell
    :entity-id="props.neighbor.id"
    :name="props.neighbor.name"
    :icon="props.neighbor.icon"
    quality="blue"
    :version-status="props.neighbor.versionStatus"
    :description="props.neighbor.description"
    :sources="props.neighbor.sources"
    :full-page-path="props.showFullPageLink ? `/neighbors/${props.neighbor.slug}` : null"
    collected-label="已结识 / 入住"
    uncollected-label="标记已结识"
  >
    <template #badges>
      <span v-if="props.neighbor.galaxy" class="category-chip">{{ props.neighbor.galaxy }}</span>
      <span v-if="props.neighbor.debutSeason" class="season-chip">
        {{ props.neighbor.debutSeason }}
      </span>
    </template>

    <template #title-extra>
      <span v-if="props.neighbor.nickname" class="nickname">（{{ props.neighbor.nickname }}）</span>
    </template>

    <template #facts>
      <div v-if="props.neighbor.role" class="fact-item">
        <dt>身份</dt>
        <dd>{{ props.neighbor.role }}</dd>
      </div>
      <div v-if="props.neighbor.birthday" class="fact-item">
        <dt>生日</dt>
        <dd>{{ props.neighbor.birthday }}</dd>
      </div>
      <div v-if="props.neighbor.home" class="fact-item">
        <dt>住所</dt>
        <dd>{{ props.neighbor.home }}</dd>
      </div>
      <div v-if="props.neighbor.planet" class="fact-item">
        <dt>原生星球</dt>
        <dd>{{ props.neighbor.planet }}</dd>
      </div>
    </template>

    <section class="detail-section" aria-label="送礼偏好">
      <h3 class="section-title">送礼偏好与标签</h3>

      <div v-if="props.neighbor.favoriteItems.length > 0" class="pref-block">
        <h4>偏爱物品</h4>
        <div class="pill-wrap">
          <template v-for="itemName in props.neighbor.favoriteItems" :key="itemName">
            <NuxtLink
              v-if="entityPathByName[itemName]"
              :to="entityPathByName[itemName] ?? '/'"
              class="gift-link"
            >
              {{ itemName }}
            </NuxtLink>
            <span v-else class="gift-static">{{ itemName }}</span>
          </template>
        </div>
      </div>

      <div v-if="props.neighbor.likedTags.length > 0" class="pref-block">
        <h4>好感标签</h4>
        <div class="pill-wrap">
          <span v-for="t in props.neighbor.likedTags" :key="t" class="tag-like">{{ t }}</span>
        </div>
      </div>

      <div v-if="props.neighbor.dislikedTags.length > 0" class="pref-block">
        <h4>反感标签</h4>
        <div class="pill-wrap">
          <span v-for="t in props.neighbor.dislikedTags" :key="t" class="tag-dislike">{{ t }}</span>
        </div>
      </div>

      <p v-if="props.neighbor.giftHint" class="hint-text">
        送礼提示：{{ props.neighbor.giftHint }}
      </p>
    </section>

    <section
      v-if="props.neighbor.hobbies.length > 0 || props.neighbor.talents.length > 0"
      class="detail-section"
      aria-label="喜好与专长"
    >
      <h3 class="section-title">喜好与专长</h3>
      <p v-if="props.neighbor.hobbies.length > 0" class="meta-line">
        <strong>爱好：</strong>{{ props.neighbor.hobbies.join("、") }}
      </p>
      <p v-if="props.neighbor.talents.length > 0" class="meta-line">
        <strong>擅长：</strong>{{ props.neighbor.talents.join("、") }}
      </p>
    </section>
  </EntityDetailShell>
</template>

<style scoped>
.season-chip {
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: #dceaf0;
  color: #365f78;
}
.nickname {
  font-size: 1rem;
  font-weight: 500;
  color: var(--petit-color-foreground-muted);
}
.pref-block {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}
.pref-block h4 {
  margin: 0;
  font-size: 0.8rem;
  color: var(--petit-color-foreground-muted);
}
.pill-wrap {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.gift-link {
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  border: 1px solid var(--petit-color-border-selected);
  background: var(--petit-color-surface-accent-soft);
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--petit-color-link);
}
.gift-static {
  padding: 0.25rem 0.65rem;
  border-radius: 999px;
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-size: 0.82rem;
  font-weight: 500;
}
.tag-like {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  background: #dfeee2;
  color: #2f6b3f;
  font-weight: 600;
}
.tag-dislike {
  padding: 0.2rem 0.6rem;
  border-radius: 999px;
  font-size: 0.8rem;
  background: #f5e2e0;
  color: #8f352d;
  font-weight: 600;
}
.hint-text,
.meta-line {
  margin: 0;
  font-size: 0.88rem;
  line-height: 1.6;
}
</style>
