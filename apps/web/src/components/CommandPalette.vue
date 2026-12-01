<script setup lang="ts">
import { computed, nextTick, ref, watch, type Component } from 'vue'
import { useRouter } from 'vue-router'
import { onKeyStroke } from '@vueuse/core'
import { CheckCircle2, CornerDownLeft, LayoutGrid, Monitor, Moon, Plus, RefreshCw, Search, Settings, Star, Sun } from '@lucide/vue'
import type { MatchWithJob } from '@job-hunter/shared'
import { api } from '../api/client'
import { useRolesStore } from '../stores/roles'
import { useRunsStore } from '../stores/runs'
import { useUiStore } from '../stores/ui'
import { useThemeStore } from '../stores/theme'
import { roleColor } from '../lib/visual'
import CompanyAvatar from './CompanyAvatar.vue'
import ScoreRing from './ScoreRing.vue'

interface Command {
  id: string
  group: 'Jobs' | 'Navigate' | 'Roles' | 'Actions'
  label: string
  hint?: string
  icon?: Component
  color?: string
  match?: MatchWithJob
  keywords?: string
  run: () => void
}

const ui = useUiStore()
const roles = useRolesStore()
const runs = useRunsStore()
const router = useRouter()
const theme = useThemeStore()

const query = ref('')
const activeIndex = ref(0)
const input = ref<HTMLInputElement | null>(null)
const listEl = ref<HTMLElement | null>(null)
const jobs = ref<MatchWithJob[]>([])

// ⌘K / Ctrl+K toggles from anywhere; "/" opens when not typing.
onKeyStroke(['k', 'K'], (e) => {
  if (e.metaKey || e.ctrlKey) {
    e.preventDefault()
    ui.paletteOpen = !ui.paletteOpen
  }
})
onKeyStroke('/', (e) => {
  const t = e.target as HTMLElement
  if (ui.paletteOpen || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t?.tagName)) return
  e.preventDefault()
  ui.paletteOpen = true
})

watch(
  () => ui.paletteOpen,
  async (open) => {
    if (!open) return
    query.value = ''
    activeIndex.value = 0
    await nextTick()
    input.value?.focus()
    jobs.value = await api.matches.top(50).catch(() => [])
  },
)

function go(path: string, q?: Record<string, string>) {
  return () => router.push({ path, query: q })
}

const commands = computed<Command[]>(() => [
  ...jobs.value.map(
    (m): Command => ({
      id: `job-${m.id}`,
      group: 'Jobs',
      label: m.job.title,
      hint: `${m.job.company} · ${m.roleSearchName ?? ''}`,
      match: m,
      keywords: `${m.job.company} ${m.job.location} ${m.roleSearchName}`,
      run: go(`/roles/${m.roleSearchId}`, { job: String(m.id) }),
    }),
  ),
  { id: 'nav-overview', group: 'Navigate', label: 'Overview', icon: LayoutGrid, run: go('/') },
  { id: 'nav-saved', group: 'Navigate', label: 'Saved jobs', icon: Star, run: go('/pipeline/saved') },
  { id: 'nav-applied', group: 'Navigate', label: 'Applied', icon: CheckCircle2, run: go('/pipeline/applied') },
  { id: 'nav-settings', group: 'Navigate', label: 'Settings', icon: Settings, run: go('/settings') },
  ...roles.roles.map(
    (r): Command => ({
      id: `role-${r.id}`,
      group: 'Roles',
      label: r.name,
      hint: r.newCount ? `${r.newCount} new` : `${r.totalCount} jobs`,
      color: roleColor(r.id),
      keywords: r.keywords.join(' '),
      run: go(`/roles/${r.id}`),
    }),
  ),
  {
    id: 'act-fetch',
    group: 'Actions',
    label: 'Fetch all roles now',
    icon: RefreshCw,
    keywords: 'refresh search run',
    run: () => runs.start(),
  },
  ...roles.roles.map(
    (r): Command => ({
      id: `act-fetch-${r.id}`,
      group: 'Actions',
      label: `Fetch ${r.name}`,
      icon: RefreshCw,
      keywords: 'refresh search run',
      run: () => {
        runs.start(r.id)
        router.push(`/roles/${r.id}`)
      },
    }),
  ),
  { id: 'act-add', group: 'Actions', label: 'Add a role', icon: Plus, keywords: 'new create search', run: go('/roles/new') },
  theme.theme === 'dark'
    ? { id: 'act-theme', group: 'Actions', label: 'Switch to light theme', icon: Sun, keywords: 'theme appearance mode', run: () => theme.set('light') }
    : { id: 'act-theme', group: 'Actions', label: 'Switch to dark theme', icon: Moon, keywords: 'theme appearance mode', run: () => theme.set('dark') },
  ...(theme.preference
    ? [{ id: 'act-theme-system', group: 'Actions' as const, label: 'Use system theme', icon: Monitor, keywords: 'theme appearance mode auto', run: () => theme.set(null) }]
    : []),
])

