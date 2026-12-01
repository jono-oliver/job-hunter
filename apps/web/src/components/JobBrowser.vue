<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { onKeyStroke } from '@vueuse/core'
import { ArrowLeft } from '@lucide/vue'
import type { MatchStatus, MatchWithJob } from '@job-hunter/shared'
import { api } from '../api/client'
import { useRolesStore } from '../stores/roles'
import { useUiStore } from '../stores/ui'
import JobCard from './JobCard.vue'
import JobDetail from './JobDetail.vue'

/**
 * List + detail view for jobs with triage actions and keyboard shortcuts.
 * Shared by role pages and the Saved / Applied pipeline pages.
 */
const props = defineProps<{
  /** Whether a match still belongs in this list after its status changes. */
  keep: (m: MatchWithJob) => boolean
  showRole?: boolean
}>()
const items = defineModel<MatchWithJob[]>('items', { required: true })

const route = useRoute()
const router = useRouter()
const roles = useRolesStore()
const ui = useUiStore()
const listEl = ref<HTMLElement | null>(null)
const error = ref<string | null>(null)
let errorTimer: ReturnType<typeof setTimeout> | undefined
function fail(message: string) {
  clearTimeout(errorTimer)
  error.value = message
  errorTimer = setTimeout(() => (error.value = null), 5000)
}

// Selection lives in the URL (?job=) so it survives reloads and links from Overview.
const selectedId = computed(() => (route.query.job ? Number(route.query.job) : null))
const selectedIndex = computed(() => items.value.findIndex((m) => m.id === selectedId.value))
const selected = computed(() => items.value[selectedIndex.value] ?? null)

function replaceItem(updated: MatchWithJob) {
  items.value = items.value.map((m) => (m.id === updated.id ? { ...m, ...updated } : m))
}

async function select(m: MatchWithJob | null) {
  await router.replace({ query: m ? { job: String(m.id) } : {} })
  if (!m) return
  nextTick(() => listEl.value?.querySelector(`[data-id="${m.id}"]`)?.scrollIntoView({ block: 'nearest' }))
  // Opening a new job marks it seen.
  if (m.status === 'new') {
    replaceItem({ ...m, status: 'seen' })
    api.matches.update(m.id, { status: 'seen' }).then(() => roles.load()).catch(() => {})
  }
}

/** Select the first job, if none is selected. Parents call this on wide screens after loading. */
function selectFirstIfNone() {
  if (!selected.value && items.value.length) select(items.value[0]!)
}
defineExpose({ selectFirstIfNone })

// --- Status changes, with undo ---------------------------------------------
const toast = ref<{ text: string; undo: () => void } | null>(null)
let toastTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => {
  clearTimeout(toastTimer)
  clearTimeout(errorTimer)
})

const toastText: Partial<Record<MatchStatus, string>> = {
  saved: 'Saved',
  applied: 'Marked as applied',
  dismissed: 'Dismissed',
  seen: 'Status cleared',
}

async function setStatus(m: MatchWithJob, status: MatchStatus, opts: { undoable?: boolean } = { undoable: true }) {
  const previous = m.status
  const index = items.value.findIndex((x) => x.id === m.id)
  error.value = null
  try {
    const updated = await api.matches.update(m.id, { status })
    if (props.keep(updated)) replaceItem(updated)
    else {
      // Leaving this list: drop it and move the selection to the next job.
      const next = items.value[index + 1] ?? items.value[index - 1] ?? null
      items.value = items.value.filter((x) => x.id !== m.id)
      if (selectedId.value === m.id) select(next)
    }
    roles.load()
    if (opts.undoable) {
      showToast(toastText[status] ?? 'Updated', async () => {
        const restored = await api.matches.update(m.id, { status: previous })
        if (items.value.some((x) => x.id === m.id)) replaceItem(restored)
        else {
          const copy = [...items.value]
          copy.splice(Math.min(index, copy.length), 0, restored)
          items.value = copy
        }
        select(restored)
        roles.load()
      })
    }
  } catch (e) {
    fail(e instanceof Error ? e.message : 'Could not update job')
  }
}

function showToast(text: string, undo: () => Promise<void>) {
  clearTimeout(toastTimer)
  toast.value = {
    text,
    undo: () => {
      toast.value = null
      undo().catch(() => fail('Undo failed'))
    },
  }
  toastTimer = setTimeout(() => (toast.value = null), 5000)
}

