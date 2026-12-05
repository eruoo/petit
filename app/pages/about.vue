<script setup lang="ts">
import { ref } from "vue";
import { useChecklist } from "~/composables/useChecklist";
import { useSiteSeo } from "~/composables/useSiteSeo";
import { aboutPageMetadata, siteMetadata } from "#shared/site";

useSiteSeo(aboutPageMetadata);

const checklist = useChecklist();
const importText = ref("");
const feedback = ref<string | null>(null);

async function copyBackup() {
  try {
    await navigator.clipboard.writeText(checklist.exportJson());
    feedback.value = "已复制本地收集记录 JSON 到剪贴板。";
  } catch {
    importText.value = checklist.exportJson();
    feedback.value = "剪贴板不可用，已在下方文本框展示导出内容，可手动复制保存。";
  }
}

function handleImport(mode: "merge" | "replace") {
  const res = checklist.importJson(importText.value, mode);
  if (res.ok) {
    feedback.value = `导入成功，当前已收集 ${res.count} 条记录${res.migratedCount > 0 ? `（自动迁移 ${res.migratedCount} 条旧 ID）` : ""}。`;
    importText.value = "";
  } else {
    feedback.value = res.error;
  }
}
</script>

<template>
  <main id="main-content" class="about-main">
    <header class="about-head">
      <h1>关于 Petit</h1>
      <p>
        Petit 是一个非官方的《星布谷地》（Petit
        Planet）公测资料手册，基于纯静态架构构建，旨在提供高速、可离线核验、无广告打扰的图鉴查询与本地收集进度追踪体验。
      </p>
    </header>

    <section class="about-section">
      <h2>版本核验标识说明</h2>
      <p>
        《星布谷地》于 2026 年 12 月 4
        日开启公测，社区资料库在开服初期会并存公测实装内容与测试期遗留记录。为保持透明，本站每条资料均带有明确的状态标识：
      </p>
      <ul>
        <li><strong>公测已核实</strong>：已依据公测实测或正式补丁核验确认的条目。</li>
        <li><strong>待公测核验</strong>：来自社区公开结构化资料基线，尚待公测逐项核对。</li>
        <li><strong>仅测试版</strong>：仅见于内测/终测资料，公测是否实装待确认。</li>
      </ul>
      <p class="note">
        三测时期的 115 道手抄图鉴版本已完整归档在仓库标签
        <code>archive/cbt3-recipes</code> 中，不再与公测数据混排。
      </p>
    </section>

    <section class="about-section">
      <h2>数据与图片来源</h2>
      <ul>
        <li>
          <strong>结构化图鉴与游戏资料</strong>：主要同步自玩家社区站点
          <a href="https://xbgdwiki.com/" target="_blank" rel="noopener noreferrer">
            星布谷地 Wiki（xbgdwiki.com）
          </a>
          及其公开维护页面，并辅以本地人工公测校准补丁。每条详情页底部均保留原始页面链接与更新时间。
        </li>
        <li>
          <strong>部分料理高清配图</strong>：优先复用本项目三测归档中保存的
          <a href="https://petitplanet.wiki/" target="_blank" rel="noopener noreferrer">
            Petit Planet Wiki
          </a>
          历史透明图标，经本地统一压缩为静态 WebP，不热链任何第三方图床。
        </li>
      </ul>
    </section>

    <section class="about-section">
      <h2>本地收集记录备份（仅存本机）</h2>
      <p>
        当前已勾选 <strong>{{ checklist.totalChecked }}</strong> 条图鉴记录，保存在当前浏览器的
        <code>localStorage</code>（键名 <code>petit.checklist.v1</code>），不会上传至任何服务器。
      </p>
      <div class="backup-actions">
        <button type="button" class="secondary-btn" @click="copyBackup">导出 / 复制 JSON</button>
        <button type="button" class="secondary-btn" @click="handleImport('merge')">合并导入</button>
        <button type="button" class="secondary-btn" @click="handleImport('replace')">
          覆盖导入
        </button>
      </div>
      <textarea
        v-model="importText"
        rows="4"
        class="backup-textarea"
        placeholder="粘贴导出的 petit.checklist.v1 JSON 内容后点击导入…"
        aria-label="收集记录 JSON 备份"
      />
      <p v-if="feedback" class="feedback-msg" role="status">{{ feedback }}</p>
    </section>

    <section class="about-section">
      <h2>版权与免责声明</h2>
      <p>
        《星布谷地》（Petit
        Planet）游戏名称、美术素材、角色与文案等相关权利归属米哈游（HoYoverse）及其原权利方所有；社区资料文本版权归各社区贡献者所有。本站为非盈利、非官方玩家工具站，<strong>不宣称已获得官方或任何资料站的正式授权</strong>。如涉及权利异议或内容纠错，请通过
        <a :href="siteMetadata.repositoryUrl" target="_blank" rel="noopener noreferrer">
          GitHub 仓库
        </a>
        提交反馈，我们将在核实后及时处理或下架。
      </p>
    </section>

    <div class="about-back">
      <NuxtLink to="/" class="back-link">← 返回首页</NuxtLink>
    </div>
  </main>
</template>

<style scoped>
.about-main {
  width: min(820px, calc(100% - 48px));
  margin: 0 auto;
  padding: 2.5rem 0 4rem;
  display: flex;
  flex-direction: column;
  gap: 2rem;
}
.about-head h1 {
  margin: 0 0 0.75rem;
  font-size: 1.9rem;
  font-weight: 800;
}
.about-head p {
  margin: 0;
  font-size: 0.98rem;
  line-height: 1.7;
  color: var(--petit-color-foreground-muted);
}
.about-section {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--petit-color-border);
}
.about-section h2 {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
}
.about-section p,
.about-section li {
  margin: 0;
  font-size: 0.92rem;
  line-height: 1.7;
  color: var(--petit-color-foreground);
}
.about-section ul {
  margin: 0;
  padding-left: 1.25rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}
.about-section a {
  color: var(--petit-color-link);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.note {
  color: var(--petit-color-foreground-muted);
  font-size: 0.85rem;
}
.backup-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem;
}
.secondary-btn {
  min-height: 38px;
  padding: 0 0.9rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border-strong);
  background: var(--petit-color-surface);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-foreground);
}
.secondary-btn:hover {
  background: var(--petit-color-surface-hover);
}
.backup-textarea {
  width: 100%;
  padding: 0.75rem;
  border-radius: var(--petit-radius-md);
  border: 1px solid var(--petit-color-border);
  background: var(--petit-color-surface);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.82rem;
  color: var(--petit-color-foreground);
}
.feedback-msg {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--petit-color-foreground-accent);
}
.back-link {
  color: var(--petit-color-link);
  font-weight: 600;
}
</style>
