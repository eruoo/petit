<script setup lang="ts">
import AboutSources from "./AboutSources.vue";
</script>

<template>
  <main id="main-content" class="about-main" tabindex="-1">
    <header class="about-heading">
      <h1>关于 Petit</h1>
      <p class="about-intro">
        一个非官方的《星布谷地》资料站，方便玩家查阅游戏信息。目前提供菜谱速查。
      </p>
    </header>
    <AboutSources />
    <section class="copyright-note" aria-labelledby="copyright-heading">
      <h2 id="copyright-heading">版权说明</h2>
      <p>
        本站仅供玩家查阅交流，图片和资料版权归原作者及相关权利人所有。
        无意侵犯任何权益，如有侵权，请告知，我们将及时核实并删除或调整。
      </p>
    </section>
    <NuxtLink to="/" class="back-to-home">返回首页 →</NuxtLink>
  </main>
</template>

<style scoped>
.about-main {
  max-width: 880px;
  margin: 0 auto;
  padding: 3rem 48px;
}
.about-heading {
  margin-bottom: 2.5rem;
}
.about-heading h1 {
  color: var(--petit-color-foreground);
  font-size: clamp(1.75rem, 3vw, 2.25rem);
  font-weight: 700;
  letter-spacing: -0.04em;
  line-height: 1.3;
}
.about-intro {
  margin-top: 0.75rem;
  font-size: 1rem;
  line-height: 1.75;
}
.copyright-note {
  margin-top: 2.5rem;
}
.copyright-note h2 {
  font-size: 1.125rem;
  font-weight: 700;
  color: var(--petit-color-foreground);
}
.copyright-note p {
  margin-top: 0.75rem;
  font-size: 0.875rem;
  line-height: 1.8;
  color: var(--petit-color-foreground-muted);
}
.back-to-home {
  display: inline-block;
  margin-top: 2rem;
  padding: 0.5rem 0;
  color: var(--petit-color-link);
  font-size: 0.875rem;
  text-decoration: underline;
  text-underline-offset: 4px;
}
@media (max-width: 600px) {
  .about-main {
    padding: 2rem 24px;
  }
}
</style>
