<script setup lang="ts">
import { computed } from 'vue'
import { scoreTier } from '../lib/visual'

const props = withDefaults(defineProps<{ score: number; size?: number; stroke?: number }>(), { size: 36, stroke: 3 })

const r = computed(() => (props.size - props.stroke) / 2)
const circumference = computed(() => 2 * Math.PI * r.value)
const offset = computed(() => circumference.value * (1 - Math.max(0, Math.min(100, props.score)) / 100))
const tier = computed(() => scoreTier(props.score))
</script>

<template>
  <div
    class="relative inline-grid shrink-0 place-items-center"
    :style="{ width: `${size}px`, height: `${size}px` }"
    :title="`${tier.label} · ${score}/100`"
    role="img"
    :aria-label="`Score ${score} out of 100, ${tier.label}`"
  >
    <svg :width="size" :height="size" class="-rotate-90">
      <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" stroke="var(--surface-3)" :stroke-width="stroke" />
      <circle
        :cx="size / 2"
        :cy="size / 2"
        :r="r"
        fill="none"
        :stroke="tier.color"
        :stroke-width="stroke"
        stroke-linecap="round"
        :stroke-dasharray="circumference"
        :stroke-dashoffset="offset"
        class="transition-[stroke-dashoffset] duration-700 ease-out"
      />
    </svg>
    <span
      class="absolute font-display font-semibold tabular-nums"
      :style="{ fontSize: `${Math.round(size * 0.34)}px`, color: score >= 40 ? 'var(--text)' : 'var(--text-muted)' }"
    >
      {{ score }}
    </span>
  </div>
</template>
