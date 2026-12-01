import { eq } from 'drizzle-orm'
import type { AtsId, WatchedCompany, WorkMode } from '@job-hunter/shared'
import { db } from '../db/client.js'
import { watchedCompanies } from '../db/schema.js'
import { htmlToText } from '../lib/text.js'
import { detectWorkMode, ukEligibleFor } from '../pipeline/workMode.js'
import { cachedFeed, getJson } from './http.js'
import type { JobSource, NormalisedJob } from './types.js'

/*
 * Employers' own job boards, read through the public (no-key) APIs of the
 * applicant-tracking systems they use. Every listing is a direct posting.
 *  Greenhouse: https://developers.greenhouse.io/job-board.html
 *  Lever:      https://api.lever.co/v0/postings/{slug}
 *  Ashby:      https://api.ashbyhq.com/posting-api/job-board/{slug}
 */

export interface GreenhouseJob {
  id: number
  title: string
  absolute_url: string
  location?: { name?: string }
  content?: string // HTML, entity-escaped
  first_published?: string
  updated_at?: string
  company_name?: string
}

export interface LeverJob {
  id: string
  text: string
  hostedUrl: string
  categories?: { location?: string; allLocations?: string[] }
  workplaceType?: string // remote | hybrid | onsite | unspecified
  createdAt?: number // ms
  descriptionPlain?: string
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string } | null
}

export interface AshbyJob {
  id: string
  title: string
  location?: string
  secondaryLocations?: { location?: string }[]
  isRemote?: boolean
  workplaceType?: string // Remote | Hybrid | OnSite
  publishedAt?: string
  jobUrl: string
  descriptionPlain?: string
  isListed?: boolean
}

function base(company: WatchedCompany, id: string | number) {
  return { source: 'companies' as const, externalId: `${company.ats}:${company.slug}:${id}`, company: company.name }
}

function toWorkMode(raw: string | undefined, fallback: () => WorkMode): WorkMode {
  const v = raw?.toLowerCase().replace(/[^a-z]/g, '')
  if (v === 'remote') return 'remote'
  if (v === 'hybrid') return 'hybrid'
  if (v === 'onsite' || v === 'inoffice') return 'onsite'
  return fallback()
}

function finish(job: Omit<NormalisedJob, 'ukEligible'>): NormalisedJob {
  const mode = job.workMode ?? detectWorkMode(job.title, job.location, job.description)
  return { ...job, workMode: mode, ukEligible: ukEligibleFor(job.location, mode) }
}

export function normaliseGreenhouse(company: WatchedCompany, g: GreenhouseJob): NormalisedJob {
  const location = g.location?.name ?? ''
  const description = htmlToText(g.content ?? '')
  return finish({
    ...base(company, g.id),
    url: g.absolute_url,
    title: g.title.trim(),
    location,
    workMode: null,
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: 'GBP',
    description,
    postedAt: g.first_published ?? g.updated_at ?? null,
  })
}

export function normaliseLever(company: WatchedCompany, l: LeverJob): NormalisedJob {
  const location = l.categories?.allLocations?.join(' / ') || l.categories?.location || ''
  const description = l.descriptionPlain ?? ''
  const yearly = !l.salaryRange?.interval || /year|annual/i.test(l.salaryRange.interval)
  return finish({
    ...base(company, l.id),
    url: l.hostedUrl,
    title: l.text.trim(),
    location,
    workMode: toWorkMode(l.workplaceType, () => detectWorkMode(l.text, location, description)),
    salaryMin: yearly && l.salaryRange?.min ? Math.round(l.salaryRange.min) : null,
    salaryMax: yearly && l.salaryRange?.max ? Math.round(l.salaryRange.max) : null,
    salaryCurrency: l.salaryRange?.currency || 'GBP',
    description,
    postedAt: l.createdAt ? new Date(l.createdAt).toISOString() : null,
  })
}

export function normaliseAshby(company: WatchedCompany, a: AshbyJob): NormalisedJob {
  const location = [a.location, ...(a.secondaryLocations ?? []).map((s) => s.location)].filter(Boolean).join(' / ')
  const description = a.descriptionPlain ?? ''
  return finish({
    ...base(company, a.id),
    url: a.jobUrl,
    title: a.title.trim(),
    location,
    workMode: toWorkMode(a.workplaceType, () => (a.isRemote ? 'remote' : detectWorkMode(a.title, location, description))),
    salaryMin: null,
    salaryMax: null,
    salaryCurrency: 'GBP',
    description,
    postedAt: a.publishedAt ?? null,
  })
}

