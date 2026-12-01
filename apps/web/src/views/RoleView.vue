<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { CheckCheck, Inbox, MapPin, Pencil, PoundSterling, Wifi } from '@lucide/vue'
import { REMOTE_MODE_LABELS, SOURCE_LABELS, type MatchFilters, type MatchWithJob } from '@job-hunter/shared'
import { api } from '../api/client'
import { clockTime } from '../lib/format'
import { roleColor } from '../lib/visual'
import { useRolesStore } from '../stores/roles'
import { useRunsStore } from '../stores/runs'
import FetchButton from '../components/FetchButton.vue'
import FilterBar from '../components/FilterBar.vue'
import JobBrowser from '../components/JobBrowser.vue'

const props = defineProps<{ id: number }>()
const store = useRolesStore()
const runs = useRunsStore()
const role = computed(() => store.byId(props.id))

const filters = ref<MatchFilters>({})
const items = ref<MatchWithJob[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const browser = ref<InstanceType<typeof JobBrowser> | null>(null)

async function load() {
  error.value = null
  try {
    items.value = await api.matches.forRole(props.id, filters.value)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Could not load jobs'
  }
  loading.value = false
  // Wait for JobBrowser to render (it's hidden while loading) before selecting.
  if (window.matchMedia('(min-width: 768px)').matches) {
    await nextTick()
    browser.value?.selectFirstIfNone()
  }
}

watch(filters, load, { deep: true, immediate: true })
watch(() => runs.completedCount, load)

/** After a status change, does the job still belong in the current filtered list? */
function keep(m: MatchWithJob) {
  const status = filters.value.status ?? 'active'
  if (status === 'active') return m.status !== 'dismissed'
  if (status === 'new') return m.status === 'new' || m.status === 'seen'
  return m.status === status
}

async function markAllSeen() {
  await store.markSeen(props.id)
  items.value = items.value.map((m) => (m.status === 'new' ? { ...m, status: 'seen' } : m))
}

const hasFilters = computed(() => Object.values(filters.value).some((v) => v !== undefined))
</script>

<template>
  <div v-if="!store.loaded" class="p-8 text-(--text-muted)">Loading…</div>
  <div v-else-if="!role" class="p-8">
    <p class="text-(--text-muted)">This role doesn't exist.</p>
    <RouterLink to="/" class="text-sm text-(--accent-text) hover:underline">Back to overview</RouterLink>
  </div>

  <div v-else class="flex h-full flex-col">
    <header class="relative border-b border-(--border) px-4 pt-5 pb-4 md:px-6">
      <div
        class="pointer-events-none absolute inset-0 opacity-60"
        :style="{ background: `radial-gradient(40% 120% at 0% 0%, ${roleColor(role.id, 60, 0.15, 0.12)}, transparent)` }"
      />
      <div class="relative flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-2.5">
            <span class="size-2.5 rounded-full" :style="{ background: roleColor(role.id), boxShadow: `0 0 12px ${roleColor(role.id)}` }" />
            <h1 class="truncate font-display text-2xl font-semibold tracking-[-0.02em]">{{ role.name }}</h1>
            <span v-if="!role.enabled" class="rounded-md bg-(--surface-2) px-1.5 text-[11px] leading-5 text-(--text-muted)">Paused</span>
          </div>
          <p class="mt-1 text-[13px] text-(--text-muted)">
            <span class="font-medium text-(--text) tabular-nums">{{ role.newCount }}</span> new ·
            <span class="tabular-nums">{{ role.totalCount }}</span> active
            <span v-if="runs.latest?.finishedAt" class="text-(--text-faint)"> · fetched {{ clockTime(runs.latest.finishedAt) }}</span>
          </p>
        </div>
        <div class="flex flex-wrap items-start gap-2">
          <button v-if="role.newCount > 0" type="button" class="btn-ghost" @click="markAllSeen">
            <CheckCheck class="size-4" /> Mark all seen
          </button>
          <RouterLink :to="`/roles/${role.id}/edit`" class="btn-ghost"><Pencil class="size-3.5" /> Edit</RouterLink>
          <FetchButton :role-id="role.id" />
        </div>
      </div>
      <div class="relative mt-3 flex flex-wrap gap-1.5 text-[11.5px] text-(--text-muted)">
        <span class="chip"><Wifi class="size-3" /> {{ REMOTE_MODE_LABELS[role.remoteMode] }}</span>
        <span v-if="role.locations.length" class="chip">
          <MapPin class="size-3" /> {{ role.locations.join(', ') }} · {{ role.radiusMiles }}mi
        </span>
        <span v-if="role.minSalary" class="chip font-mono"><PoundSterling class="size-3" />{{ role.minSalary.toLocaleString('en-GB') }}+</span>
        <span v-for="k in role.keywords" :key="k" class="chip">“{{ k }}”</span>
        <span class="chip text-(--text-faint)">{{ role.sources.map((s) => SOURCE_LABELS[s]).join(' · ') }}</span>
      </div>
      <FilterBar v-model="filters" class="relative mt-4" />
    </header>

    <div v-if="loading" class="space-y-1 p-2 md:w-[23rem] lg:w-[27rem]">
      <div v-for="i in 6" :key="i" class="flex animate-pulse gap-3 rounded-xl p-3">
        <div class="size-9 rounded-[28%] bg-(--surface-2)" />
        <div class="flex-1 space-y-2 py-1"><div class="h-3 w-3/4 rounded bg-(--surface-2)" /><div class="h-2.5 w-1/2 rounded bg-(--surface-2)" /></div>
      </div>
    </div>
    <p v-else-if="error" class="p-6 text-sm text-(--danger)">{{ error }}</p>
    <JobBrowser v-else ref="browser" v-model:items="items" :keep="keep">
      <template #empty>
        <div class="flex flex-col items-center gap-2 px-4 py-20 text-center">
          <span class="mb-2 grid size-12 place-items-center rounded-2xl bg-(--surface-2) text-(--text-faint)"><Inbox class="size-6" /></span>
          <template v-if="hasFilters">
            <p class="font-medium">No jobs match these filters</p>
            <button class="text-sm text-(--accent-text) hover:underline" @click="filters = {}">Clear filters</button>
          </template>
          <template v-else>
            <p class="font-medium">No jobs yet</p>
            <p class="max-w-xs text-sm text-(--text-muted)">Press <strong>Fetch now</strong> to search the job boards for this role.</p>
          </template>
        </div>
      </template>
    </JobBrowser>
  </div>
</template>
