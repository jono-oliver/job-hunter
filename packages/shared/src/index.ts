export const SOURCE_IDS = ['reed', 'adzuna', 'arbeitnow', 'himalayas', 'jobicy', 'remoteok', 'companies'] as const
export type SourceId = (typeof SOURCE_IDS)[number]

export const SOURCE_LABELS: Record<SourceId, string> = {
  reed: 'Reed',
  adzuna: 'Adzuna',
  arbeitnow: 'Arbeitnow',
  himalayas: 'Himalayas',
  jobicy: 'Jobicy',
  remoteok: 'RemoteOK',
  companies: 'Company boards',
}

/** Applicant-tracking systems whose public job boards we can read without a key. */
export const ATS_IDS = ['greenhouse', 'lever', 'ashby'] as const
export type AtsId = (typeof ATS_IDS)[number]

export const ATS_LABELS: Record<AtsId, string> = {
  greenhouse: 'Greenhouse',
  lever: 'Lever',
  ashby: 'Ashby',
}

/** A company whose careers page is checked on every fetch. */
export interface WatchedCompany {
  id: number
  ats: AtsId
  /** The board token/slug in the careers URL, e.g. "monzo". */
  slug: string
  name: string
  enabled: boolean
}

export const REMOTE_MODES = ['remote_only', 'remote_preferred', 'any'] as const
export type RemoteMode = (typeof REMOTE_MODES)[number]

export const REMOTE_MODE_LABELS: Record<RemoteMode, string> = {
  remote_only: 'Remote only',
  remote_preferred: 'Remote preferred',
  any: 'Any',
}

export type WorkMode = 'remote' | 'hybrid' | 'onsite' | 'unknown'

export const MATCH_STATUSES = ['new', 'seen', 'saved', 'applied', 'dismissed'] as const
export type MatchStatus = (typeof MATCH_STATUSES)[number]

export interface RoleSearch {
  id: number
  name: string
  /** Terms sent to the job APIs and matched against the job title. */
  keywords: string[]
  /** Skills that boost the score when found in the title or description. */
  bonusSkills: string[]
  /** Jobs containing any of these in the title are dropped. */
  excludeKeywords: string[]
  locations: string[]
  radiusMiles: number
  remoteMode: RemoteMode
  minSalary: number | null
  sources: SourceId[]
  enabled: boolean
  sortOrder: number
}

export type RoleSearchInput = Omit<RoleSearch, 'id' | 'sortOrder'>

export interface RoleSearchWithCounts extends RoleSearch {
  newCount: number
  totalCount: number
}

export interface Job {
  id: number
  source: SourceId
  externalId: string
  url: string
  title: string
  company: string
  location: string
  workMode: WorkMode
  salaryMin: number | null
  salaryMax: number | null
  /** ISO currency code. Reed/Adzuna are GBP; the remote boards are usually USD. */
  salaryCurrency: string
  description: string
  postedAt: string | null
  firstSeenAt: string
}

export interface Match {
  id: number
  jobId: number
  roleSearchId: number
  status: MatchStatus
  score: number
  matchedTerms: string[]
  notes: string
  statusChangedAt: string
}

export interface MatchWithJob extends Match {
  job: Job
  roleSearchName?: string
}

export interface SourceRunStat {
  /** Listings returned by the source. */
  fetched: number
  /** Listings that passed relevance + filters for at least one role. */
  kept: number
  error?: string
}

export interface FetchRun {
  id: number
  startedAt: string
  finishedAt: string | null
  sourceStats: Partial<Record<SourceId, SourceRunStat>>
  newJobs: number
}

export interface RunStatus {
  running: boolean
  latest: FetchRun | null
}

export interface MatchFilters {
  status?: MatchStatus | 'active'
  workMode?: WorkMode
  minScore?: number
  source?: SourceId
  q?: string
}


export * from './salary'

export interface Stats {
  /** Local dates (YYYY-MM-DD), oldest first. */
  days: string[]
  /** Jobs discovered per day for each role, aligned with `days`. */
  roles: { id: number; daily: number[] }[]
  totals: {
    newCount: number
    saved: number
    applied: number
    /** Non-dismissed matches across enabled roles. */
    active: number
    /** 0–1 share of active matches that are remote. */
    remoteShare: number
    avgScore: number
    /** Active matches scoring 75+. */
    strong: number
    foundToday: number
  }
}
