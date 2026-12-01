import { htmlToText } from '../lib/text.js'
import { cachedFeed, getJson } from './http.js'
import type { JobSource, NormalisedJob } from './types.js'

// https://jobicy.com/api/jobs — remote jobs, no key. Filtered server-side to UK-eligible (geo=uk).
// Terms: credit Jobicy with a link and send applicants to the original job URL.
export interface JobicyJob {
  id: number
  url: string
  jobTitle: string
  companyName: string
  jobGeo: string
  jobDescription?: string
  jobExcerpt?: string
  pubDate: string
  salaryMin?: number | null
  salaryMax?: number | null
  salaryCurrency?: string | null
  salaryPeriod?: string | null
}

interface JobicyResponse {
  jobs: JobicyJob[]
}

export function normaliseJobicy(j: JobicyJob): NormalisedJob {
  const annual = !j.salaryPeriod || /year|annual/i.test(j.salaryPeriod)
  return {
    source: 'jobicy',
    externalId: String(j.id),
    url: j.url,
    title: htmlToText(j.jobTitle),
    company: j.companyName?.trim() || 'Unknown',
    location: j.jobGeo ? `Remote · ${j.jobGeo}` : 'Remote',
    workMode: 'remote',
    salaryMin: annual && j.salaryMin ? Math.round(j.salaryMin) : null,
    salaryMax: annual && j.salaryMax ? Math.round(j.salaryMax) : null,
    salaryCurrency: j.salaryCurrency || 'USD',
    description: htmlToText(j.jobDescription || j.jobExcerpt || ''),
    postedAt: j.pubDate ?? null,
  }
}

// Jobicy's tag search is loose, so pull the UK-eligible feed once and filter locally.
const THREE_HOURS = 3 * 60 * 60 * 1000
const loadFeed = cachedFeed(THREE_HOURS, async () => {
  const data = await getJson<JobicyResponse>('https://jobicy.com/api/jobs?geo=uk&count=100')
  return data.jobs.map(normaliseJobicy)
})

export const jobicy: JobSource = {
  id: 'jobicy',
  isConfigured: () => true,
  fetchForRole: () => loadFeed(),
}
