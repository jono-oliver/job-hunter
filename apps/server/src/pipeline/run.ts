import { and, desc, eq } from 'drizzle-orm'
import type { RoleSearch, SourceId, SourceRunStat } from '@job-hunter/shared'
import { db } from '../db/client.js'
import { fetchRuns, jobs, matches, roleSearches } from '../db/schema.js'
import { fingerprint } from '../lib/text.js'
import { sources } from '../sources/index.js'
import type { NormalisedJob } from '../sources/types.js'
import { evaluate, type Candidate } from './filter.js'
import { score } from './score.js'
import { detectWorkMode } from './workMode.js'

type Log = { info: (msg: string) => void; warn: (msg: string) => void }

let running: Promise<unknown> | null = null

export const isRunning = () => running !== null

/**
 * Start a fetch run in the background. Returns false if one is already going.
 * Pass roleId to fetch a single role (even if paused); otherwise all enabled roles.
 */
export function startRun(log: Log, roleId?: number): boolean {
  if (running) return false
  running = runFetch(log, roleId)
    .catch((err) => log.warn(`Fetch run failed: ${err instanceof Error ? err.message : err}`))
    .finally(() => {
      running = null
    })
  return true
}

export async function runFetch(log: Log, roleId?: number): Promise<{ runId: number; newJobs: number }> {
  const run = db.insert(fetchRuns).values({ sourceStats: {} }).returning().get()
  const roles = db
    .select()
    .from(roleSearches)
    .where(roleId === undefined ? eq(roleSearches.enabled, true) : eq(roleSearches.id, roleId))
    .all()

  const fetchedIds = new Map<SourceId, Set<string>>()
  const keptIds = new Map<SourceId, Set<string>>()
  const errors = new Map<SourceId, string>()
  let newJobs = 0

  try {
    for (const role of roles) {
      const candidates: NormalisedJob[] = []

      // Fetch from each source in parallel; one failing source doesn't stop the others.
      await Promise.all(
        role.sources.map(async (id) => {
          const source = sources[id]
          if (!source) return // source removed since the role was saved
          if (!source.isConfigured()) {
            errors.set(id, 'No API key set')
            return
          }
          try {
            const found = await source.fetchForRole(role)
            const seen = fetchedIds.get(id) ?? new Set()
            found.forEach((j) => seen.add(j.externalId))
            fetchedIds.set(id, seen)
            candidates.push(...found)
          } catch (err) {
            const msg = err instanceof Error ? err.message : String(err)
            errors.set(id, msg)
            log.warn(`[${id}] ${role.name}: ${msg}`)
          }
        }),
      )

      newJobs += saveForRole(role, candidates, keptIds)
    }
  } finally {
    const stats: Partial<Record<SourceId, SourceRunStat>> = {}
    const ids = new Set<SourceId>([...fetchedIds.keys(), ...errors.keys()])
    for (const id of ids) {
      stats[id] = {
        fetched: fetchedIds.get(id)?.size ?? 0,
        kept: keptIds.get(id)?.size ?? 0,
        ...(errors.has(id) ? { error: errors.get(id) } : {}),
      }
    }
    db.update(fetchRuns)
      .set({ finishedAt: new Date().toISOString(), sourceStats: stats, newJobs })
      .where(eq(fetchRuns.id, run.id))
      .run()
  }

  log.info(`Fetch run ${run.id}: ${roles.length} role(s), ${newJobs} new matches`)
  return { runId: run.id, newJobs }
}

/** Filter, score and store one role's candidates. Returns the number of new matches. */
function saveForRole(role: RoleSearch, found: NormalisedJob[], keptIds: Map<SourceId, Set<string>>): number {
  const now = new Date()
  // Same job from several queries/boards → keep the first.
  const unique = new Map<string, Candidate>()
  for (const j of found) {
    const fp = fingerprint(j.title, j.company)
    if (unique.has(fp)) continue
    unique.set(fp, { ...j, workMode: j.workMode ?? detectWorkMode(j.title, j.location, j.description) })
  }

  let created = 0
  db.transaction((tx) => {
    for (const [fp, job] of unique) {
      const verdict = evaluate(job, role, now)
      if (!verdict.keep) continue
      const kept = keptIds.get(job.source) ?? new Set()
      kept.add(job.externalId)
      keptIds.set(job.source, kept)

      const jobId = upsertJob(tx, job, fp)
      const { score: value, matchedTerms } = score(job, role, verdict.titleMatch, now)

      const inserted = tx
        .insert(matches)
        .values({ jobId, roleSearchId: role.id, score: value, matchedTerms })
        .onConflictDoNothing()
        .returning({ id: matches.id })
        .get()
      if (inserted) created++
      else {
        // Already known: refresh the score (criteria may have changed), keep status.
        tx.update(matches)
          .set({ score: value, matchedTerms })
          .where(and(eq(matches.jobId, jobId), eq(matches.roleSearchId, role.id)))
          .run()
      }
    }
  })
  return created
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]

/**
 * Find the job by source id (refreshing its details, which listings edit and our
 * detection improves), else by cross-board fingerprint, else insert it.
 */
function upsertJob(tx: Tx, job: Candidate, fp: string): number {
  const bySource = tx
    .select({ id: jobs.id })
    .from(jobs)
    .where(and(eq(jobs.source, job.source), eq(jobs.externalId, job.externalId)))
    .get()
  if (bySource) {
    const { source: _s, externalId: _e, ...details } = job
    tx.update(jobs).set(details).where(eq(jobs.id, bySource.id)).run()
    return bySource.id
  }

  const byFingerprint = tx.select({ id: jobs.id }).from(jobs).where(eq(jobs.fingerprint, fp)).get()
  if (byFingerprint) return byFingerprint.id

  return tx
    .insert(jobs)
    .values({ ...job, fingerprint: fp })
    .returning({ id: jobs.id })
    .get().id
}

export function latestRun() {
  const [row] = db.select().from(fetchRuns).orderBy(desc(fetchRuns.id)).limit(1).all()
  return row ?? null
}
