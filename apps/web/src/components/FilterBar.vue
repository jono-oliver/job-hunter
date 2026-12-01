<script setup lang="ts">
import { ref, watch } from 'vue'
import { ChevronDown, Search } from '@lucide/vue'
import { SOURCE_IDS, SOURCE_LABELS, type MatchFilters } from '@job-hunter/shared'

const filters = defineModel<MatchFilters>({ required: true })

// Debounce free-text search so typing doesn't fire a request per keystroke.
const q = ref(filters.value.q ?? '')
let timer: ReturnType<typeof setTimeout> | undefined
watch(q, (v) => {
  clearTimeout(timer)
  timer = setTimeout(() => (filters.value = { ...filters.value, q: v || undefined }), 250)
})

type SelectKey = 'status' | 'workMode' | 'minScore' | 'source'

const selects: { key: SelectKey; label: string; default: string; options: [value: string, label: string][] }[] = [
  {
    key: 'status',
    label: 'Status',
    default: 'active',
    options: [
      ['active', 'All active'],
      ['new', 'New only'],
      ['seen', 'Seen'],
      ['saved', 'Saved'],
      ['applied', 'Applied'],
      ['dismissed', 'Dismissed'],
    ],
  },
  {
    key: 'workMode',
    label: 'Work mode',
    default: '',
    options: [
      ['', 'Any work mode'],
      ['remote', 'Remote'],
      ['hybrid', 'Hybrid'],
      ['onsite', 'On-site'],
      ['unknown', 'Not stated'],
    ],
  },
  {
    key: 'minScore',
    label: 'Minimum score',
    default: '',
    options: [
      ['', 'Any score'],
      ['50', 'Score 50+'],
      ['60', 'Score 60+'],
      ['75', 'Score 75+'],
    ],
  },
  {
    key: 'source',
    label: 'Source',
    default: '',
    options: [['', 'All sources'], ...SOURCE_IDS.map((s): [string, string] => [s, SOURCE_LABELS[s]])],
  },
]

function set(key: SelectKey, value: string) {
  const parsed = key === 'minScore' ? (value ? Number(value) : undefined) : value || undefined
  filters.value = { ...filters.value, [key]: parsed }
}

/** Shared control styling so selects and the search box line up. */
const control =
  'h-8 rounded-lg border border-(--border) bg-(--surface) text-[13px] text-(--text) outline-none transition-colors hover:border-(--border-strong) focus:border-(--accent) focus:ring-[3px] focus:ring-(--accent)/20'
</script>

<template>
  <div class="flex flex-wrap items-center gap-2">
    <div v-for="s in selects" :key="s.key" class="relative">
      <select
        :class="control"
        class="cursor-pointer appearance-none py-0 pr-8 pl-3"
        :value="filters[s.key] ?? s.default"
        :aria-label="s.label"
        @change="set(s.key, ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="[value, label] in s.options" :key="value" :value="value">{{ label }}</option>
      </select>
      <ChevronDown class="pointer-events-none absolute top-1/2 right-2.5 size-3.5 -translate-y-1/2 text-(--text-faint)" />
    </div>
    <label class="relative min-w-48 flex-1">
      <Search class="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-(--text-faint)" />
      <input
        v-model="q"
        type="search"
        placeholder="Search title or company"
        :class="control"
        class="w-full pr-3 pl-8 placeholder:text-(--text-faint)"
      />
    </label>
  </div>
</template>
