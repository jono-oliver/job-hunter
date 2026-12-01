<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  REMOTE_MODE_LABELS,
  REMOTE_MODES,
  SOURCE_IDS,
  SOURCE_LABELS,
  type RoleSearchInput,
} from '@job-hunter/shared'
import { api, ApiError } from '../api/client'
import { useRolesStore } from '../stores/roles'
import TagInput from '../components/TagInput.vue'
import { Check } from '@lucide/vue'

const props = defineProps<{ id?: number }>()
const router = useRouter()
const store = useRolesStore()
const isEdit = computed(() => props.id !== undefined)

const form = reactive<RoleSearchInput>({
  name: '',
  keywords: [],
  bonusSkills: [],
  excludeKeywords: [],
  locations: [],
  radiusMiles: 20,
  remoteMode: 'remote_preferred',
  minSalary: null,
  sources: [...SOURCE_IDS],
  enabled: true,
})
const loading = ref(isEdit.value)
const saving = ref(false)
const error = ref<string | null>(null)

onMounted(async () => {
  if (props.id === undefined) return
  try {
    const { id: _id, sortOrder: _s, ...role } = await api.roles.get(props.id)
    Object.assign(form, role)
  } catch {
    error.value = 'Role not found'
  } finally {
    loading.value = false
  }
})

async function save() {
  saving.value = true
  error.value = null
  try {
    const role = isEdit.value ? await store.update(props.id!, form) : await store.create(form)
    router.push(`/roles/${role.id}`)
  } catch (e) {
    error.value =
      e instanceof ApiError && e.issues.length
        ? e.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join(' · ')
        : e instanceof Error
          ? e.message
          : 'Save failed'
  } finally {
    saving.value = false
  }
}

async function remove() {
  if (!props.id || !confirm(`Delete "${form.name}" and all its matched jobs?`)) return
  await store.remove(props.id)
  router.push('/')
}

const label = 'mb-1.5 block text-[13px] font-medium'
const hint = 'mt-1.5 text-xs text-(--text-faint)'

const remoteBlurb: Record<string, string> = {
  remote_only: 'Hide on-site and hybrid roles',
  remote_preferred: 'Show everything, rank remote first',
  any: 'Work mode does not affect score',
}
</script>

