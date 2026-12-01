import type { FastifyInstance } from 'fastify'
import { asc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { REMOTE_MODES, SOURCE_IDS, type RoleSearchWithCounts } from '@job-hunter/shared'
import { db } from '../db/client.js'
import { matches, roleSearches } from '../db/schema.js'

const terms = z.array(z.string().trim().min(1))

// No defaults here: updates use `.partial()`, and Zod would otherwise fill
// defaults into omitted fields and overwrite stored values.
const roleFields = z.object({
  name: z.string().trim().min(1),
  keywords: terms.min(1, 'At least one keyword is required'),
  bonusSkills: terms,
  excludeKeywords: terms,
  locations: terms,
  radiusMiles: z.number().int().min(0).max(200),
  remoteMode: z.enum(REMOTE_MODES),
  minSalary: z.number().int().min(0).nullable(),
  sources: z.array(z.enum(SOURCE_IDS)).min(1),
  enabled: z.boolean(),
})

const createRoleInput = roleFields.extend({
  bonusSkills: terms.default([]),
  excludeKeywords: terms.default([]),
  locations: terms.default([]),
  radiusMiles: roleFields.shape.radiusMiles.default(20),
  remoteMode: roleFields.shape.remoteMode.default('remote_preferred'),
  minSalary: roleFields.shape.minSalary.default(null),
  sources: roleFields.shape.sources.default([...SOURCE_IDS]),
  enabled: z.boolean().default(true),
})

const updateRoleInput = roleFields.partial()

const idParam = z.object({ id: z.coerce.number().int() })

export function listRolesWithCounts(): RoleSearchWithCounts[] {
  const counts = db
    .select({
      roleSearchId: matches.roleSearchId,
      newCount: sql<number>`sum(case when ${matches.status} = 'new' then 1 else 0 end)`,
      totalCount: sql<number>`sum(case when ${matches.status} != 'dismissed' then 1 else 0 end)`,
    })
    .from(matches)
    .groupBy(matches.roleSearchId)
    .all()
  const byRole = new Map(counts.map((c) => [c.roleSearchId, c]))

  return db
    .select()
    .from(roleSearches)
    .orderBy(asc(roleSearches.sortOrder), asc(roleSearches.id))
    .all()
    .map((r) => ({
      ...r,
      newCount: Number(byRole.get(r.id)?.newCount ?? 0),
      totalCount: Number(byRole.get(r.id)?.totalCount ?? 0),
    }))
}

export async function roleRoutes(app: FastifyInstance) {
  app.get('/api/roles', async () => listRolesWithCounts())

  app.get('/api/roles/:id', async (req, reply) => {
    const { id } = idParam.parse(req.params)
    const role = db.select().from(roleSearches).where(eq(roleSearches.id, id)).get()
    if (!role) return reply.code(404).send({ error: 'Role not found' })
    return role
  })

  app.post('/api/roles', async (req, reply) => {
    const input = createRoleInput.parse(req.body)
    const max = db
      .select({ max: sql<number>`coalesce(max(${roleSearches.sortOrder}), -1)` })
      .from(roleSearches)
      .get()
    const created = db
      .insert(roleSearches)
      .values({ ...input, sortOrder: Number(max?.max ?? -1) + 1 })
      .returning()
      .get()
    return reply.code(201).send(created)
  })

  app.patch('/api/roles/:id', async (req, reply) => {
    const { id } = idParam.parse(req.params)
    const input = updateRoleInput.parse(req.body)
    const updated = db
      .update(roleSearches)
      .set(input)
      .where(eq(roleSearches.id, id))
      .returning()
      .get()
    if (!updated) return reply.code(404).send({ error: 'Role not found' })
    return updated
  })

  app.delete('/api/roles/:id', async (req, reply) => {
    const { id } = idParam.parse(req.params)
    db.delete(roleSearches).where(eq(roleSearches.id, id)).run()
    return reply.code(204).send()
  })

  app.put('/api/roles/order', async (req) => {
    const { ids } = z.object({ ids: z.array(z.number().int()) }).parse(req.body)
    db.transaction((tx) => {
      ids.forEach((id, i) => {
        tx.update(roleSearches).set({ sortOrder: i }).where(eq(roleSearches.id, id)).run()
      })
    })
    return listRolesWithCounts()
  })
}
