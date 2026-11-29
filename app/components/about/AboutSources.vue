<script setup lang="ts">
import { currentRecipeSources } from "#shared/recipes/current";
import wikiArchive from "../../../docs/references/recipes/wiki-dish-icons-2026-09-26.json";
import taptapArchive from "../../../docs/references/recipes/taptap-recipe-guides-2026-09-26.json";
import miracleCandidates from "../../../docs/references/recipes/wiki-dish-icons-2026-11-01.json";
import { getRecipeSourceImageUrl } from "../../utils/recipe-sources";
import RecipeIcon from "../recipes/RecipeIcon.vue";
import GuideImageGallery from "./GuideImageGallery.vue";

const guides = currentRecipeSources.map((source) => ({
  source,
  imageUrl: getRecipeSourceImageUrl(source),
}));
const guideCreators = guides.map(({ source }) => source.creator).join("、");
// 奇迹盛宴配图以 TapTap 收集攻略核对中文菜名；作者与原帖读取同一份候选清单。
const miracleGuides = miracleCandidates.recipes.flatMap((recipe) =>
  recipe.evidence.guide?.sheet?.startsWith("miracle-") ? [recipe.evidence.guide] : [],
);
// 清单保存 TapTap 账号名；致谢按作者在攻略图上的署名“@猫冲冲”显示。
const creditNames: Record<string, string> = { 猫冲冲佛系摸鱼: "猫冲冲" };
const taptapAuthors = [
  ...new Set([
    ...taptapArchive.files.map((file) => file.author),
    ...miracleGuides.map((guide) => guide.author),
  ]),
]
  .map((author) => `「${creditNames[author] ?? author}」`)
  .join("、");
const taptapPosts = [
  ...new Map([
    ...taptapArchive.files.map(
      (file) => [file.postUrl, { url: file.postUrl, title: `${file.guideSection}篇` }] as const,
    ),
    ...miracleGuides.map(
      (guide) => [guide.postUrl, { url: guide.postUrl, title: "奇迹盛宴篇" }] as const,
    ),
  ]).values(),
];
</script>

<template>
  <div class="about-sources">
    <section aria-labelledby="sources-heading">
      <h2 id="sources-heading">菜谱资料来源</h2>
      <p>菜谱资料参考了 {{ guideCreators }} 的菜谱图鉴，以及用户提供的游戏截图与文字资料。</p>
      <div class="source-links">
        <a href="https://space.bilibili.com/203145268" target="_blank" rel="noopener noreferrer">
          小铭同学的 B 站主页<RecipeIcon name="external" />
        </a>
      </div>
      <GuideImageGallery :guides="guides" />
    </section>
    <section aria-labelledby="image-sources-heading">
      <h2 id="image-sources-heading">菜品图片来源</h2>
      <p>
        菜品配图来自 Petit Planet Wiki，并参考 TapTap 作者{{
          taptapAuthors
        }}的菜谱攻略核对中文菜名。
      </p>
      <div class="source-links">
        <a :href="wikiArchive.wikiCatalogUrl" target="_blank" rel="noopener noreferrer">
          Wiki 菜品图标目录<RecipeIcon name="external" />
        </a>
        <a
          v-for="post in taptapPosts"
          :key="post.url"
          :href="post.url"
          target="_blank"
          rel="noopener noreferrer"
        >
          TapTap {{ post.title }}<RecipeIcon name="external" />
        </a>
      </div>
    </section>
    <section aria-labelledby="thanks-heading">
      <h2 id="thanks-heading">特别致谢</h2>
      <p>
        感谢 {{ guideCreators }}制作菜谱图鉴，用户补充游戏截图，Petit Planet Wiki
        社区整理菜品图标，以及 TapTap 作者{{ taptapAuthors }}分享攻略。
      </p>
    </section>
  </div>
</template>

<style scoped>
.about-sources > section + section {
  margin-top: 2.5rem;
}
.about-sources h2 {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--petit-color-foreground);
}
.about-sources p {
  margin-top: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.8;
}
.source-links {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1.25rem;
  margin-top: 0.75rem;
}
.source-links a {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  padding: 0.25rem 0;
  color: var(--petit-color-link);
  font-size: 0.875rem;
  text-decoration: underline;
  text-underline-offset: 4px;
}
.source-links svg {
  width: 14px;
  height: 14px;
  flex-shrink: 0;
}
</style>
