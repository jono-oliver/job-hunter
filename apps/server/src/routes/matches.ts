import type { FastifyInstance } from 'fastify'
import { and, desc, eq, gte, inArray, like, ne, or, sql, type SQL } from 'drizzle-orm'
import { z } from 'zod'
import { MATCH_STATUSES, SOURCE_IDS, type MatchWithJob } from '@job-hunter/shared'
import { db } from '../db/client.js'
import { jobs, matches, roleSearches } from '../db/schema.js'

const filters = z.object({
  status: z.enum([...MATCH_STATUSES, 'active']).default('active'),
  workMode: z.enum(['remote', 'hybrid', 'onsite', 'unknown']).optional(),
  minScore: z.coerce.number().int().min(0).max(100).optional(),
  source: z.enum(SOURCE_IDS).optional(),
  q: z.string().trim().optional(),
})

type Row = {
  matches: typeof matches.$inferSelect
  jobs: typeof jobs.$inferSelect
  role_searches?: { name: string } | null
}

function toMatchWithJob({ matches: m, jobs: j, role_searches: r }: Row): MatchWithJob {
  const { fingerprint: _fp, ...job } = j
  return { ...m, job, ...(r ? { roleSearchName: r.name } : {}) }
}

const orderBy = [desc(matches.score), desc(sql`coalesce(${jobs.postedAt}, ${jobs.firstSeenAt})`)]

const idParam = z.object({ id: z.coerce.number().int() })

const matchUpdate = z
  .object({
    status: z.enum(MATCH_STATUSES).optional(),
    notes: z.string().max(10_000).optional(),
  })
  .refine((u) => u.status !== undefined || u.notes !== undefined, 'Nothing to update')

function getMatchWithJob(id: number): MatchWithJob | null {
  const row = db
    .select({ matches, jobs, role_searches: { name: roleSearches.name } })
    .from(matches)
    .innerJoin(jobs, eq(matches.jobId, jobs.id))
    .innerJoin(roleSearches, eq(matches.roleSearchId, roleSearches.id))
    .where(eq(matches.id, id))
    .get()
  return row ? toMatchWithJob(row) : null
}

export async function matchRoutes(app: FastifyInstance) {
  /** Change a match's status (new/seen/saved/applied/dismissed) and/or its notes. */
  app.patch('/api/matches/:id', async (req, reply) => {
    const { id } = idParam.parse(req.params)
    const update = matchUpdate.parse(req.body)
    const current = db.select({ status: matches.status }).from(matches).where(eq(matches.id, id)).get()
    if (!current) return reply.code(404).send({ error: 'Match not found' })

    const statusChanged = update.status !== undefined && update.status !== current.status
    db.update(matches)
      .set({
        ...update,
        ...(statusChanged ? { statusChangedAt: new Date().toISOString() } : {}),
      })
      .where(eq(matches.id, id))
      .run()
    return getMatchWithJob(id)
  })

  /** Mark every "new" match in a role as seen. */
  app.post('/api/roles/:id/mark-seen', async (req) => {
    const { id } = idParam.parse(req.params)
    const result = db
      .update(matches)
      .set({ status: 'seen', statusChangedAt: new Date().toISOString() })
      .where(and(eq(matches.roleSearchId, id), eq(matches.status, 'new')))
      .run()
    return { updated: result.changes }
  })

  /** Saved / applied jobs across all roles, most recently changed first. */
  app.get('/api/pipeline/:status', async (req) => {
    const { status } = z.object({ status: z.enum(['saved', 'applied']) }).parse(req.params)
    return db
      .select({ matches, jobs, role_searches: { name: roleSearches.name } })
      .from(matches)
      .innerJoin(jobs, eq(matches.jobId, jobs.id))
      .innerJoin(roleSearches, eq(matches.roleSearchId, roleSearches.id))
      .where(eq(matches.status, status))
      .orderBy(desc(matches.statusChangedAt))
      .all()
      .map(toMatchWithJob)
  })

  app.get('/api/pipeline/counts', async () => {
    const rows = db
      .select({ status: matches.status, count: sql<number>`count(*)` })
      .from(matches)
      .where(inArray(matches.status, ['saved', 'applied']))
      .groupBy(matches.status)
      .all()
    const counts = { saved: 0, applied: 0 }
    for (const r of rows) counts[r.status as 'saved' | 'applied'] = Number(r.count)
    return counts
  })

  app.get('/api/roles/:id/matches', async (req) => {
    const { id } = z.object({ id: z.coerce.number().int() }).parse(req.params)
    const f = filters.parse(req.query)

    const where: SQL[] = [eq(matches.roleSearchId, id)]
    where.push(f.status === 'active' ? ne(matches.status, 'dismissed') : eq(matches.status, f.status))
    if (f.workMode) where.push(eq(jobs.workMode, f.workMode))
    if (f.minScore) where.push(gte(matches.score, f.minScore))
    if (f.source) where.push(eq(jobs.source, f.source))
    if (f.q) where.push(or(like(jobs.title, `%${f.q}%`), like(jobs.company, `%${f.q}%`))!)

    return db
      .select()
      .from(matches)
      .innerJoin(jobs, eq(matches.jobId, jobs.id))
      .where(and(...where))
      .orderBy(...orderBy)
      .limit(500)
      .all()
      .map(toMatchWithJob)
  })

  /** Best unreviewed matches across all active roles, for the Overview page. */
  app.get('/api/matches/top', async (req) => {
    const { limit } = z.object({ limit: z.coerce.number().int().min(1).max(50).default(10) }).parse(req.query)
    return db
      .select({ matches, jobs, role_searches: { name: roleSearches.name } })
      .from(matches)
      .innerJoin(jobs, eq(matches.jobId, jobs.id))
      .innerJoin(roleSearches, eq(matches.roleSearchId, roleSearches.id))
      .where(and(eq(roleSearches.enabled, true), inArray(matches.status, ['new', 'seen'])))
      .orderBy(...orderBy)
      .limit(limit)
      .all()
      .map(toMatchWithJob)
  })
}