<template>
  <div class="mx-auto max-w-2xl px-4 py-8 md:px-8 md:py-10">
    <header class="mb-8 animate-rise">
      <p class="eyebrow">{{ isEdit ? 'Edit role' : 'New role' }}</p>
      <h1 class="mt-2 font-display text-3xl font-semibold tracking-[-0.03em]">
        {{ isEdit ? form.name || 'Edit role' : 'What are you looking for?' }}
      </h1>
    </header>

    <p v-if="loading" class="text-(--text-muted)">Loading…</p>

    <form v-else class="animate-rise space-y-6" style="animation-delay: 40ms" @submit.prevent="save">
      <section class="panel space-y-5 p-5 md:p-6">
        <h2 class="eyebrow">The role</h2>
        <div>
          <label :class="label" for="name">Name</label>
          <input id="name" v-model="form.name" class="input" placeholder="Senior Frontend Developer" required />
          <p :class="hint">Shown in the side nav.</p>
        </div>
        <div>
          <label :class="label" for="keywords">Search keywords</label>
          <TagInput id="keywords" v-model="form.keywords" placeholder="e.g. frontend developer, vue developer" />
          <p :class="hint">Each keyword is its own search. A match in the job title scores highest. Press Enter or comma to add.</p>
        </div>
        <div>
          <label :class="label" for="bonus">Bonus skills</label>
          <TagInput id="bonus" v-model="form.bonusSkills" placeholder="e.g. vue, typescript, tailwind" />
          <p :class="hint">Boost the score when found anywhere in the listing.</p>
        </div>
        <div>
          <label :class="label" for="exclude">Exclude keywords</label>
          <TagInput id="exclude" v-model="form.excludeKeywords" placeholder="e.g. junior, graduate, php" />
          <p :class="hint">Jobs with any of these in the title are hidden.</p>
        </div>
      </section>

      <section class="panel space-y-5 p-5 md:p-6">
        <h2 class="eyebrow">Where &amp; how</h2>
        <fieldset>
          <legend :class="label">Remote preference</legend>
          <div class="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label
              v-for="mode in REMOTE_MODES"
              :key="mode"
              class="relative flex cursor-pointer flex-col gap-0.5 rounded-xl border p-3 transition-colors"
              :class="
                form.remoteMode === mode
                  ? 'border-(--accent) bg-(--accent-soft)'
                  : 'border-(--border) hover:border-(--border-strong) hover:bg-(--surface-2)'
              "
            >
              <input v-model="form.remoteMode" type="radio" :value="mode" class="sr-only" />
              <span class="text-[13px] font-semibold" :class="form.remoteMode === mode && 'text-(--accent-text)'">
                {{ REMOTE_MODE_LABELS[mode] }}
              </span>
              <span class="text-xs text-(--text-faint)">{{ remoteBlurb[mode] }}</span>
              <span
                class="absolute top-3 right-3 grid size-4 place-items-center rounded-full border"
                :class="form.remoteMode === mode ? 'border-(--accent) bg-(--accent)' : 'border-(--border-strong)'"
              >
                <span v-if="form.remoteMode === mode" class="size-1.5 rounded-full bg-white" />
              </span>
            </label>
          </div>
        </fieldset>

        <div class="grid gap-4 sm:grid-cols-[1fr_7rem]">
          <div>
            <label :class="label" for="locations">Locations</label>
            <TagInput id="locations" v-model="form.locations" placeholder="e.g. Manchester, Leeds" />
            <p :class="hint">For on-site/hybrid roles on Reed &amp; Adzuna. Leave empty for UK-wide.</p>
          </div>
          <div>
            <label :class="label" for="radius">Radius (mi)</label>
            <input id="radius" v-model.number="form.radiusMiles" type="number" min="0" max="200" class="input font-mono" />
          </div>
        </div>

        <div>
          <label :class="label" for="salary">Minimum salary</label>
          <div class="relative">
            <span class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-(--text-faint)">£</span>
            <input
              id="salary"
              :value="form.minSalary ?? ''"
              type="number"
              min="0"
              step="1000"
              class="input pl-7 font-mono"
              placeholder="Optional"
              @input="form.minSalary = ($event.target as HTMLInputElement).value ? Number(($event.target as HTMLInputElement).value) : null"
            />
          </div>
          <p :class="hint">Jobs advertising a maximum below this are hidden. Jobs with no salary listed are kept.</p>
        </div>
      </section>

      <section class="panel space-y-4 p-5 md:p-6">
        <h2 class="eyebrow">Sources</h2>
        <div class="flex flex-wrap gap-2">
          <label
            v-for="s in SOURCE_IDS"
            :key="s"
            class="inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[13px] font-medium transition-colors"
            :class="
              form.sources.includes(s)
                ? 'border-(--accent) bg-(--accent-soft) text-(--accent-text)'
                : 'border-(--border) text-(--text-muted) hover:border-(--border-strong)'
            "
          >
            <input v-model="form.sources" type="checkbox" :value="s" class="sr-only" />
            <Check v-if="form.sources.includes(s)" class="size-3.5" />
            {{ SOURCE_LABELS[s] }}
          </label>
        </div>
        <label class="flex cursor-pointer items-center gap-3 text-sm">
          <button
            type="button"
            role="switch"
            :aria-checked="form.enabled"
            class="relative h-5 w-9 shrink-0 rounded-full transition-colors"
            :class="form.enabled ? 'bg-(--accent)' : 'bg-(--surface-3)'"
            @click="form.enabled = !form.enabled"
          >
            <span class="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform" :class="form.enabled && 'translate-x-4'" />
          </button>
          Include in the daily fetch
        </label>
      </section>

      <p v-if="error" class="rounded-xl border border-(--danger)/30 bg-(--danger)/10 px-4 py-3 text-sm text-(--danger)">
        {{ error }}
      </p>

      <div class="flex items-center gap-2 pt-1">
        <button type="submit" :disabled="saving" class="btn-primary">
          {{ saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create role' }}
        </button>
        <button type="button" class="btn-ghost" @click="router.back()">Cancel</button>
        <button v-if="isEdit" type="button" class="ml-auto text-[13px] font-medium text-(--danger) hover:underline" @click="remove">
          Delete role
        </button>
      </div>
    </form>
  </div>
</template>
