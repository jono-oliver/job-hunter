<script setup lang="ts">
import type { WorkMode } from '@job-hunter/shared'

defineProps<{ mode: WorkMode }>()

const styles: Record<WorkMode, { label: string; color: string; bg: string }> = {
  remote: { label: 'Remote', color: 'var(--good)', bg: 'var(--good-soft)' },
  hybrid: { label: 'Hybrid', color: 'var(--info)', bg: 'var(--info-soft)' },
  onsite: { label: 'On-site', color: 'var(--text-muted)', bg: 'var(--surface-2)' },
  unknown: { label: '', color: '', bg: '' },
}
</script>

<template>
  <span
    v-if="mode !== 'unknown'"
    class="inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium"
    :style="{ color: styles[mode].color, background: styles[mode].bg }"
  >
    <span class="size-1 rounded-full" :style="{ background: styles[mode].color }" />
    {{ styles[mode].label }}
  </span>
</template>
