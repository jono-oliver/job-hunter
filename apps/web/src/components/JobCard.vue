<script setup lang="ts">
import { computed } from 'vue'
import { formatSalary, SOURCE_LABELS, type MatchStatus, type MatchWithJob } from '@job-hunter/shared'
import { timeAgo } from '../lib/format'
import { roleColor } from '../lib/visual'
import CompanyAvatar from './CompanyAvatar.vue'
import ScoreRing from './ScoreRing.vue'
import WorkModeBadge from './WorkModeBadge.vue'

const props = defineProps<{ match: MatchWithJob; selected?: boolean; showRole?: boolean }>()
const job = computed(() => props.match.job)
const salary = computed(() => formatSalary(job.value))

const statusChip: Partial<Record<MatchStatus, { label: string; color: string; bg: string }>> = {
  saved: { label: 'Saved', color: 'var(--warn)', bg: 'var(--warn-soft)' },
  applied: { label: 'Applied', color: 'var(--good)', bg: 'var(--good-soft)' },
  dismissed: { label: 'Dismissed', color: 'var(--text-faint)', bg: 'var(--surface-2)' },
}
</script>

<template>
  <button
    type="button"
    class="group relative flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition-all duration-150"
    :class="[
      selected
        ? 'border-(--border-strong) bg-(--surface-2) shadow-[var(--shadow)]'
        : 'border-transparent hover:border-(--border) hover:bg-(--surface)',
      match.status === 'dismissed' && 'opacity-55',
    ]"
  >
    <!-- Accent bar for the selected job -->
    <span
      class="absolute top-3 bottom-3 left-0 w-[3px] rounded-full transition-opacity"
      :class="selected ? 'opacity-100' : 'opacity-0'"
      style="background: linear-gradient(var(--accent), var(--accent-2))"
    />
    <CompanyAvatar :name="job.company" :size="36" />
    <div class="min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span v-if="match.status === 'new'" class="size-1.5 shrink-0 rounded-full bg-(--accent)" title="New" />
        <h3 class="truncate text-[13.5px] font-semibold tracking-[-0.005em]" :title="job.title">{{ job.title }}</h3>
      </div>
      <p class="mt-0.5 truncate text-[12.5px] text-(--text-muted)">
        {{ job.company }}<span v-if="job.location" class="text-(--text-faint)"> · {{ job.location }}</span>
      </p>
      <div class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-(--text-faint)">
        <WorkModeBadge :mode="job.workMode" />
        <span v-if="salary" class="font-mono text-[11px] font-medium text-(--text)">{{ salary }}</span>
        <span
          v-if="statusChip[match.status]"
          class="inline-flex h-5 items-center rounded-md px-1.5 font-medium"
          :style="{ color: statusChip[match.status]!.color, background: statusChip[match.status]!.bg }"
        >
          {{ statusChip[match.status]!.label }}
        </span>
        <span>{{ job.source === 'companies' ? 'Careers site' : SOURCE_LABELS[job.source] }}</span>
        <span>{{ timeAgo(job.postedAt ?? job.firstSeenAt) }}</span>
        <span v-if="showRole && match.roleSearchName" class="inline-flex items-center gap-1">
          <span class="size-1.5 rounded-full" :style="{ background: roleColor(match.roleSearchId) }" />
          {{ match.roleSearchName }}
        </span>
      </div>
    </div>
    <ScoreRing :score="match.score" :size="34" />
  </button>
</template>
