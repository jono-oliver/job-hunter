import type { RoleSearch } from '@job-hunter/shared'
import { htmlToText } from '../lib/text.js'
import { getJson } from './http.js'
import type { JobSource, NormalisedJob } from './types.js'

// https://himalayas.app/jobs/api — remote jobs, no key. Search filtered to UK-eligible roles.
export interface HimalayasJob {
  title: string
  excerpt?: string
  description?: string
  companyName: string
  minSalary: number | null
  maxSalary: number | null
  currency: string | null
  salaryPeriod?: string | null
  locationRestrictions: string[]
  pubDate: number // unix seconds
  applicationLink: string
  guid: string
}

interface HimalayasResponse {
  jobs: HimalayasJob[]
  totalCount: number
}

export function normaliseHimalayas(h: HimalayasJob): NormalisedJob {
  const restrictions = h.locationRestrictions ?? []
  const annual = !h.salaryPeriod || /year|annual/i.test(h.salaryPeriod)
  return {
    source: 'himalayas',
    externalId: h.guid,
    url: h.guid, // canonical listing page (applicationLink adds tracking params)
    title: h.title.trim(),
    company: h.companyName?.trim() || 'Unknown',
    location: restrictions.length === 0 ? 'Worldwide' : restrictions.length > 3 ? `${restrictions.length} countries` : restrictions.join(', '),
    workMode: 'remote',
    salaryMin: annual && h.minSalary ? Math.round(h.minSalary) : null,
    salaryMax: annual && h.maxSalary ? Math.round(h.maxSalary) : null,
    salaryCurrency: h.currency || 'USD',
    description: htmlToText(h.description || h.excerpt || ''),
    postedAt: h.pubDate ? new Date(h.pubDate * 1000).toISOString() : null,
    // Himalayas lists exactly which countries can apply; empty means anywhere.
    ukEligible: restrictions.length === 0 || restrictions.includes('United Kingdom'),
  }
}

export const himalayas: JobSource = {
  id: 'himalayas',
  isConfigured: () => true,

  async fetchForRole(role: RoleSearch) {
    const out: NormalisedJob[] = []
    for (const kw of role.keywords.slice(0, 4)) {
      const params = new URLSearchParams({ q: kw, country: 'United Kingdom' })
      const data = await getJson<HimalayasResponse>(`https://himalayas.app/jobs/api/search?${params}`)
      out.push(...data.jobs.map(normaliseHimalayas))
    }
    return out
  },
}
