import Fastify from 'fastify'
import { ZodError } from 'zod'
import { runMigrations } from './db/client.js'
import { roleRoutes } from './routes/roles.js'
import { companyRoutes } from './routes/companies.js'
import { matchRoutes } from './routes/matches.js'
import { runRoutes } from './routes/runs.js'
import { sourceRoutes } from './routes/sources.js'
import { statsRoutes } from './routes/stats.js'

runMigrations()

const app = Fastify({ logger: { level: process.env.LOG_LEVEL ?? 'info' } })

app.setErrorHandler((err, _req, reply) => {
  if (err instanceof ZodError) {
    return reply.code(400).send({ error: 'Validation failed', issues: err.issues })
  }
  app.log.error(err)
  return reply.code(500).send({ error: 'Internal server error' })
})

app.get('/api/health', async () => ({ ok: true }))
await app.register(roleRoutes)
await app.register(sourceRoutes)
await app.register(runRoutes)
await app.register(matchRoutes)
await app.register(statsRoutes)
await app.register(companyRoutes)

const port = Number(process.env.PORT ?? 3001)
await app.listen({ port, host: '127.0.0.1' })