/** Fetch one company's open roles from its ATS. */
export async function fetchCompanyJobs(company: WatchedCompany): Promise<NormalisedJob[]> {
  const slug = encodeURIComponent(company.slug)
  switch (company.ats) {
    case 'greenhouse': {
      const data = await getJson<{ jobs: GreenhouseJob[] }>(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`)
      return data.jobs.map((j) => normaliseGreenhouse(company, j))
    }
    case 'lever': {
      const data = await getJson<LeverJob[]>(`https://api.lever.co/v0/postings/${slug}?mode=json`)
      return data.map((j) => normaliseLever(company, j))
    }
    case 'ashby': {
      const data = await getJson<{ jobs: AshbyJob[] }>(`https://api.ashbyhq.com/posting-api/job-board/${slug}`)
      return data.jobs.filter((j) => j.isListed !== false).map((j) => normaliseAshby(company, j))
    }
  }
}

/** Display name for a board (Greenhouse publishes one; others fall back to the slug). */
export async function lookupCompanyName(ats: AtsId, slug: string): Promise<string> {
  if (ats === 'greenhouse') {
    const board = await getJson<{ name?: string }>(`https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}`)
    if (board.name) return board.name
  }
  return slug.replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
}

/**
 * Parse a careers-page URL (or "ats:slug") into an ATS + slug.
 * e.g. https://boards.greenhouse.io/monzo, https://jobs.lever.co/spotify, https://jobs.ashbyhq.com/linear
 */
export function parseCareersUrl(input: string): { ats: AtsId; slug: string } | null {
  const s = input.trim()
  const short = /^(greenhouse|lever|ashby):([\w.-]+)$/i.exec(s)
  if (short) return { ats: short[1]!.toLowerCase() as AtsId, slug: short[2]! }
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`)
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase()
  const first = url.pathname.split('/').filter(Boolean)[0]
  const forParam = url.searchParams.get('for') // boards.greenhouse.io/embed/job_board?for=monzo
  if (/(^|\.)greenhouse\.io$/.test(host)) {
    if (host.startsWith('boards-api.')) {
      const m = /\/boards\/([\w.-]+)/.exec(url.pathname)
      return m ? { ats: 'greenhouse', slug: m[1]! } : null
    }
    const slug = forParam ?? (first && first !== 'embed' ? first : null)
    return slug ? { ats: 'greenhouse', slug } : null
  }
  if (/(^|\.)lever\.co$/.test(host)) {
    if (host.startsWith('api.')) {
      const m = /\/postings\/([\w.-]+)/.exec(url.pathname)
      return m ? { ats: 'lever', slug: m[1]! } : null
    }
    return first ? { ats: 'lever', slug: first } : null
  }
  if (/(^|\.)ashbyhq\.com$/.test(host)) {
    if (host.startsWith('api.')) {
      const m = /\/job-board\/([\w.-]+)/.exec(url.pathname)
      return m ? { ats: 'ashby', slug: m[1]! } : null
    }
    return first ? { ats: 'ashby', slug: first } : null
  }
  return null
}

// All watched companies are fetched once and shared by every role in a run.
const ONE_HOUR = 60 * 60 * 1000
let loadAll = makeLoader()
function makeLoader() {
  return cachedFeed(ONE_HOUR, async () => {
    const list = db.select().from(watchedCompanies).where(eq(watchedCompanies.enabled, true)).all()
    const results = await Promise.allSettled(list.map(fetchCompanyJobs))
    const failed = list.filter((_, i) => results[i]!.status === 'rejected').map((c) => c.name)
    const jobs = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    if (failed.length && failed.length === list.length) throw new Error(`Could not reach: ${failed.join(', ')}`)
    return jobs
  })
}
/** Call after the watch list changes so the next fetch sees it. */
export function invalidateCompanyCache() {
  loadAll = makeLoader()
}

export const companies: JobSource = {
  id: 'companies',
  isConfigured: () => true,
  fetchForRole: () => loadAll(),
}
