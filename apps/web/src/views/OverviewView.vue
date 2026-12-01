<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowUpRight, CheckCircle2, Plus, Sparkles, Star, Wifi } from '@lucide/vue'
import { REMOTE_MODE_LABELS, SOURCE_IDS, SOURCE_LABELS, type MatchWithJob, type Stats } from '@job-hunter/shared'
import { api } from '../api/client'
import { clockTime } from '../lib/format'
import { greeting, roleColor } from '../lib/visual'
import { useRolesStore } from '../stores/roles'
import { useRunsStore } from '../stores/runs'
import FetchButton from '../components/FetchButton.vue'
import JobCard from '../components/JobCard.vue'
import Sparkline from '../components/Sparkline.vue'

const store = useRolesStore()
const runs = useRunsStore()
const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })

const top = ref<MatchWithJob[]>([])
const stats = ref<Stats | null>(null)
async function load() {
  ;[top.value, stats.value] = await Promise.all([api.matches.top(8).catch(() => []), api.stats().catch(() => null)])
}
// Reload after each fetch and whenever counts change (e.g. triage elsewhere).
watch([() => runs.completedCount, () => store.roles], load, { immediate: true })

const totals = computed(() => stats.value?.totals)
const enabledRoles = computed(() => store.roles.filter((r) => r.enabled).length)

const summary = computed(() => {
  const t = totals.value
  if (!t) return ''
  if (!t.active) return 'No jobs yet. Fetch to search the boards for your roles.'
  const parts = [`${t.newCount} new ${t.newCount === 1 ? 'match' : 'matches'} to review across ${enabledRoles.value} ${enabledRoles.value === 1 ? 'role' : 'roles'}`]
  if (t.strong) parts.push(`${t.strong} strong`)
  return `${parts.join(', ')}.`
})

const tiles = computed(() => {
  const t = totals.value
  return [
    { label: 'New to review', value: t?.newCount ?? 0, caption: `${t?.foundToday ?? 0} found today`, icon: Sparkles, color: 'var(--accent)' },
    { label: 'Strong matches', value: t?.strong ?? 0, caption: `Avg score ${t?.avgScore ?? 0}`, icon: ArrowUpRight, color: 'var(--good)' },
    { label: 'Remote', value: `${Math.round((t?.remoteShare ?? 0) * 100)}%`, caption: 'of active jobs', icon: Wifi, color: 'var(--info)', bar: t?.remoteShare ?? 0 },
    { label: 'Pipeline', value: t?.saved ?? 0, caption: `${t?.applied ?? 0} applied`, icon: Star, color: 'var(--warn)', suffix: 'saved' },
  ]
})

const seriesFor = (roleId: number) => stats.value?.roles.find((r) => r.id === roleId)?.daily ?? []
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

const sourceRows = computed(() => {
  const s = runs.latest?.sourceStats ?? {}
  return SOURCE_IDS.filter((id) => s[id]).map((id) => ({ id, ...s[id]! }))
})
</script>