async function saveNotes(m: MatchWithJob, notes: string) {
  try {
    replaceItem(await api.matches.update(m.id, { notes }))
  } catch {
    fail('Could not save notes')
  }
}

// --- Keyboard shortcuts ------------------------------------------------------
function typingInField(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null
  return !!el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))
}

function move(delta: number) {
  if (!items.value.length) return
  const i = selectedIndex.value < 0 ? (delta > 0 ? -1 : items.value.length) : selectedIndex.value
  const next = items.value[Math.max(0, Math.min(items.value.length - 1, i + delta))]
  if (next) select(next)
}

function toggle(status: MatchStatus) {
  const m = selected.value
  if (m) setStatus(m, m.status === status ? 'seen' : status)
}

onKeyStroke((e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || ui.paletteOpen || typingInField(e)) return
  const actions: Record<string, () => void> = {
    j: () => move(1),
    ArrowDown: () => move(1),
    k: () => move(-1),
    ArrowUp: () => move(-1),
    s: () => toggle('saved'),
    a: () => toggle('applied'),
    d: () => toggle('dismissed'),
    o: () => selected.value && window.open(selected.value.job.url, '_blank', 'noopener'),
    u: () => toast.value?.undo(),
    Escape: () => select(null),
  }
  const action = actions[e.key]
  if (action) {
    e.preventDefault()
    action()
  }
})
</script>

<template>
  <div class="relative flex min-h-0 flex-1">
    <!-- List -->
    <section
      ref="listEl"
      class="w-full overflow-y-auto border-(--border) px-2 py-2 md:w-[23rem] md:shrink-0 md:border-r lg:w-[27rem]"
      :class="selected && 'hidden md:block'"
    >
      <slot v-if="!items.length" name="empty" />
      <template v-else>
        <TransitionGroup tag="ul" name="list" class="relative space-y-0.5">
          <li v-for="m in items" :key="m.id" :data-id="m.id">
            <JobCard :match="m" :selected="m.id === selectedId" :show-role="showRole" @click="select(m)" />
          </li>
        </TransitionGroup>
        <p class="mt-4 mb-2 hidden flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-(--text-faint) md:flex">
          <span><span class="kbd">J</span> <span class="kbd">K</span> move</span>
          <span><span class="kbd">S</span> save</span>
          <span><span class="kbd">A</span> applied</span>
          <span><span class="kbd">D</span> dismiss</span>
          <span><span class="kbd">O</span> open</span>
          <span><span class="kbd">U</span> undo</span>
        </p>
      </template>
    </section>

    <!-- Detail -->
    <section
      class="min-w-0 flex-1 overflow-y-auto bg-(--surface)/60"
      :class="!selected && 'hidden md:block'"
    >
      <template v-if="selected">
        <button
          class="flex items-center gap-1 px-5 pt-4 text-sm text-(--text-muted) hover:text-(--text) md:hidden"
          @click="select(null)"
        >
          <ArrowLeft class="size-4" /> Back to list
        </button>
        <JobDetail
          :key="selected.id"
          :match="selected"
          :show-role="showRole"
          @set-status="(s) => setStatus(selected!, s)"
          @save-notes="(n) => saveNotes(selected!, n)"
        />
      </template>
      <div v-else-if="items.length" class="grid h-full place-items-center p-8 text-center">
        <div>
          <p class="text-sm text-(--text-muted)">Select a job to see the details</p>
          <p class="mt-2 text-[11px] text-(--text-faint)">or press <span class="kbd">J</span> to start</p>
        </div>
      </div>
    </section>

    <!-- Toast -->
    <Transition name="toast">
      <div
        v-if="toast || error"
        class="absolute bottom-5 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-xl border border-(--border-strong) bg-(--surface-3) py-2 pr-2 pl-4 text-sm"
        style="box-shadow: var(--shadow-lg)"
        role="status"
      >
        <template v-if="error"><span class="text-(--danger)">{{ error }}</span></template>
        <template v-else-if="toast">
          <span>{{ toast.text }}</span>
          <button class="btn-ghost h-7 px-2 text-xs" @click="toast.undo()">Undo <span class="kbd">U</span></button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.list-move,
.list-leave-active {
  transition: all 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.list-leave-active {
  position: absolute;
  width: 100%;
}
.list-leave-to {
  opacity: 0;
  transform: translateX(-12px);
}
.toast-enter-active,
.toast-leave-active {
  transition: all 0.2s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translate(-50%, 8px);
}
</style>
