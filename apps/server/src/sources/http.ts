const USER_AGENT = 'job-hunter-personal/0.1 (personal job search dashboard)'

export class SourceHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

export async function getJson<T>(url: string, headers: Record<string, string> = {}, timeoutMs = 20_000): Promise<T> {
  const res = await fetch(url, {
    headers: { 'user-agent': USER_AGENT, accept: 'application/json', ...headers },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!res.ok) {
    const hint =
      res.status === 401 || res.status === 403
        ? ' (check the API key)'
        : res.status === 429
          ? ' (rate limited by the provider, try again later)'
          : ''
    throw new SourceHttpError(`HTTP ${res.status}${hint}`, res.status)
  }
  return (await res.json()) as T
}

/**
 * Cache a whole-feed fetch so several roles (and repeated "Fetch now" presses)
 * share one request and we stay polite to free APIs.
 */
export function cachedFeed<T>(ttlMs: number, load: () => Promise<T>) {
  let cached: { at: number; value: Promise<T> } | null = null
  return () => {
    if (!cached || Date.now() - cached.at > ttlMs) {
      const value = load()
      cached = { at: Date.now(), value }
      // Don't cache failures.
      value.catch(() => {
        if (cached?.value === value) cached = null
      })
    }
    return cached.value
  }
}

/**
 * Space calls out to at most one per `intervalMs` (queued in order), so we stay
 * under a provider's per-minute limit even when several roles fetch at once.
 */
export function createThrottle(intervalMs: number) {
  let next = 0
  return async function wait() {
    const now = Date.now()
    const at = Math.max(now, next)
    next = at + intervalMs
    if (at > now) await new Promise((r) => setTimeout(r, at - now))
  }
}

/** Simple per-day call budget (resets at local midnight; in-memory). */
export function createDailyBudget(limit: number) {
  let day = ''
  let used = 0
  return {
    take(): boolean {
      const today = new Date().toDateString()
      if (today !== day) {
        day = today
        used = 0
      }
      if (used >= limit) return false
      used++
      return true
    },
    get remaining() {
      return new Date().toDateString() === day ? Math.max(0, limit - used) : limit
    },
  }
}