<template>
  <div class="mx-auto max-w-6xl px-4 py-8 md:px-10 md:py-10">
    <!-- Hero -->
    <header class="mb-8 flex animate-rise flex-wrap items-end justify-between gap-4">
      <div>
        <p class="eyebrow">{{ today }}</p>
        <h1 class="mt-2 font-display text-[34px] leading-none font-semibold tracking-[-0.03em] md:text-[40px]">
          {{ greeting() }}<span class="text-(--accent)">.</span>
        </h1>
        <p v-if="store.roles.length" class="mt-3 max-w-xl text-[15px] text-(--text-muted)">{{ summary }}</p>
      </div>
      <FetchButton v-if="store.roles.length" label="Fetch all roles" />
    </header>

    <!-- First run -->
    <div v-if="store.loaded && !store.roles.length" class="panel relative animate-rise overflow-hidden p-10 text-center md:p-14">
      <div
        class="pointer-events-none absolute inset-0"
        style="background: radial-gradient(50% 80% at 50% 0%, var(--accent-soft), transparent)"
      />
      <div class="relative">
        <div
          class="mx-auto mb-5 grid size-14 place-items-center rounded-2xl text-white"
          style="background: linear-gradient(135deg, var(--accent), var(--accent-2)); box-shadow: 0 12px 32px -8px var(--accent)"
        >
          <Sparkles class="size-6" />
        </div>
        <p class="font-display text-xl font-semibold">Tell Job Hunter what you're looking for</p>
        <p class="mx-auto mt-2 max-w-md text-sm text-(--text-muted)">
          Each role is a saved search with keywords, skills, location and remote preference. Every role gets its own page
          in the side nav, refreshed each morning.
        </p>
        <RouterLink to="/roles/new" class="btn-primary mt-6"><Plus class="size-4" /> Add your first role</RouterLink>
      </div>
    </div>

    <div v-else class="space-y-10">
      <!-- Stat tiles -->
      <section class="grid animate-rise grid-cols-2 gap-3 lg:grid-cols-4" style="animation-delay: 40ms">
        <div v-for="t in tiles" :key="t.label" class="panel relative overflow-hidden p-4">
          <div class="flex items-center justify-between">
            <p class="text-[12.5px] font-medium text-(--text-muted)">{{ t.label }}</p>
            <span class="grid size-6 place-items-center rounded-md" :style="{ color: t.color, background: `color-mix(in oklab, ${t.color} 14%, transparent)` }">
              <component :is="t.icon" class="size-3.5" />
            </span>
          </div>
          <p class="mt-3 font-display text-[32px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
            {{ t.value }}<span v-if="t.suffix" class="ml-1.5 font-sans text-sm font-normal tracking-normal text-(--text-faint)">{{ t.suffix }}</span>
          </p>
          <p class="mt-1.5 text-xs text-(--text-faint)">{{ t.caption }}</p>
          <div v-if="t.bar !== undefined" class="mt-3 h-1 overflow-hidden rounded-full bg-(--surface-3)">
            <div class="h-full rounded-full transition-[width] duration-700" :style="{ width: `${t.bar * 100}%`, background: t.color }" />
          </div>
        </div>
      </section>

      <!-- Roles -->
      <section class="animate-rise" style="animation-delay: 80ms">
        <div class="mb-3 flex items-baseline justify-between">
          <h2 class="font-display text-lg font-semibold tracking-tight">Roles</h2>
          <RouterLink to="/roles/new" class="text-[13px] text-(--text-muted) hover:text-(--text)">+ Add role</RouterLink>
        </div>
        <ul class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="role in store.roles" :key="role.id">
            <RouterLink
              :to="`/roles/${role.id}`"
              class="panel group relative block overflow-hidden p-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-(--border-strong)"
              :class="!role.enabled && 'opacity-55'"
            >
              <div
                class="pointer-events-none absolute -top-16 -right-16 size-40 rounded-full opacity-0 blur-2xl transition-opacity duration-300 group-hover:opacity-100"
                :style="{ background: roleColor(role.id, 60, 0.15, 0.2) }"
              />
              <div class="flex items-center gap-2">
                <span class="size-2 rounded-full" :style="{ background: roleColor(role.id) }" />
                <h3 class="flex-1 truncate text-[14px] font-semibold">{{ role.name }}</h3>
                <ArrowUpRight class="size-4 text-(--text-faint) transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </div>
              <div class="mt-4 flex items-end justify-between gap-3">
                <div>
                  <p class="font-display text-[30px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{{ role.newCount }}</p>
                  <p class="mt-1 text-xs text-(--text-faint)">new · {{ role.totalCount }} active</p>
                </div>
                <Sparkline :values="seriesFor(role.id)" :color="roleColor(role.id)" :width="110" :height="38" />
              </div>
              <div class="mt-4 flex items-center justify-between border-t border-(--border) pt-3 text-[11px] text-(--text-faint)">
                <span>{{ REMOTE_MODE_LABELS[role.remoteMode] }}<span v-if="!role.enabled"> · paused</span></span>
                <span>{{ sum(seriesFor(role.id)) }} found in 14 days</span>
              </div>
            </RouterLink>
          </li>
        </ul>
      </section>

      <!-- Top matches + source health -->
      <div class="grid animate-rise gap-6 lg:grid-cols-[1fr_18rem]" style="animation-delay: 120ms">
        <section>
          <div class="mb-3 flex items-baseline justify-between">
            <h2 class="font-display text-lg font-semibold tracking-tight">Top matches to review</h2>
            <span class="text-[12px] text-(--text-faint)">Highest scoring, not yet triaged</span>
          </div>
          <div v-if="top.length" class="panel p-1.5">
            <RouterLink
              v-for="m in top"
              :key="m.id"
              :to="{ path: `/roles/${m.roleSearchId}`, query: { job: m.id } }"
              class="block"
            >
              <JobCard :match="m" show-role />
            </RouterLink>
          </div>
          <div v-else class="panel flex items-center gap-3 p-6 text-sm text-(--text-muted)">
            <CheckCircle2 class="size-5 text-(--good)" /> You're all caught up.
          </div>
        </section>

        <section>
          <div class="mb-3 flex items-baseline justify-between">
            <h2 class="font-display text-lg font-semibold tracking-tight">Sources</h2>
            <span v-if="runs.latest" class="text-[12px] text-(--text-faint)">
              {{ runs.latest.finishedAt ? clockTime(runs.latest.finishedAt) : 'running…' }}
            </span>
          </div>
          <div class="panel divide-y divide-(--border)">
            <p v-if="!sourceRows.length" class="p-4 text-sm text-(--text-muted)">No fetch yet.</p>
            <div v-for="s in sourceRows" :key="s.id" class="p-4">
              <div class="flex items-center gap-2 text-[13px]">
                <span class="size-1.5 rounded-full" :class="s.error ? 'bg-(--warn)' : 'bg-(--good)'" />
                <span class="flex-1 font-medium">{{ SOURCE_LABELS[s.id] }}</span>
                <span v-if="!s.error" class="font-mono text-[11px] text-(--text-muted)">{{ s.kept }}/{{ s.fetched }}</span>
              </div>
              <p v-if="s.error" class="mt-1 pl-3.5 text-xs text-(--warn)">{{ s.error }}</p>
              <div v-else class="mt-2 ml-3.5 h-1 overflow-hidden rounded-full bg-(--surface-3)">
                <div
                  class="h-full rounded-full bg-(--accent)"
                  :style="{ width: `${s.fetched ? Math.max(2, (s.kept / s.fetched) * 100) : 0}%` }"
                />
              </div>
            </div>
            <p v-if="sourceRows.length" class="px-4 py-2.5 text-[11px] text-(--text-faint)">Relevant / fetched in the last run</p>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>
