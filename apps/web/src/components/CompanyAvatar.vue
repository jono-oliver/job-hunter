<script setup lang="ts">
import { computed } from 'vue'
import { companyHue, initials } from '../lib/visual'

const props = withDefaults(defineProps<{ name: string; size?: number }>(), { size: 36 })
const hue = computed(() => companyHue(props.name))
</script>

<template>
  <span
    class="inline-grid shrink-0 place-items-center rounded-[28%] font-display font-semibold select-none"
    :style="{
      width: `${size}px`,
      height: `${size}px`,
      fontSize: `${Math.round(size * 0.36)}px`,
      color: `oklch(var(--avatar-l) 0.13 ${hue})`,
      background: `linear-gradient(140deg, oklch(55% 0.13 ${hue} / 0.22), oklch(55% 0.13 ${hue} / 0.08))`,
      boxShadow: `inset 0 0 0 1px oklch(65% 0.13 ${hue} / 0.25)`,
    }"
    aria-hidden="true"
  >
    {{ initials(name) }}
  </span>
</template>
