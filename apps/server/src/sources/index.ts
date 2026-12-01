import type { SourceId } from '@job-hunter/shared'
import { adzuna } from './adzuna.js'
import { arbeitnow } from './arbeitnow.js'
import { companies } from './companies.js'
import { himalayas } from './himalayas.js'
import { jobicy } from './jobicy.js'
import { reed } from './reed.js'
import { remoteok } from './remoteok.js'
import type { JobSource } from './types.js'

export const sources: Record<SourceId, JobSource> = { reed, adzuna, arbeitnow, himalayas, jobicy, remoteok, companies }

export function sourcesConfigured(): Record<SourceId, boolean> {
  return Object.fromEntries(Object.entries(sources).map(([id, s]) => [id, s.isConfigured()])) as Record<SourceId, boolean>
}
