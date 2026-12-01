import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { FetchRun } from '@job-hunter/shared'
import { api, ApiError } from '../api/client'
import { useRolesStore } from './roles'

export const useRunsStore = defineStore('runs', () => {
  const running = ref(false)
  const latest = ref<FetchRun | null>(null)
  /** Increments each time a run finishes, so views can reload their data. */
  const completedCount = ref(0)
  const error = ref<string | null>(null)
  let timer: ReturnType<typeof setTimeout> | null = null

  async function refresh() {
    const status = await api.runs.status()
    const wasRunning = running.value
    running.value = status.running
    latest.value = status.latest
    if (status.running) schedulePoll()
    else if (wasRunning) {
      completedCount.value++
      await useRolesStore().load()
    }
  }

  function schedulePoll() {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => refresh().catch(() => schedulePoll()), 1500)
  }

  async function start(roleId?: number) {
    error.value = null
    try {
      const status = await api.runs.start(roleId)
      running.value = status.running
      latest.value = status.latest
    } catch (e) {
      // 409 = a run is already going (e.g. the daily one); just follow it.
      if (!(e instanceof ApiError && e.status === 409)) {
        error.value = e instanceof Error ? e.message : 'Could not start fetch'
        return
      }
      running.value = true
    }
    schedulePoll()
  }

  return { running, latest, completedCount, error, refresh, start }
})
