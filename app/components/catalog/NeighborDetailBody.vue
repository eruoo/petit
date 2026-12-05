<script setup lang="ts">
import { computed } from "vue";
import { entityLinkByName } from "~/generated/catalog-manifest";
import { useChecklist } from "~/composables/useChecklist";
import EntityIcon from "./EntityIcon.vue";
import EntityRelationsSection from "./EntityRelationsSection.vue";
import VersionBadge from "./VersionBadge.vue";
import type { NeighborEntity } from "#shared/catalog/schema";

const props = defineProps<{
  neighbor: NeighborEntity;
  showFullPageLink?: boolean;
}>();

const checklist = useChecklist();
const collected = computed(() => checklist.isChecked(props.neighbor.id));
</script>

<template>
  <div class="detail-body">
    <div class="detail-hero">
      <EntityIcon
        :icon-id="props.neighbor.icon"
        :name="props.neighbor.name"
        quality="blue"
        size="lg"
        eager
      />
      <div class="hero-meta">
        <div class="badge-row">
          <span v-if="props.neighbor.galaxy" class="category-chip">{{
            props.neighbor.galaxy
          }}</span>
          <span v-if="props.neighbor.debutSeason" class="season-chip">
            {{ props.neighbor.debutSeason }}
          </span>
          <VersionBadge :status="props.neighbor.versionStatus" />
        </div>
        <h2 class="detail-title">
          {{ props.neighbor.name }}
          <span v-if="props.neighbor.nickname" class="nickname"
            >（{{ props.neighbor.nickname }}）</span
          >
        </h2>
        <p v-if="props.neighbor.description" class="detail-desc">
          {{ props.neighbor.description }}
        </p>
        <div class="hero-actions">
          <button
            type="button"
            class="collect-button"
            :class="{ 'is-collected': collected }"
            :aria-pressed="collected"
            @click="checklist.toggle(props.neighbor.id)"
          >
            {{ collected ? "已结识 / 入住" : "标记已结识" }}
          </button>
          <NuxtLink
            v-if="props.showFullPageLink"
            :to="`/neighbors/${props.neighbor.slug}`"
            class="link-button"
          >
            打开独立页面
          </NuxtLink>
        </div>
      </div>
    </div>

    <dl class="facts-grid">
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
    </dl>

    <section class="detail-section" aria-label="送礼偏好">
      <h3 class="section-title">送礼偏好与标签</h3>

      <div v-if="props.neighbor.favoriteItems.length > 0" class="pref-block">
        <h4>偏爱物品</h4>
        <div class="pill-wrap">
          <template v-for="itemName in props.neighbor.favoriteItems" :key="itemName">
            <NuxtLink
              v-if="entityLinkByName[itemName]"
              :to="entityLinkByName[itemName]?.path ?? '/'"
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

    <EntityRelationsSection :entity-id="props.neighbor.id" />

    <section class="detail-section source-section" aria-label="资料来源">
      <h3 class="section-title">数据来源与核验</h3>
      <ul class="source-list">
        <li v-for="(src, idx) in props.neighbor.sources" :key="`${src.site}-${src.page}-${idx}`">
          <a :href="src.url" target="_blank" rel="noopener noreferrer">
            {{ src.site }} · {{ src.page }}
          </a>
          <span v-if="src.updatedAt">（更新：{{ src.updatedAt }}）</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.detail-body {
  display: flex;
  flex-direction: column;
  gap: 1.4rem;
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
  gap: 0.45rem;
}
.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}
.category-chip {
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: var(--petit-color-surface-accent-soft);
  color: var(--petit-color-foreground-accent);
}
.season-chip {
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.75rem;
  font-weight: 600;
  background: #dceaf0;
  color: #365f78;
}
.detail-title {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 700;
}
.nickname {
  font-size: 1rem;
  font-weight: 500;
  color: var(--petit-color-foreground-muted);
}
.detail-desc {
  margin: 0;
  font-size: 0.9rem;
  line-height: 1.6;
  color: var(--petit-color-foreground-muted);
}
.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  margin-top: 0.25rem;
}
.collect-button {
  min-height: 40px;
  padding: 0.45rem 1rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  font-size: 0.875rem;
  font-weight: 600;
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
}
.fact-item dd {
  margin: 0.15rem 0 0;
  font-size: 0.92rem;
  font-weight: 600;
}
.detail-section {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.section-title {
  margin: 0;
  font-size: 0.95rem;
  font-weight: 700;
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
.source-section {
  padding-top: 1rem;
  border-top: 1px solid var(--petit-color-border);
}
.source-list {
  margin: 0;
  padding-left: 1.1rem;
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
