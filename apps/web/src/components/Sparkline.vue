<script setup lang="ts">
import { computed, useId } from 'vue'

/** Tiny area chart. Values are drawn left (oldest) to right (today). */
const props = withDefaults(defineProps<{ values: number[]; color: string; width?: number; height?: number }>(), {
  width: 120,
  height: 32,
})

const id = useId()
const pad = 2

const points = computed(() => {
  const n = props.values.length
  const max = Math.max(1, ...props.values)
  return props.values.map((v, i) => ({
    x: n === 1 ? props.width / 2 : (i / (n - 1)) * props.width,
    y: props.height - pad - (v / max) * (props.height - pad * 2),
  }))
})

/** Smooth path via a monotone-ish cubic through the points. */
const line = computed(() => {
  const p = points.value
  if (!p.length) return ''
  let d = `M${p[0]!.x},${p[0]!.y}`
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!
    const b = p[i]!
    const cx = (a.x + b.x) / 2
    d += ` C${cx},${a.y} ${cx},${b.y} ${b.x},${b.y}`
  }
  return d
})
const area = computed(() => (line.value ? `${line.value} L${props.width},${props.height} L0,${props.height} Z` : ''))
const last = computed(() => points.value[points.value.length - 1])
</script>

<template>
  <svg :width="width" :height="height" :viewBox="`0 0 ${width} ${height}`" class="overflow-visible" aria-hidden="true">
    <defs>
      <linearGradient :id="`spark-${id}`" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0%" :stop-color="color" stop-opacity="0.35" />
        <stop offset="100%" :stop-color="color" stop-opacity="0" />
      </linearGradient>
    </defs>
    <path :d="area" :fill="`url(#spark-${id})`" />
    <path :d="line" fill="none" :stroke="color" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
    <circle v-if="last" :cx="last.x" :cy="last.y" r="2.5" :fill="color" />
    <circle v-if="last" :cx="last.x" :cy="last.y" r="5" :fill="color" opacity="0.2" />
  </svg>
</template>
