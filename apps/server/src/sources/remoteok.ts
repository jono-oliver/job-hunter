import { htmlToText } from '../lib/text.js'
import { openToUk } from '../pipeline/workMode.js'
import { cachedFeed, getJson } from './http.js'
import type { JobSource, NormalisedJob } from './types.js'

// https://remoteok.com/api — first element is a legal notice; must link back + credit Remote OK.
export interface RemoteOkJob {
  id: string
  date: string
  company: string
  position: string
  location: string
  description: string
  url: string
  salary_min?: number
  salary_max?: number
}

export function normaliseRemoteOk(r: RemoteOkJob): NormalisedJob {
  return {
    source: 'remoteok',
    externalId: String(r.id),
    url: r.url,
    title: htmlToText(r.position),
    company: r.company?.trim() || 'Unknown',
    location: r.location ?? '',
    workMode: 'remote',
    salaryMin: r.salary_min || null,
    salaryMax: r.salary_max || null,
    salaryCurrency: 'USD',
    description: htmlToText(r.description ?? ''),
    postedAt: r.date ?? null,
    ukEligible: openToUk(r.location ?? ''),
  }
}

const SIX_HOURS = 6 * 60 * 60 * 1000
const loadFeed = cachedFeed(SIX_HOURS, async () => {
  const data = await getJson<unknown[]>('https://remoteok.com/api')
  return data
    .filter((j): j is RemoteOkJob => typeof j === 'object' && j !== null && 'position' in j)
    .map(normaliseRemoteOk)
})

export const remoteok: JobSource = {
  id: 'remoteok',
  isConfigured: () => true,
  fetchForRole: () => loadFeed(),
}
