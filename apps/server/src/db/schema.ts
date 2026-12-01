import { sql } from 'drizzle-orm'
import { index, integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { AtsId, MatchStatus, RemoteMode, SourceId, SourceRunStat, WorkMode } from '@job-hunter/shared'

const now = sql`(strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))`

export const roleSearches = sqliteTable('role_searches', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  keywords: text('keywords', { mode: 'json' }).$type<string[]>().notNull(),
  bonusSkills: text('bonus_skills', { mode: 'json' }).$type<string[]>().notNull(),
  excludeKeywords: text('exclude_keywords', { mode: 'json' }).$type<string[]>().notNull(),
  locations: text('locations', { mode: 'json' }).$type<string[]>().notNull(),
  radiusMiles: integer('radius_miles').notNull().default(20),
  remoteMode: text('remote_mode').$type<RemoteMode>().notNull().default('remote_preferred'),
  minSalary: integer('min_salary'),
  sources: text('sources', { mode: 'json' }).$type<SourceId[]>().notNull(),
  enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  sortOrder: integer('sort_order').notNull().default(0),
})

export const jobs = sqliteTable(
  'jobs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    source: text('source').$type<SourceId>().notNull(),
    externalId: text('external_id').notNull(),
    url: text('url').notNull(),
    title: text('title').notNull(),
    company: text('company').notNull(),
    location: text('location').notNull(),
    workMode: text('work_mode').$type<WorkMode>().notNull(),
    salaryMin: integer('salary_min'),
    salaryMax: integer('salary_max'),
    salaryCurrency: text('salary_currency').notNull().default('GBP'),
    description: text('description').notNull(),
    postedAt: text('posted_at'),
    firstSeenAt: text('first_seen_at').notNull().default(now),
    fingerprint: text('fingerprint').notNull(),
  },
  (t) => [
    uniqueIndex('jobs_source_external_idx').on(t.source, t.externalId),
    index('jobs_fingerprint_idx').on(t.fingerprint),
  ],
)

export const matches = sqliteTable(
  'matches',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    jobId: integer('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    roleSearchId: integer('role_search_id')
      .notNull()
      .references(() => roleSearches.id, { onDelete: 'cascade' }),
    status: text('status').$type<MatchStatus>().notNull().default('new'),
    score: integer('score').notNull(),
    matchedTerms: text('matched_terms', { mode: 'json' }).$type<string[]>().notNull(),
    notes: text('notes').notNull().default(''),
    statusChangedAt: text('status_changed_at').notNull().default(now),
  },
  (t) => [
    uniqueIndex('matches_job_role_idx').on(t.jobId, t.roleSearchId),
    index('matches_role_status_idx').on(t.roleSearchId, t.status),
  ],
)

export const fetchRuns = sqliteTable('fetch_runs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  startedAt: text('started_at').notNull().default(now),
  finishedAt: text('finished_at'),
  sourceStats: text('source_stats', { mode: 'json' })
    .$type<Partial<Record<SourceId, SourceRunStat>>>()
    .notNull(),
  newJobs: integer('new_jobs').notNull().default(0),
})

export const watchedCompanies = sqliteTable(
  'watched_companies',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    ats: text('ats').$type<AtsId>().notNull(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    enabled: integer('enabled', { mode: 'boolean' }).notNull().default(true),
  },
  (t) => [uniqueIndex('watched_companies_ats_slug_idx').on(t.ats, t.slug)],
)
