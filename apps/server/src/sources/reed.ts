import type { RoleSearch } from '@job-hunter/shared'
import { decodeEntities } from '../lib/text.js'
import { getJson } from './http.js'
import { buildQueries } from './queries.js'
import type { JobSource, NormalisedJob } from './types.js'

// https://www.reed.co.uk/developers/jobseeker
export interface ReedJob {
  jobId: number
  employerName: string | null
  jobTitle: string
  locationName: string | null
  minimumSalary: number | null
  maximumSalary: number | null
  currency: string | null
  date: string // dd/mm/yyyy
  jobDescription: string
  jobUrl: string
}

interface ReedResponse {
  results: ReedJob[]
  totalResults: number
}

/** Reed dates are dd/mm/yyyy. */
function parseReedDate(d: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(d)
  return m ? `${m[3]}-${m[2]}-${m[1]}T00:00:00.000Z` : null
}

export function normaliseReed(r: ReedJob): NormalisedJob {
  return {
    source: 'reed',
    externalId: String(r.jobId),
    url: r.jobUrl,
    title: decodeEntities(r.jobTitle).trim(),
    company: decodeEntities(r.employerName ?? 'Unknown').trim(),
    location: r.locationName ?? '',
    workMode: null,
    salaryMin: r.minimumSalary || null, // Reed uses 0 for "not stated"
    salaryMax: r.maximumSalary || null,
    salaryCurrency: r.currency || 'GBP',
    description: decodeEntities(r.jobDescription).trim(),
    postedAt: parseReedDate(r.date),
  }
}

export const reed: JobSource = {
  id: 'reed',
  isConfigured: () => Boolean(process.env.REED_API_KEY),

  async fetchForRole(role: RoleSearch) {
    const auth = `Basic ${Buffer.from(`${process.env.REED_API_KEY}:`).toString('base64')}`
    const out: NormalisedJob[] = []
    for (const q of buildQueries(role)) {
      const params = new URLSearchParams({ keywords: q.keywords, resultsToTake: '100' })
      if (q.location) {
        params.set('locationName', q.location)
        params.set('distanceFromLocation', String(role.radiusMiles))
      }
      const data = await getJson<ReedResponse>(`https://www.reed.co.uk/api/1.0/search?${params}`, {
        authorization: auth,
      })
      out.push(...data.results.map(normaliseReed))
    }
    return out
  },
}
