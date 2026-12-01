import type { FastifyInstance } from 'fastify'
import { sourcesConfigured } from '../sources/index.js'

export async function sourceRoutes(app: FastifyInstance) {
  app.get('/api/sources', async () => sourcesConfigured())
}
