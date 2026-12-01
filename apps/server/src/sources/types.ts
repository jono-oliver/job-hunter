import type { RoleSearch, SourceId, WorkMode } from '@job-hunter/shared'

/** A job as produced by a source adapter, before it is stored. */
export interface NormalisedJob {
  source: SourceId
  externalId: string
  url: string
  title: string
  company: string
  location: string
  /** Set by sources that know for sure (remote boards); otherwise detected from text. */
  workMode: WorkMode | null
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string
  description: string
  postedAt: string | null
  /**
   * Can someone in the UK take this job? Set by sources that know (e.g. a
   * remote job restricted to the US → false). null = assume yes (UK boards).
   */
  ukEligible?: boolean | null
}

export interface JobSource {
  id: SourceId
  isConfigured(): boolean
  /**
   * Fetch candidate jobs for a role. Search APIs (Reed, Adzuna, Himalayas)
   * query with the role's keywords; feed sources (Arbeitnow, Jobicy, RemoteOK,
   * company boards) return their whole cached feed and rely on the pipeline's
   * relevance filter.
   */
  fetchForRole(role: RoleSearch): Promise<NormalisedJob[]>
}
