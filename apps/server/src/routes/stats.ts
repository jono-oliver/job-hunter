import type { FastifyInstance } from 'fastify'
import { and, eq, gte, ne, sql } from 'drizzle-orm'
import type { Stats } from '@job-hunter/shared'
import { db } from '../db/client.js'
import { jobs, matches, roleSearches } from '../db/schema.js'

const DAYS = 14

/** Local-date key (YYYY-MM-DD) for the last N days, oldest first. */
function lastDays(n: number): string[] {
  const out: string[] = []
  const d = new Date()
  d.setHours(12, 0, 0, 0)
  for (let i = n - 1; i >= 0; i--) {
    const day = new Date(d)
    day.setDate(d.getDate() - i)
    out.push(day.toLocaleDateString('en-CA')) // en-CA formats as YYYY-MM-DD
  }
  return out
}

export async function statsRoutes(app: FastifyInstance) {
  /** Numbers for the Overview: per-role daily discoveries + headline totals. */
  app.get('/api/stats', async (): Promise<Stats> => {
    const days = lastDays(DAYS)
    const since = new Date(`${days[0]}T00:00:00`).toISOString()

    // When each match's job was first discovered, bucketed by local day.
    const rows = db
      .select({
        roleId: matches.roleSearchId,
        day: sql<string>`date(${jobs.firstSeenAt}, 'localtime')`,
        count: sql<number>`count(*)`,
      })
      .from(matches)
      .innerJoin(jobs, eq(matches.jobId, jobs.id))
      .where(gte(jobs.firstSeenAt, since))
      .groupBy(matches.roleSearchId, sql`2`)
      .all()

    const roleIds = db.select({ id: roleSearches.id }).from(roleSearches).all().map((r) => r.id)
    const daily = new Map(roleIds.map((id) => [id, days.map(() => 0)]))
    for (const r of rows) {
      const i = days.indexOf(r.day)
      const series = daily.get(r.roleId)
      if (i >= 0 && series) series[i] = Number(r.count)
    }

    const totals = db
      .select({
        newCount: sql<number>`sum(case when ${matches.status} = 'new' then 1 else 0 end)`,
        saved: sql<number>`sum(case when ${matches.status} = 'saved' then 1 else 0 end)`,
        applied: sql<number>`sum(case when ${matches.status} = 'applied' then 1 else 0 end)`,
        active: sql<number>`count(*)`,
        remote: sql<number>`sum(case when ${jobs.workMode} = 'remote' then 1 else 0 end)`,
        avgScore: sql<number>`coalesce(avg(${matches.score}), 0)`,
        strong: sql<number>`sum(case when ${matches.score} >= 75 then 1 else 0 end)`,
      })
      .from(matches)
      .innerJoin(jobs, eq(matches.jobId, jobs.id))
      .innerJoin(roleSearches, eq(matches.roleSearchId, roleSearches.id))
      .where(and(ne(matches.status, 'dismissed'), eq(roleSearches.enabled, true)))
      .get()

    const foundToday = [...daily.values()].reduce((n, s) => n + (s[s.length - 1] ?? 0), 0)

    return {
      days,
      roles: [...daily.entries()].map(([id, series]) => ({ id, daily: series })),
      totals: {
        newCount: Number(totals?.newCount ?? 0),
        saved: Number(totals?.saved ?? 0),
        applied: Number(totals?.applied ?? 0),
        active: Number(totals?.active ?? 0),
        remoteShare: totals?.active ? Number(totals.remote) / Number(totals.active) : 0,
        avgScore: Math.round(Number(totals?.avgScore ?? 0)),
        strong: Number(totals?.strong ?? 0),
        foundToday,
      },
    }
  })
}