/** Every word must appear in the label/hint/keywords. Jobs only show once you type. */
const results = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  const list = words.length
    ? commands.value.filter((c) => {
        const hay = `${c.label} ${c.hint ?? ''} ${c.keywords ?? ''}`.toLowerCase()
        return words.every((w) => hay.includes(w))
      })
    : commands.value.filter((c) => c.group !== 'Jobs' && !c.id.startsWith('act-fetch-'))
  const order: Command['group'][] = ['Jobs', 'Roles', 'Navigate', 'Actions']
  return order.flatMap((g) => list.filter((c) => c.group === g).slice(0, g === 'Jobs' ? 6 : 8))
})

const grouped = computed(() => {
  const groups: { name: string; items: { cmd: Command; index: number }[] }[] = []
  results.value.forEach((cmd, index) => {
    const last = groups[groups.length - 1]
    if (last?.name === cmd.group) last.items.push({ cmd, index })
    else groups.push({ name: cmd.group, items: [{ cmd, index }] })
  })
  return groups
})

watch(query, () => (activeIndex.value = 0))

function run(cmd: Command | undefined) {
  if (!cmd) return
  ui.paletteOpen = false
  cmd.run()
}

function onKeydown(e: KeyboardEvent) {
  const n = results.value.length
  if (e.key === 'ArrowDown' || (e.ctrlKey && e.key === 'n')) {
    e.preventDefault()
    activeIndex.value = (activeIndex.value + 1) % Math.max(1, n)
  } else if (e.key === 'ArrowUp' || (e.ctrlKey && e.key === 'p')) {
    e.preventDefault()
    activeIndex.value = (activeIndex.value - 1 + n) % Math.max(1, n)
  } else if (e.key === 'Enter') {
    e.preventDefault()
    run(results.value[activeIndex.value])
  } else if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    ui.paletteOpen = false
  } else return
  nextTick(() => listEl.value?.querySelector('[data-active="true"]')?.scrollIntoView({ block: 'nearest' }))
}
</script>

<template>
  <Teleport to="body">
    <div v-if="ui.paletteOpen" class="fixed inset-0 z-50 flex items-start justify-center px-4 pt-[12vh]">
      <div class="absolute inset-0 bg-black/40 backdrop-blur-[2px]" @click="ui.paletteOpen = false" />
      <div
        class="relative w-full max-w-xl animate-pop overflow-hidden rounded-2xl border border-(--border-strong) bg-(--surface)/95 backdrop-blur-xl"
        style="box-shadow: var(--shadow-lg)"
        role="dialog"
        aria-label="Command palette"
      >
        <div class="flex items-center gap-3 border-b border-(--border) px-4">
          <Search class="size-4 text-(--text-faint)" />
          <input
            ref="input"
            v-model="query"
            class="h-12 flex-1 bg-transparent text-[15px] outline-none placeholder:text-(--text-faint)"
            placeholder="Search jobs, roles and actions…"
            role="combobox"
            aria-expanded="true"
            @keydown="onKeydown"
          />
          <span class="kbd">esc</span>
        </div>

        <div ref="listEl" class="max-h-[min(60vh,26rem)] overflow-y-auto p-2">
          <p v-if="!results.length" class="px-3 py-8 text-center text-sm text-(--text-muted)">No results for “{{ query }}”</p>
          <div v-for="g in grouped" :key="g.name" class="mb-1 last:mb-0">
            <p class="eyebrow px-3 pt-2 pb-1">{{ g.name }}</p>
            <button
              v-for="{ cmd, index } in g.items"
              :key="cmd.id"
              type="button"
              :data-active="index === activeIndex"
              class="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors"
              :class="index === activeIndex ? 'bg-(--surface-3)' : 'hover:bg-(--surface-2)'"
              @mousemove="activeIndex = index"
              @click="run(cmd)"
            >
              <CompanyAvatar v-if="cmd.match" :name="cmd.match.job.company" :size="24" />
              <span v-else-if="cmd.color" class="mx-[7px] size-2.5 rounded-full" :style="{ background: cmd.color }" />
              <component :is="cmd.icon" v-else-if="cmd.icon" class="mx-1 size-4 text-(--text-muted)" />
              <span class="min-w-0 flex-1 truncate">
                {{ cmd.label }}
                <span v-if="cmd.hint" class="ml-1.5 text-(--text-faint)">{{ cmd.hint }}</span>
              </span>
              <ScoreRing v-if="cmd.match" :score="cmd.match.score" :size="24" :stroke="2.5" />
              <CornerDownLeft v-if="index === activeIndex" class="size-3.5 text-(--text-faint)" />
            </button>
          </div>
        </div>

        <div class="flex items-center gap-4 border-t border-(--border) px-4 py-2 text-[11px] text-(--text-faint)">
          <span class="flex items-center gap-1"><span class="kbd">↑</span><span class="kbd">↓</span> navigate</span>
          <span class="flex items-center gap-1"><span class="kbd">↵</span> open</span>
          <span class="ml-auto">Type to search your top 50 matches</span>
        </div>
      </div>
    </div>
  </Teleport>
</template>
