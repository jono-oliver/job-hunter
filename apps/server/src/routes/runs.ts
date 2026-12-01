import type { FastifyInstance } from 'fastify'
import { z } from 'zod'
import type { RunStatus } from '@job-hunter/shared'
import { isRunning, latestRun, startRun } from '../pipeline/run.js'

function status(): RunStatus {
  return { running: isRunning(), latest: latestRun() }
}

export async function runRoutes(app: FastifyInstance) {
  app.get('/api/runs/status', async () => status())

  /** "Fetch now": starts a run in the background; poll /api/runs/status for completion. */
  app.post('/api/runs', async (req, reply) => {
    const { roleId } = z.object({ roleId: z.number().int().optional() }).parse(req.body ?? {})
    const started = startRun(app.log, roleId)
    if (!started) return reply.code(409).send({ error: 'A fetch is already running', ...status() })
    return reply.code(202).send(status())
  })
}
