<script setup lang="ts">
import { computed } from 'vue'
import { Moon, Sun } from '@lucide/vue'
import { useThemeStore } from '../stores/theme'

const theme = useThemeStore()
const isDark = computed(() => theme.theme === 'dark')
const label = computed(() => `Switch to ${isDark.value ? 'light' : 'dark'} mode`)
</script>

<template>
  <button
    type="button"
    class="relative grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg text-(--text-muted) transition-colors hover:bg-(--surface-2) hover:text-(--text)"
    :aria-label="label"
    :title="label"
    @click="theme.toggle()"
  >
    <!-- Both icons are stacked; the inactive one rotates and fades out. -->
    <Sun
      class="absolute size-4 transition-all duration-300"
      :class="isDark ? 'scale-50 -rotate-90 opacity-0' : 'scale-100 rotate-0 opacity-100'"
    />
    <Moon
      class="absolute size-4 transition-all duration-300"
      :class="isDark ? 'scale-100 rotate-0 opacity-100' : 'scale-50 rotate-90 opacity-0'"
    />
  </button>
</template>
