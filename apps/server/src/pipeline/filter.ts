import { annualGbpMax, type RoleSearch, type WorkMode } from '@job-hunter/shared'
import { containsAllTokens, containsTerm, GENERIC_TITLE_WORDS, tokens } from '../lib/text.js'
import type { NormalisedJob } from '../sources/types.js'

export type Candidate = Omit<NormalisedJob, 'workMode'> & { workMode: WorkMode }

export type TitleMatch = { kind: 'full'; keyword: string } | { kind: 'partial'; term: string }

export type FilterResult = { keep: true; titleMatch: TitleMatch } | { keep: false; reason: string }

export const MAX_AGE_DAYS = 30

/**
 * How well the job title matches the role.
 *  full    – every word of a search keyword is in the title
 *  partial – the title contains a bonus skill or a distinctive keyword word
 *            (generic words like "developer" don't count on their own)
 */
export function matchTitle(title: string, role: Pick<RoleSearch, 'keywords' | 'bonusSkills'>): TitleMatch | null {
  const full = role.keywords.find((kw) => containsAllTokens(title, kw))
  if (full) return { kind: 'full', keyword: full }

  const skill = role.bonusSkills.find((s) => containsTerm(title, s))
  if (skill) return { kind: 'partial', term: skill }

  const titleTokens = new Set(tokens(title))
  for (const kw of role.keywords) {
    const distinctive = tokens(kw).find((t) => !GENERIC_TITLE_WORDS.has(t) && titleTokens.has(t))
    if (distinctive) return { kind: 'partial', term: distinctive }
  }
  return null
}

/** Hard filters: decide whether a job is shown for a role at all. */
export function evaluate(job: Candidate, role: RoleSearch, now = new Date()): FilterResult {
  // Employers' own boards only list open roles (often for months), so don't age them out.
  if (job.postedAt && job.source !== 'companies') {
    const ageDays = (now.getTime() - new Date(job.postedAt).getTime()) / 86_400_000
    if (ageDays > MAX_AGE_DAYS) return { keep: false, reason: 'older than 30 days' }
  }

  const excluded = role.excludeKeywords.find((x) => containsTerm(job.title, x))
  if (excluded) return { keep: false, reason: `title contains "${excluded}"` }

  const titleMatch = matchTitle(job.title, role)
  if (!titleMatch) return { keep: false, reason: 'title not relevant' }

  if (job.ukEligible === false) {
    return { keep: false, reason: `not open to UK (${job.location || 'unspecified'})` }
  }

  if (role.remoteMode === 'remote_only' && (job.workMode === 'onsite' || job.workMode === 'hybrid')) {
    return { keep: false, reason: `${job.workMode}, role is remote only` }
  }

  const salary = annualGbpMax(job)
  if (role.minSalary && salary !== null && salary < role.minSalary) {
    return { keep: false, reason: `salary below £${role.minSalary}` }
  }

  return { keep: true, titleMatch }
}
