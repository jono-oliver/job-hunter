<script setup lang="ts">
import { ref } from 'vue'
import { X } from '@lucide/vue'

const model = defineModel<string[]>({ required: true })
defineProps<{ id: string; placeholder?: string }>()

const draft = ref('')

function commit() {
  const parts = draft.value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const existing = new Set(model.value.map((t) => t.toLowerCase()))
  const added = parts.filter((p) => !existing.has(p.toLowerCase()))
  if (added.length) model.value = [...model.value, ...added]
  draft.value = ''
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ',') {
    e.preventDefault()
    commit()
  } else if (e.key === 'Backspace' && !draft.value && model.value.length) {
    model.value = model.value.slice(0, -1)
  }
}

function remove(i: number) {
  model.value = model.value.filter((_, idx) => idx !== i)
}
</script>

<template>
  <div
    class="flex min-h-9 flex-wrap items-center gap-1.5 rounded-lg border border-(--border) bg-(--surface) px-1.5 py-1 transition-colors hover:border-(--border-strong) focus-within:border-(--accent) focus-within:ring-[3px] focus-within:ring-(--accent)/20"
  >
    <span
      v-for="(tag, i) in model"
      :key="tag"
      class="inline-flex h-6 items-center gap-1 rounded-md bg-(--accent-soft) pr-1 pl-2 text-[13px] font-medium text-(--accent-text)"
    >
      {{ tag }}
      <button type="button" class="rounded p-0.5 opacity-60 hover:bg-(--accent-soft) hover:opacity-100" :aria-label="`Remove ${tag}`" @click="remove(i)">
        <X class="size-3" />
      </button>
    </span>
    <input
      :id="id"
      v-model="draft"
      class="h-7 min-w-32 flex-1 bg-transparent px-1.5 text-sm outline-none placeholder:text-(--text-faint)"
      :placeholder="model.length ? '' : placeholder"
      @keydown="onKeydown"
      @blur="commit"
    />
  </div>
</template>
