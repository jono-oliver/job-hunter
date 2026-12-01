import type { RoleSearch } from '@job-hunter/shared'
import { htmlToText } from '../lib/text.js'
import { createDailyBudget, createThrottle, getJson, SourceHttpError } from './http.js'
import { buildQueries } from './queries.js'
import type { JobSource, NormalisedJob } from './types.js'

// https://developer.adzuna.com/docs/search
export interface AdzunaJob {
  id: string
  title: string
  description: string
  created: string
  redirect_url: string
  company?: { display_name?: string }
  location?: { display_name?: string }
  salary_min?: number
  salary_max?: number
  salary_is_predicted?: string
}

interface AdzunaResponse {
  results: AdzunaJob[]
  count: number
}

const MILES_TO_KM = 1.609

/*
 * Free Adzuna keys are rate limited (reported as 25/min, 250/day, 1,000/week,
 * 2,500/month). Space requests ≥3s apart (≤20/min) and stop at a daily budget,
 * leaving headroom for manual testing. Override with ADZUNA_DAILY_LIMIT.
 */
const throttle = createThrottle(3_000)
const budget = createDailyBudget(Number(process.env.ADZUNA_DAILY_LIMIT) || 200)
/** Max searches per role per run (keywords × locations can multiply quickly). */
const MAX_QUERIES_PER_ROLE = 6

export function normaliseAdzuna(a: AdzunaJob): NormalisedJob {
  // Adzuna estimates salaries for some listings; only trust advertised ones.
  const advertised = a.salary_is_predicted !== '1'
  return {
    source: 'adzuna',
    externalId: a.id,
    url: a.redirect_url,
    title: htmlToText(a.title),
    company: a.company?.display_name?.trim() || 'Unknown',
    location: a.location?.display_name ?? '',
    workMode: null,
    salaryMin: advertised && a.salary_min ? Math.round(a.salary_min) : null,
    salaryMax: advertised && a.salary_max ? Math.round(a.salary_max) : null,
    salaryCurrency: 'GBP',
    description: htmlToText(a.description),
    postedAt: a.created ?? null,
  }
}

export const adzuna: JobSource = {
  id: 'adzuna',
  isConfigured: () => Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY),

  async fetchForRole(role: RoleSearch) {
    const out: NormalisedJob[] = []
    for (const q of buildQueries(role).slice(0, MAX_QUERIES_PER_ROLE)) {
      if (!budget.take()) {
        if (out.length) break // keep what we got today
        throw new SourceHttpError('Daily Adzuna budget used up; it resets at midnight', 429)
      }
      await throttle()
      const params = new URLSearchParams({
        app_id: process.env.ADZUNA_APP_ID!,
        app_key: process.env.ADZUNA_APP_KEY!,
        what: q.keywords,
        results_per_page: '50',
        max_days_old: '30',
        sort_by: 'date',
        'content-type': 'application/json',
      })
      if (q.location) {
        params.set('where', q.location)
        params.set('distance', String(Math.round(role.radiusMiles * MILES_TO_KM)))
      }
      const data = await getJson<AdzunaResponse>(`https://api.adzuna.com/v1/api/jobs/gb/search/1?${params}`)
      out.push(...data.results.map(normaliseAdzuna))
    }
    return out
  },
}
