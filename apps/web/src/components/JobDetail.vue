<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ArrowUpRight, Check, CheckCircle2, Sparkles, Star, Undo2, X } from '@lucide/vue'
import { formatSalary, SOURCE_LABELS, type MatchStatus, type MatchWithJob } from '@job-hunter/shared'
import { timeAgo } from '../lib/format'
import { roleColor, scoreTier, sourceName as sourceLabel } from '../lib/visual'
import CompanyAvatar from './CompanyAvatar.vue'
import ScoreRing from './ScoreRing.vue'
import WorkModeBadge from './WorkModeBadge.vue'

const props = defineProps<{ match: MatchWithJob; showRole?: boolean }>()
const emit = defineEmits<{
  setStatus: [status: MatchStatus]
  saveNotes: [notes: string]
}>()

const job = computed(() => props.match.job)
const salary = computed(() => formatSalary(job.value))
const sourceName = computed(() => sourceLabel(job.value, SOURCE_LABELS))
const tier = computed(() => scoreTier(props.match.score))
/** Reed and Adzuna only return a snippet of the description. */
const isSnippet = computed(() => job.value.source === 'reed' || job.value.source === 'adzuna')

const facts = computed(() => [
  { label: 'Salary', value: salary.value ? `${salary.value}${job.value.salaryCurrency !== 'GBP' ? ` ${job.value.salaryCurrency}` : ''}` : 'Not listed', mono: !!salary.value },
  { label: 'Location', value: job.value.location || '—' },
  { label: 'Posted', value: timeAgo(job.value.postedAt ?? job.value.firstSeenAt) },
  { label: 'Source', value: sourceName.value },
])

/** Buttons toggle: pressing Save on a saved job un-saves it (back to "seen"). */
function toggle(status: MatchStatus) {
  emit('setStatus', props.match.status === status ? 'seen' : status)
}

// Notes: save after a pause in typing, and on blur.
const notes = ref(props.match.notes)
const notesState = ref<'idle' | 'dirty' | 'saved'>('idle')
let timer: ReturnType<typeof setTimeout> | undefined
watch(notes, (v) => {
  if (v === props.match.notes) return
  notesState.value = 'dirty'
  clearTimeout(timer)
  timer = setTimeout(flushNotes, 800)
})
function flushNotes() {
  clearTimeout(timer)
  if (notes.value === props.match.notes) return
  emit('saveNotes', notes.value)
  notesState.value = 'saved'
}

const statusLabel: Partial<Record<MatchStatus, string>> = { saved: 'Saved', applied: 'Applied', dismissed: 'Dismissed' }
</script>

