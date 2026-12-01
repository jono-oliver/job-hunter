import { annualGbpMax, type RoleSearch, type WorkMode } from '@job-hunter/shared'
import { containsTerm } from '../lib/text.js'
import type { Candidate, TitleMatch } from './filter.js'

/** Tune relevance here. Components that don't apply to a role are left out of the maximum. */
export const WEIGHTS = {
  titleFull: 40,
  titlePartial: 20,
  skills: 25,
  /** Matching this many bonus skills earns the full skills score. */
  skillsForFull: 3,
  workMode: { remote: 20, hybrid: 10, unknown: 5, onsite: 0 } satisfies Record<WorkMode, number>,
  salaryMet: 10,
  salaryUnknown: 5,
  fresh24h: 5,
  fresh72h: 3,
}

export interface ScoreResult {
  score: number
  matchedTerms: string[]
}

export function score(job: Candidate, role: RoleSearch, titleMatch: TitleMatch, now = new Date()): ScoreResult {
  let points = 0
  let max = 0
  const matched: string[] = []

  // Title
  max += WEIGHTS.titleFull
  if (titleMatch.kind === 'full') {
    points += WEIGHTS.titleFull
    matched.push(titleMatch.keyword)
  } else {
    points += WEIGHTS.titlePartial
    matched.push(titleMatch.term)
  }

  // Bonus skills
  if (role.bonusSkills.length) {
    const text = `${job.title}\n${job.description}`
    const skills = role.bonusSkills.filter((s) => containsTerm(text, s))
    const target = Math.min(WEIGHTS.skillsForFull, role.bonusSkills.length)
    max += WEIGHTS.skills
    points += WEIGHTS.skills * Math.min(1, skills.length / target)
    for (const s of skills) if (!matched.includes(s)) matched.push(s)
  }

  // Work mode (only matters if the role cares about remote)
  if (role.remoteMode !== 'any') {
    max += WEIGHTS.workMode.remote
    points += WEIGHTS.workMode[job.workMode]
  }
  if (job.workMode === 'remote' || job.workMode === 'hybrid') matched.push(job.workMode)

  // Salary
  if (role.minSalary) {
    max += WEIGHTS.salaryMet
    const salary = annualGbpMax(job)
    if (salary === null) points += WEIGHTS.salaryUnknown
    else if (salary >= role.minSalary) {
      points += WEIGHTS.salaryMet
      matched.push('salary fits')
    }
  }

  // Freshness
  max += WEIGHTS.fresh24h
  if (job.postedAt) {
    const hours = (now.getTime() - new Date(job.postedAt).getTime()) / 3_600_000
    if (hours <= 24) points += WEIGHTS.fresh24h
    else if (hours <= 72) points += WEIGHTS.fresh72h
  }

  return { score: Math.round((points / max) * 100), matchedTerms: matched }
}
