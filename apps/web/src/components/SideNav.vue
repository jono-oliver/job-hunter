<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { CheckCircle2, LayoutGrid, Plus, Search, Settings, Star } from '@lucide/vue'
import { useRolesStore } from '../stores/roles'
import { useRunsStore } from '../stores/runs'
import { useUiStore } from '../stores/ui'
import { clockTime } from '../lib/format'
import { roleColor } from '../lib/visual'
import ThemeToggle from './ThemeToggle.vue'

const store = useRolesStore()
const runs = useRunsStore()
const ui = useUiStore()
onMounted(() => {
  if (!store.loaded) store.load()
})

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)

const fetchState = computed(() => {
  if (runs.running) return { label: 'Fetching jobs…', dot: 'bg-(--accent) animate-pulse' }
  const latest = runs.latest
  if (!latest?.finishedAt) return { label: 'Never fetched', dot: 'bg-(--text-faint)' }
  const errored = Object.values(latest.sourceStats).some((s) => s?.error)
  return {
    label: `Fetched ${clockTime(latest.finishedAt)}`,
    dot: errored ? 'bg-(--warn)' : 'bg-(--good)',
  }
})

const link =
  'group flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium text-(--text-muted) transition-colors hover:bg-(--surface-2) hover:text-(--text)'
const active = '!bg-(--surface-3) !text-(--text)'
</script>

<template>
  <nav class="flex h-full flex-col gap-5 overflow-y-auto border-r border-(--border) bg-(--bg) px-3 py-4">
    <!-- Brand + theme toggle -->
    <div class="-mt-1 flex items-center justify-between">
      <RouterLink to="/" class="flex items-center gap-2.5 px-1.5">
        <span
          class="grid size-7 place-items-center rounded-lg text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.25)]"
          style="background: linear-gradient(135deg, var(--accent), var(--accent-2))"
        >
          <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <circle cx="12" cy="12" r="8" opacity="0.55" />
            <circle cx="12" cy="12" r="3.5" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
        </span>
        <span class="font-display text-[15px] font-semibold tracking-tight">Job Hunter</span>
      </RouterLink>
      <ThemeToggle class="hidden md:grid" />
    </div>

    <!-- Command palette trigger -->
    <button
      type="button"
      class="flex h-8 items-center gap-2 rounded-lg border border-(--border) bg-(--surface) px-2.5 text-[13px] text-(--text-faint) transition-colors hover:border-(--border-strong) hover:text-(--text-muted)"
      @click="ui.paletteOpen = true"
    >
      <Search class="size-3.5" />
      <span class="flex-1 text-left">Search or jump to…</span>
      <span class="kbd">{{ isMac ? '⌘' : 'Ctrl' }}</span><span class="kbd -ml-1">K</span>
    </button>

    <div class="space-y-0.5">
      <RouterLink to="/" :class="link" :exact-active-class="active">
        <LayoutGrid class="size-4" /> Overview
      </RouterLink>
    </div>

    <section>
      <h2 class="eyebrow mb-1.5 px-2.5">Roles</h2>
      <p v-if="store.error" class="px-2.5 text-xs text-(--danger)">{{ store.error }}</p>
      <ul class="space-y-0.5">
        <li v-for="role in store.roles" :key="role.id">
          <RouterLink :to="`/roles/${role.id}`" :class="[link, !role.enabled && 'opacity-50']" :active-class="active">
            <span
              class="size-2 shrink-0 rounded-full ring-4 ring-transparent transition-shadow group-hover:ring-(--surface-3)"
              :style="{ background: roleColor(role.id) }"
            />
            <span class="flex-1 truncate">{{ role.name }}</span>
            <span
              v-if="role.newCount > 0"
              class="rounded-md bg-(--accent-soft) px-1.5 text-[11px] leading-5 font-semibold text-(--accent-text) tabular-nums"
              :aria-label="`${role.newCount} new`"
            >
              {{ role.newCount }}
            </span>
          </RouterLink>
        </li>
      </ul>
      <RouterLink to="/roles/new" :class="[link, 'text-(--text-faint)']" :active-class="active">
        <Plus class="size-4" /> Add role
      </RouterLink>
    </section>

    <section>
      <h2 class="eyebrow mb-1.5 px-2.5">Pipeline</h2>
      <div class="space-y-0.5">
        <RouterLink to="/pipeline/saved" :class="link" :active-class="active">
          <Star class="size-4" /> <span class="flex-1">Saved</span>
          <span v-if="store.pipelineCounts.saved" class="text-[11px] text-(--text-faint) tabular-nums">
            {{ store.pipelineCounts.saved }}
          </span>
        </RouterLink>
        <RouterLink to="/pipeline/applied" :class="link" :active-class="active">
          <CheckCircle2 class="size-4" /> <span class="flex-1">Applied</span>
          <span v-if="store.pipelineCounts.applied" class="text-[11px] text-(--text-faint) tabular-nums">
            {{ store.pipelineCounts.applied }}
          </span>
        </RouterLink>
      </div>
    </section>

    <div class="mt-auto space-y-2">
      <RouterLink to="/settings" :class="link" :active-class="active">
        <Settings class="size-4" /> Settings
      </RouterLink>
      <div class="flex items-center gap-2 px-2.5 text-[11px] text-(--text-faint)">
        <span class="size-1.5 rounded-full" :class="fetchState.dot" />
        {{ fetchState.label }}
      </div>
    </div>
  </nav>
</template>
