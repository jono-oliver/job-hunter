import { htmlToText } from '../lib/text.js'
import { cachedFeed, getJson } from './http.js'
import type { JobSource, NormalisedJob } from './types.js'

// https://www.arbeitnow.com/blog/job-board-api — UK endpoint, no key.
// Jobs come straight from employers' applicant-tracking systems. Link back + credit Arbeitnow.
export interface ArbeitnowJob {
  slug: string
  company_name: string
  title: string
  description: string
  remote: boolean
  url: string
  location: string
  created_at: number // unix seconds
}

interface ArbeitnowResponse {
  data: ArbeitnowJob[]
  links: { next: string | null }
}

const PAGES = 3 // 100 jobs per page, newest first

export function normaliseArbeitnow(a: ArbeitnowJob): NormalisedJob {
  return {
    source: 'arbeitnow',
    externalId: a.slug,
    url: a.url,
    title: a.title.trim(),
    company: a.company_name?.trim() || 'Unknown',
    location: a.location ?? '',
    // Only trust an explicit "remote"; otherwise detect hybrid/on-site from the text.
    workMode: a.remote ? 'remote' : null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: 'GBP',
    description: htmlToText(a.description ?? ''),
    postedAt: a.created_at ? new Date(a.created_at * 1000).toISOString() : null,
  }
}

const THREE_HOURS = 3 * 60 * 60 * 1000
const loadFeed = cachedFeed(THREE_HOURS, async () => {
  const out: NormalisedJob[] = []
  let url: string | null = 'https://www.arbeitnow.co.uk/api/job-board-api'
  for (let page = 0; page < PAGES && url; page++) {
    const data: ArbeitnowResponse = await getJson<ArbeitnowResponse>(url)
    out.push(...data.data.map(normaliseArbeitnow))
    url = data.links?.next ?? null
  }
  return out
})

export const arbeitnow: JobSource = {
  id: 'arbeitnow',
  isConfigured: () => true,
  fetchForRole: () => loadFeed(),
}
