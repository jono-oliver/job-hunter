<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ArrowDown, ArrowUp, Building2, Check, CircleAlert, ExternalLink, Pencil, Plus, Trash2 } from '@lucide/vue'
import { ATS_LABELS, SOURCE_IDS, SOURCE_LABELS, type SourceId, type WatchedCompany } from '@job-hunter/shared'
import { api } from '../api/client'
import { roleColor } from '../lib/visual'
import { useRolesStore } from '../stores/roles'
import CompanyAvatar from '../components/CompanyAvatar.vue'

const store = useRolesStore()
const sourcesConfigured = ref<Record<SourceId, boolean> | null>(null)
const companies = ref<WatchedCompany[]>([])

onMounted(async () => {
  ;[sourcesConfigured.value, companies.value] = await Promise.all([api.sources.configured(), api.companies.list()])
})

const envHint: Partial<Record<SourceId, string>> = {
  reed: 'REED_API_KEY',
  adzuna: 'ADZUNA_APP_ID + ADZUNA_APP_KEY',
}
const sourceBlurb: Record<SourceId, string> = {
  reed: 'UK job board · keyword + location search',
  adzuna: 'UK aggregator · throttled to stay within free limits',
  arbeitnow: 'UK jobs direct from employers’ hiring systems',
  himalayas: 'Remote jobs · searched for UK-eligible roles',
  jobicy: 'Remote jobs open to UK applicants',
  remoteok: 'Remote jobs · ~100 latest, filtered for UK',
  companies: 'Careers pages of the companies you watch (above)',
}

// --- Watched companies --------------------------------------------------------
const newUrl = ref('')
const adding = ref(false)
const addError = ref<string | null>(null)
const addedNote = ref<string | null>(null)

async function addCompany() {
  if (!newUrl.value.trim()) return
  adding.value = true
  addError.value = null
  addedNote.value = null
  try {
    const created = await api.companies.add(newUrl.value)
    companies.value = [...companies.value, created].sort((a, b) => a.name.localeCompare(b.name))
    addedNote.value = `Added ${created.name}: ${created.openRoles} open ${created.openRoles === 1 ? 'role' : 'roles'} right now. They'll be checked on the next fetch.`
    newUrl.value = ''
  } catch (e) {
    addError.value = e instanceof Error ? e.message : 'Could not add that company'
  } finally {
    adding.value = false
  }
}

async function toggleCompany(c: WatchedCompany) {
  const updated = await api.companies.update(c.id, { enabled: !c.enabled })
  companies.value = companies.value.map((x) => (x.id === c.id ? updated : x))
}

async function removeCompany(c: WatchedCompany) {
  if (!confirm(`Stop watching ${c.name}?`)) return
  await api.companies.remove(c.id)
  companies.value = companies.value.filter((x) => x.id !== c.id)
}

