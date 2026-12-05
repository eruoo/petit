<script setup lang="ts">
import type { VersionStatus } from "#shared/catalog/schema";

const props = defineProps<{
  status: VersionStatus;
}>();

const labels: Record<VersionStatus, string> = {
  "ob-verified": "公测已核实",
  "ob-unverified": "待公测核验",
  "cbt-only": "仅测试版",
};

const hints: Record<VersionStatus, string> = {
  "ob-verified": "已按公测版本实测或核验确认",
  "ob-unverified": "来自社区资料基线，尚待公测实测核验",
  "cbt-only": "仅见于测试版资料，公测是否实装待确认",
};
</script>

<template>
  <span class="version-badge" :data-status="props.status" :title="hints[props.status]">
    {{ labels[props.status] }}
  </span>
</template>

<style scoped>
.version-badge {
  display: inline-flex;
  align-items: center;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
}
.version-badge[data-status="ob-verified"] {
  background: color-mix(in srgb, var(--petit-color-success) 16%, transparent);
  color: var(--petit-color-success);
}
.version-badge[data-status="ob-unverified"] {
  background: color-mix(in srgb, var(--petit-color-warning) 18%, transparent);
  color: #8a5a00;
}
.version-badge[data-status="cbt-only"] {
  background: color-mix(in srgb, var(--petit-color-border-strong) 18%, transparent);
  color: var(--petit-color-foreground-muted);
}
</style>
