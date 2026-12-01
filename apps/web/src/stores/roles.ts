import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { RoleSearchInput, RoleSearchWithCounts } from '@job-hunter/shared'
import { api } from '../api/client'

export const useRolesStore = defineStore('roles', () => {
  const roles = ref<RoleSearchWithCounts[]>([])
  const loaded = ref(false)
  const error = ref<string | null>(null)
  const pipelineCounts = ref({ saved: 0, applied: 0 })

  /** Reload roles (with new/total counts) and the Saved/Applied counts. */
  async function load() {
    try {
      ;[roles.value, pipelineCounts.value] = await Promise.all([api.roles.list(), api.pipeline.counts()])
      error.value = null
    } catch (e) {
      error.value = e instanceof Error ? e.message : 'Could not load roles'
    } finally {
      loaded.value = true
    }
  }

  async function create(input: RoleSearchInput) {
    const role = await api.roles.create(input)
    await load()
    return role
  }

  async function update(id: number, input: Partial<RoleSearchInput>) {
    const role = await api.roles.update(id, input)
    await load()
    return role
  }

  async function remove(id: number) {
    await api.roles.remove(id)
    await load()
  }

  async function move(id: number, direction: -1 | 1) {
    const ids = roles.value.map((r) => r.id)
    const i = ids.indexOf(id)
    const j = i + direction
    if (i < 0 || j < 0 || j >= ids.length) return
    ;[ids[i], ids[j]] = [ids[j]!, ids[i]!]
    roles.value = await api.roles.reorder(ids)
  }

  const byId = (id: number) => roles.value.find((r) => r.id === id)

  async function markSeen(id: number) {
    await api.roles.markSeen(id)
    await load()
  }

  return { roles, loaded, error, pipelineCounts, load, create, update, remove, move, markSeen, byId }
})