<template>
  <article class="mx-auto flex max-w-3xl animate-rise flex-col gap-6 px-5 py-6 md:px-8 md:py-8">
    <!-- Hero -->
    <header class="flex items-start gap-4">
      <CompanyAvatar :name="job.company" :size="52" />
      <div class="min-w-0 flex-1">
        <p class="text-sm font-medium text-(--text-muted)">{{ job.company }}</p>
        <h2 class="font-display text-[22px] leading-tight font-semibold tracking-[-0.02em] text-balance">{{ job.title }}</h2>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <WorkModeBadge :mode="job.workMode" />
          <RouterLink
            v-if="showRole && match.roleSearchName"
            :to="`/roles/${match.roleSearchId}`"
            class="inline-flex h-5 items-center gap-1.5 rounded-md bg-(--surface-2) px-1.5 text-[11px] font-medium text-(--text-muted) hover:text-(--text)"
          >
            <span class="size-1.5 rounded-full" :style="{ background: roleColor(match.roleSearchId) }" />
            {{ match.roleSearchName }}
          </RouterLink>
          <span v-if="statusLabel[match.status]" class="text-[11px] text-(--text-faint)">
            {{ statusLabel[match.status] }} {{ timeAgo(match.statusChangedAt) }}
          </span>
        </div>
      </div>
    </header>

    <!-- Match summary -->
    <section class="panel flex items-center gap-4 p-4" :style="{ background: `linear-gradient(120deg, ${tier.soft}, transparent 60%), var(--surface)` }">
      <ScoreRing :score="match.score" :size="56" :stroke="4" />
      <div class="min-w-0 flex-1">
        <p class="flex items-center gap-1.5 text-sm font-semibold" :style="{ color: tier.color }">
          <Sparkles class="size-3.5" /> {{ tier.label }}
        </p>
        <div class="mt-1.5 flex flex-wrap gap-1.5">
          <span
            v-for="term in match.matchedTerms"
            :key="term"
            class="inline-flex h-6 items-center rounded-md border border-(--border) bg-(--surface) px-2 text-xs text-(--text)"
          >
            <Check class="mr-1 size-3 text-(--good)" /> {{ term }}
          </span>
        </div>
      </div>
    </section>

    <!-- Actions -->
    <div class="flex flex-wrap items-center gap-2">
      <a :href="job.url" target="_blank" rel="noopener" class="btn-primary" title="Open listing (o)">
        View on {{ sourceName }} <ArrowUpRight class="size-4" />
      </a>
      <button
        type="button"
        class="btn-ghost"
        :style="match.status === 'saved' ? { color: 'var(--warn)', borderColor: 'var(--warn)', background: 'var(--warn-soft)' } : {}"
        :aria-pressed="match.status === 'saved'"
        title="Save (s)"
        @click="toggle('saved')"
      >
        <Star class="size-4" :class="match.status === 'saved' && 'fill-current'" />
        {{ match.status === 'saved' ? 'Saved' : 'Save' }}
        <span class="kbd ml-0.5">S</span>
      </button>
      <button
        type="button"
        class="btn-ghost"
        :style="match.status === 'applied' ? { color: 'var(--good)', borderColor: 'var(--good)', background: 'var(--good-soft)' } : {}"
        :aria-pressed="match.status === 'applied'"
        title="Mark as applied (a)"
        @click="toggle('applied')"
      >
        <CheckCircle2 class="size-4" />
        {{ match.status === 'applied' ? 'Applied' : 'Mark applied' }}
        <span class="kbd ml-0.5">A</span>
      </button>
      <button
        type="button"
        class="btn-ghost text-(--text-muted)"
        :title="match.status === 'dismissed' ? 'Restore' : 'Dismiss (d)'"
        @click="toggle('dismissed')"
      >
        <component :is="match.status === 'dismissed' ? Undo2 : X" class="size-4" />
        {{ match.status === 'dismissed' ? 'Restore' : 'Dismiss' }}
        <span class="kbd ml-0.5">D</span>
      </button>
    </div>

    <!-- Key facts -->
    <dl class="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-(--border) bg-(--border) sm:grid-cols-4">
      <div v-for="f in facts" :key="f.label" class="bg-(--surface) px-4 py-3">
        <dt class="eyebrow">{{ f.label }}</dt>
        <dd class="mt-1 truncate text-sm font-medium" :class="f.mono && 'font-mono text-[13px]'" :title="f.value">{{ f.value }}</dd>
      </div>
    </dl>

    <!-- Notes -->
    <section>
      <div class="mb-2 flex items-center justify-between">
        <label for="notes" class="eyebrow">Notes</label>
        <span v-if="notesState === 'saved'" class="inline-flex items-center gap-1 text-[11px] text-(--text-faint)">
          <Check class="size-3" /> Saved
        </span>
      </div>
      <textarea
        id="notes"
        v-model="notes"
        rows="3"
        placeholder="Recruiter name, salary chat, follow-up date…"
        class="input h-auto resize-y py-2.5 leading-relaxed"
        @blur="flushNotes"
      />
    </section>

    <!-- Description -->
    <section>
      <h3 class="eyebrow mb-2">Description</h3>
      <div class="relative">
        <p class="text-[14px] leading-[1.7] whitespace-pre-line text-(--text)/85">{{ job.description || 'No description provided.' }}</p>
      </div>
      <a
        v-if="isSnippet"
        :href="job.url"
        target="_blank"
        rel="noopener"
        class="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-(--accent-text) hover:underline"
      >
        {{ sourceName }} only shares a preview. Read the full listing <ArrowUpRight class="size-3.5" />
      </a>
    </section>

    <p class="border-t border-(--border) pt-4 text-[11px] text-(--text-faint)">Listing from {{ sourceName }}.</p>
  </article>
</template>
