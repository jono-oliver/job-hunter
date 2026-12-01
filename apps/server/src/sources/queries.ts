import type { RoleSearch } from '@job-hunter/shared'

export interface SearchQuery {
  keywords: string
  /** Undefined = UK-wide. */
  location?: string
}

const MAX_QUERIES_PER_ROLE = 12

/**
 * Turn a role into concrete search-API queries.
 *  - remote modes add a UK-wide "<keyword> remote" query
 *  - remote_only also searches the plain keyword UK-wide: few listings use the
 *    word "remote" in a way the boards' search matches, so "<kw> remote" alone
 *    finds very little. The work-mode filter then drops on-site/hybrid jobs.
 *  - other modes search each location (or UK-wide if none given)
 */
export function buildQueries(role: Pick<RoleSearch, 'keywords' | 'locations' | 'remoteMode'>): SearchQuery[] {
  const queries: SearchQuery[] = []
  for (const kw of role.keywords) {
    if (role.remoteMode !== 'any') queries.push({ keywords: `${kw} remote` })
    if (role.remoteMode === 'remote_only' || !role.locations.length) queries.push({ keywords: kw })
    else for (const location of role.locations) queries.push({ keywords: kw, location })
  }
  return queries.slice(0, MAX_QUERIES_PER_ROLE)
}