const boardUrl = (c: WatchedCompany) =>
  ({
    greenhouse: `https://boards.greenhouse.io/${c.slug}`,
    lever: `https://jobs.lever.co/${c.slug}`,
    ashby: `https://jobs.ashbyhq.com/${c.slug}`,
  })[c.ats]
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-10 px-4 py-8 md:px-8 md:py-10">
    <header class="animate-rise">
      <p class="eyebrow">Configuration</p>
      <h1 class="mt-2 font-display text-3xl font-semibold tracking-[-0.03em]">Settings</h1>
    </header>

    <!-- Roles -->
    <section class="animate-rise" style="animation-delay: 40ms">
      <div class="mb-3 flex items-center justify-between">
        <div>
          <h2 class="font-display text-lg font-semibold tracking-tight">Roles</h2>
          <p class="text-[13px] text-(--text-muted)">Order sets the side nav. Paused roles are skipped by the daily fetch.</p>
        </div>
        <RouterLink to="/roles/new" class="btn-ghost"><Plus class="size-4" /> Add role</RouterLink>
      </div>
      <div class="panel divide-y divide-(--border)">
        <p v-if="!store.roles.length" class="p-5 text-sm text-(--text-muted)">No roles yet.</p>
        <div v-for="(role, i) in store.roles" :key="role.id" class="flex items-center gap-3 px-4 py-3">
          <div class="flex flex-col">
            <button
              class="rounded p-0.5 text-(--text-faint) hover:bg-(--surface-2) hover:text-(--text) disabled:opacity-30"
              :disabled="i === 0"
              :aria-label="`Move ${role.name} up`"
              @click="store.move(role.id, -1)"
            >
              <ArrowUp class="size-3.5" />
            </button>
            <button
              class="rounded p-0.5 text-(--text-faint) hover:bg-(--surface-2) hover:text-(--text) disabled:opacity-30"
              :disabled="i === store.roles.length - 1"
              :aria-label="`Move ${role.name} down`"
              @click="store.move(role.id, 1)"
            >
              <ArrowDown class="size-3.5" />
            </button>
          </div>
          <span class="size-2 shrink-0 rounded-full" :style="{ background: roleColor(role.id) }" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm font-medium">{{ role.name }}</p>
            <p class="truncate text-xs text-(--text-faint)">{{ role.keywords.join(' · ') }}</p>
          </div>
          <button
            role="switch"
            :aria-checked="role.enabled"
            :aria-label="`${role.enabled ? 'Pause' : 'Resume'} ${role.name}`"
            class="relative h-5 w-9 shrink-0 rounded-full transition-colors"
            :class="role.enabled ? 'bg-(--accent)' : 'bg-(--surface-3)'"
            @click="store.update(role.id, { enabled: !role.enabled })"
          >
            <span class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform" :class="role.enabled && 'translate-x-4'" />
          </button>
          <RouterLink
            :to="`/roles/${role.id}/edit`"
            class="rounded-lg p-1.5 text-(--text-faint) hover:bg-(--surface-2) hover:text-(--text)"
            :aria-label="`Edit ${role.name}`"
          >
            <Pencil class="size-4" />
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- Watched companies -->
    <section class="animate-rise" style="animation-delay: 80ms">
      <h2 class="font-display text-lg font-semibold tracking-tight">Watched companies</h2>
      <p class="mb-3 text-[13px] text-(--text-muted)">
        Companies you'd like to work for. Their careers pages are checked on every fetch, and openings that match a role
        (UK-based or remote-friendly) show up alongside everything else. Works with
        <strong class="font-medium text-(--text)">Greenhouse</strong>, <strong class="font-medium text-(--text)">Lever</strong>
        and <strong class="font-medium text-(--text)">Ashby</strong> careers pages.
      </p>
      <div class="panel">
        <form class="flex flex-col gap-2 border-b border-(--border) p-4 sm:flex-row" @submit.prevent="addCompany">
          <input
            v-model="newUrl"
            class="input flex-1"
            placeholder="Paste a careers link, e.g. https://boards.greenhouse.io/monzo"
            aria-label="Careers page link"
            :disabled="adding"
          />
          <button type="submit" class="btn-primary shrink-0" :disabled="adding || !newUrl.trim()">
            <Plus class="size-4" /> {{ adding ? 'Checking…' : 'Watch company' }}
          </button>
        </form>
        <p v-if="addError" class="flex items-start gap-1.5 border-b border-(--border) px-4 py-2.5 text-[13px] text-(--danger)">
          <CircleAlert class="mt-0.5 size-3.5 shrink-0" /> {{ addError }}
        </p>
        <p v-if="addedNote" class="flex items-start gap-1.5 border-b border-(--border) px-4 py-2.5 text-[13px] text-(--good)">
          <Check class="mt-0.5 size-3.5 shrink-0" /> {{ addedNote }}
        </p>

        <div v-if="!companies.length" class="flex items-center gap-3 p-5 text-sm text-(--text-muted)">
          <Building2 class="size-5 text-(--text-faint)" />
          <span>
            No companies yet. Open a company's careers page; if the job links point at
            <code class="font-mono text-xs">greenhouse.io</code>, <code class="font-mono text-xs">lever.co</code> or
            <code class="font-mono text-xs">ashbyhq.com</code>, paste that link above.
          </span>
        </div>
        <ul v-else class="divide-y divide-(--border)">
          <li v-for="c in companies" :key="c.id" class="flex items-center gap-3 px-4 py-3" :class="!c.enabled && 'opacity-60'">
            <CompanyAvatar :name="c.name" :size="30" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{{ c.name }}</p>
              <a :href="boardUrl(c)" target="_blank" rel="noopener" class="inline-flex items-center gap-1 text-xs text-(--text-faint) hover:text-(--text-muted)">
                {{ ATS_LABELS[c.ats] }} · {{ c.slug }} <ExternalLink class="size-3" />
              </a>
            </div>
            <button
              role="switch"
              :aria-checked="c.enabled"
              :aria-label="`${c.enabled ? 'Pause' : 'Resume'} ${c.name}`"
              class="relative h-5 w-9 shrink-0 rounded-full transition-colors"
              :class="c.enabled ? 'bg-(--accent)' : 'bg-(--surface-3)'"
              @click="toggleCompany(c)"
            >
              <span class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform" :class="c.enabled && 'translate-x-4'" />
            </button>
            <button
              class="rounded-lg p-1.5 text-(--text-faint) hover:bg-(--surface-2) hover:text-(--danger)"
              :aria-label="`Stop watching ${c.name}`"
              @click="removeCompany(c)"
            >
              <Trash2 class="size-4" />
            </button>
          </li>
        </ul>
      </div>
    </section>

    <!-- Sources -->
    <section class="animate-rise" style="animation-delay: 120ms">
      <h2 class="font-display text-lg font-semibold tracking-tight">Job sources</h2>
      <p class="mb-3 text-[13px] text-(--text-muted)">
        All free. Only Reed and Adzuna need keys, which live in the <code class="font-mono text-xs">.env</code> file at the project root.
        Untick sources per role in its settings.
      </p>
      <div v-if="sourcesConfigured" class="grid gap-3 sm:grid-cols-2">
        <div v-for="s in SOURCE_IDS" :key="s" class="panel p-4">
          <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-semibold">{{ SOURCE_LABELS[s] }}</p>
            <span
              v-if="sourcesConfigured[s]"
              class="inline-flex h-5 items-center gap-1 rounded-md bg-(--good-soft) px-1.5 text-[11px] font-medium text-(--good)"
            >
              <Check class="size-3" />
              {{ s === 'companies' ? `${companies.filter((c) => c.enabled).length} watched` : envHint[s] ? 'Connected' : 'No key needed' }}
            </span>
            <span v-else class="inline-flex h-5 items-center gap-1 rounded-md bg-(--warn-soft) px-1.5 text-[11px] font-medium text-(--warn)">
              <CircleAlert class="size-3" /> Needs key
            </span>
          </div>
          <p class="mt-1 text-xs text-(--text-faint)">{{ sourceBlurb[s] }}</p>
          <p v-if="!sourcesConfigured[s]" class="mt-2 font-mono text-[11px] text-(--text-muted)">Set {{ envHint[s] }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
