<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Menu, Search, X } from '@lucide/vue'
import SideNav from '../components/SideNav.vue'
import CommandPalette from '../components/CommandPalette.vue'
import ThemeToggle from '../components/ThemeToggle.vue'
import { useThemeStore } from '../stores/theme'
import { useRunsStore } from '../stores/runs'
import { useUiStore } from '../stores/ui'

const mobileOpen = ref(false)
const route = useRoute()
const ui = useUiStore()
useThemeStore() // start following system changes / saved choice
watch(() => route.path, () => (mobileOpen.value = false))

// Pick up the latest run (and follow one already in progress, e.g. the daily fetch).
const runs = useRunsStore()
onMounted(() => runs.refresh().catch(() => {}))
</script>

<template>
  <div class="flex h-dvh overflow-hidden">
    <!-- Desktop sidebar -->
    <aside class="hidden w-60 shrink-0 md:block">
      <SideNav />
    </aside>

    <!-- Mobile sidebar -->
    <div v-if="mobileOpen" class="fixed inset-0 z-40 flex md:hidden">
      <div class="absolute inset-0 bg-black/50 backdrop-blur-[2px]" @click="mobileOpen = false" />
      <aside class="relative w-64 animate-rise">
        <SideNav />
        <button
          class="absolute top-4 right-3 rounded-lg p-1 text-(--text-muted) hover:text-(--text)"
          aria-label="Close menu"
          @click="mobileOpen = false"
        >
          <X class="size-5" />
        </button>
      </aside>
    </div>

    <div class="relative flex min-w-0 flex-1 flex-col">
      <!-- Ambient glow behind the content -->
      <div
        class="pointer-events-none absolute inset-x-0 top-0 h-72"
        style="background: radial-gradient(60% 100% at 50% 0%, var(--bg-glow), transparent)"
        aria-hidden="true"
      />
      <header class="relative flex items-center gap-3 border-b border-(--border) px-4 py-3 md:hidden">
        <button aria-label="Open menu" class="text-(--text-muted)" @click="mobileOpen = true">
          <Menu class="size-5" />
        </button>
        <span class="font-display font-semibold">Job Hunter</span>
        <div class="ml-auto flex items-center gap-1">
          <ThemeToggle />
          <button class="grid size-8 place-items-center text-(--text-muted)" aria-label="Search" @click="ui.paletteOpen = true">
            <Search class="size-5" />
          </button>
        </div>
      </header>
      <main class="relative min-h-0 flex-1 overflow-y-auto">
        <slot />
      </main>
    </div>

    <CommandPalette />
  </div>
</template>
