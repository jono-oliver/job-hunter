<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { CheckCircle2, Star } from '@lucide/vue'
import type { MatchWithJob } from '@job-hunter/shared'
import { api } from '../api/client'
import JobBrowser from '../components/JobBrowser.vue'

const props = defineProps<{ status: 'saved' | 'applied' }>()
const title = computed(() => (props.status === 'saved' ? 'Saved jobs' : 'Applied'))
const subtitle = computed(() =>
  props.status === 'saved' ? 'Jobs you want to come back to, across all roles.' : 'Jobs you have applied for, most recent first.',
)

const items = ref<MatchWithJob[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const browser = ref<InstanceType<typeof JobBrowser> | null>(null)

async function load() {
  try {
    items.value = await api.pipeline.list(props.status)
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
load()
</script>

<template>
  <div class="flex h-full flex-col">
    <header class="border-b border-(--border) px-4 pt-5 pb-4 md:px-6">
      <div class="flex items-center gap-2.5">
        <component
          :is="status === 'saved' ? Star : CheckCircle2"
          class="size-5"
          :style="{ color: status === 'saved' ? 'var(--warn)' : 'var(--good)' }"
        />
        <h1 class="font-display text-2xl font-semibold tracking-[-0.02em]">{{ title }}</h1>
        <span v-if="items.length" class="rounded-md bg-(--surface-2) px-1.5 text-xs leading-5 text-(--text-muted) tabular-nums">{{ items.length }}</span>
      </div>
      <p class="mt-1 text-[13px] text-(--text-muted)">{{ subtitle }}</p>
    </header>

    <p v-if="loading" class="p-6 text-sm text-(--text-muted)">Loading…</p>
    <p v-else-if="error" class="p-6 text-sm text-(--danger)">{{ error }}</p>
    <JobBrowser v-else ref="browser" v-model:items="items" :keep="(m) => m.status === status" show-role>
      <template #empty>
        <div class="flex flex-col items-center gap-2 px-4 py-20 text-center">
          <span class="mb-2 grid size-12 place-items-center rounded-2xl bg-(--surface-2) text-(--text-faint)">
            <component :is="status === 'saved' ? Star : CheckCircle2" class="size-6" />
          </span>
          <p class="font-medium">Nothing here yet</p>
          <p class="max-w-xs text-sm text-(--text-muted)">
            Press <kbd class="kbd">{{ status === 'saved' ? 's' : 'a' }}</kbd>
            or use the {{ status === 'saved' ? 'Save' : 'Mark applied' }} button on any job to add it here.
          </p>
        </div>
      </template>
    </JobBrowser>
  </div>
</template>
