<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import { useRunsStore } from '../stores/runs'

const props = defineProps<{ roleId?: number; label?: string }>()
const runs = useRunsStore()
</script>

<template>
  <div class="flex flex-col items-end gap-1">
    <button
      type="button"
      :disabled="runs.running"
      class="btn-primary relative overflow-hidden disabled:cursor-progress"
      @click="runs.start(props.roleId)"
    >
      <!-- Shimmer sweep while a fetch is running -->
      <span
        v-if="runs.running"
        class="absolute inset-0 animate-shimmer"
        style="background: linear-gradient(90deg, transparent, rgb(255 255 255 / 0.22), transparent); background-size: 200% 100%"
        aria-hidden="true"
      />
      <RefreshCw class="relative size-3.5" :class="runs.running && 'animate-spin'" />
      <span class="relative">{{ runs.running ? 'Fetching…' : (label ?? 'Fetch now') }}</span>
    </button>
    <p v-if="runs.error" class="text-xs text-(--danger)">{{ runs.error }}</p>
  </div>
</template>
