import type {
  MatchFilters,
  MatchStatus,
  MatchWithJob,
  RoleSearch,
  RoleSearchInput,
  RoleSearchWithCounts,
  RunStatus,
  SourceId,
  Stats,
  WatchedCompany,
} from '@job-hunter/shared'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly issues: { path: (string | number)[]; message: string }[] = [],
  ) {
    super(message)
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? res.statusText, res.status, data.issues)
  return data as T
}

export const api = {
  roles: {
    list: () => request<RoleSearchWithCounts[]>('GET', '/roles'),
    get: (id: number) => request<RoleSearch>('GET', `/roles/${id}`),
    create: (input: RoleSearchInput) => request<RoleSearch>('POST', '/roles', input),
    update: (id: number, input: Partial<RoleSearchInput>) =>
      request<RoleSearch>('PATCH', `/roles/${id}`, input),
    remove: (id: number) => request<void>('DELETE', `/roles/${id}`),
    reorder: (ids: number[]) => request<RoleSearchWithCounts[]>('PUT', '/roles/order', { ids }),
    markSeen: (id: number) => request<{ updated: number }>('POST', `/roles/${id}/mark-seen`),
  },
  sources: {
    configured: () => request<Record<SourceId, boolean>>('GET', '/sources'),
  },
  matches: {
    forRole: (roleId: number, filters: MatchFilters = {}) => {
      const params = new URLSearchParams()
      for (const [k, v] of Object.entries(filters)) if (v !== undefined && v !== '') params.set(k, String(v))
      return request<MatchWithJob[]>('GET', `/roles/${roleId}/matches?${params}`)
    },
    top: (limit = 10) => request<MatchWithJob[]>('GET', `/matches/top?limit=${limit}`),
    update: (id: number, update: { status?: MatchStatus; notes?: string }) =>
      request<MatchWithJob>('PATCH', `/matches/${id}`, update),
  },
  pipeline: {
    list: (status: 'saved' | 'applied') => request<MatchWithJob[]>('GET', `/pipeline/${status}`),
    counts: () => request<{ saved: number; applied: number }>('GET', '/pipeline/counts'),
  },
  stats: () => request<Stats>('GET', '/stats'),
  companies: {
    list: () => request<WatchedCompany[]>('GET', '/companies'),
    add: (url: string) => request<WatchedCompany & { openRoles: number }>('POST', '/companies', { url }),
    update: (id: number, input: Partial<Pick<WatchedCompany, 'name' | 'enabled'>>) =>
      request<WatchedCompany>('PATCH', `/companies/${id}`, input),
    remove: (id: number) => request<void>('DELETE', `/companies/${id}`),
  },
  runs: {
    status: () => request<RunStatus>('GET', '/runs/status'),
    start: (roleId?: number) => request<RunStatus>('POST', '/runs', roleId === undefined ? {} : { roleId }),
  },
}
