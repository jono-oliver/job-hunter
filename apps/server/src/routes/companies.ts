import type { FastifyInstance } from 'fastify'
import { and, asc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { ATS_LABELS, type WatchedCompany } from '@job-hunter/shared'
import { db } from '../db/client.js'
import { watchedCompanies } from '../db/schema.js'
import { fetchCompanyJobs, invalidateCompanyCache, lookupCompanyName, parseCareersUrl } from '../sources/companies.js'
import { SourceHttpError } from '../sources/http.js'

const idParam = z.object({ id: z.coerce.number().int() })

export async function companyRoutes(app: FastifyInstance) {
  app.get('/api/companies', async (): Promise<WatchedCompany[]> =>
    db.select().from(watchedCompanies).orderBy(asc(watchedCompanies.name)).all(),
  )

  /**
   * Add a company by its careers-page URL (Greenhouse, Lever or Ashby).
   * The board is fetched once to confirm it exists before saving.
   */
  app.post('/api/companies', async (req, reply) => {
    const { url, name } = z.object({ url: z.string().trim().min(1), name: z.string().trim().optional() }).parse(req.body)
    const parsed = parseCareersUrl(url)
    if (!parsed) {
      return reply.code(400).send({
        error: 'Paste a Greenhouse, Lever or Ashby careers link, e.g. https://boards.greenhouse.io/monzo or https://jobs.lever.co/spotify',
      })
    }

    const existing = db
      .select()
      .from(watchedCompanies)
      .where(and(eq(watchedCompanies.ats, parsed.ats), eq(watchedCompanies.slug, parsed.slug)))
      .get()
    if (existing) return reply.code(409).send({ error: `${existing.name} is already on your list` })

    let displayName = name
    let openRoles: number
    try {
      displayName ||= await lookupCompanyName(parsed.ats, parsed.slug)
      const probe = { id: 0, ...parsed, name: displayName, enabled: true }
      openRoles = (await fetchCompanyJobs(probe)).length
    } catch (err) {
      const status = err instanceof SourceHttpError ? err.status : 0
      return reply.code(400).send({
        error:
          status === 404
            ? `No ${ATS_LABELS[parsed.ats]} board called "${parsed.slug}". Check the link.`
            : `Couldn't reach that ${ATS_LABELS[parsed.ats]} board (${err instanceof Error ? err.message : 'error'}).`,
      })
    }

    const created = db.insert(watchedCompanies).values({ ...parsed, name: displayName! }).returning().get()
    invalidateCompanyCache()
    return reply.code(201).send({ ...created, openRoles })
  })

  app.patch('/api/companies/:id', async (req, reply) => {
    const { id } = idParam.parse(req.params)
    const input = z.object({ name: z.string().trim().min(1), enabled: z.boolean() }).partial().parse(req.body)
    const updated = db.update(watchedCompanies).set(input).where(eq(watchedCompanies.id, id)).returning().get()
    if (!updated) return reply.code(404).send({ error: 'Company not found' })
    invalidateCompanyCache()
    return updated
  })

  app.delete('/api/companies/:id', async (req, reply) => {
    const { id } = idParam.parse(req.params)
    db.delete(watchedCompanies).where(eq(watchedCompanies.id, id)).run()
    invalidateCompanyCache()
    return reply.code(204).send()
  })
}
