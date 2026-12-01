import { describe, expect, it } from 'vitest'
import adzunaFixture from './fixtures/adzuna.json'
import reedFixture from './fixtures/reed.json'
import arbeitnowFixture from './fixtures/arbeitnow.json'
import ashbyFixture from './fixtures/ashby.json'
import greenhouseFixture from './fixtures/greenhouse.json'
import himalayasFixture from './fixtures/himalayas.json'
import jobicyFixture from './fixtures/jobicy.json'
import leverFixture from './fixtures/lever.json'
import remoteokFixture from './fixtures/remoteok.json'
import type { WatchedCompany } from '@job-hunter/shared'
import { parseSalaryText } from '../src/lib/salary.js'
import { normaliseAdzuna, type AdzunaJob } from '../src/sources/adzuna.js'
import { normaliseArbeitnow, type ArbeitnowJob } from '../src/sources/arbeitnow.js'
import {
  normaliseAshby,
  normaliseGreenhouse,
  normaliseLever,
  parseCareersUrl,
  type AshbyJob,
  type GreenhouseJob,
  type LeverJob,
} from '../src/sources/companies.js'
import { createDailyBudget, createThrottle } from '../src/sources/http.js'
import { normaliseHimalayas, type HimalayasJob } from '../src/sources/himalayas.js'
import { normaliseJobicy, type JobicyJob } from '../src/sources/jobicy.js'
import { buildQueries } from '../src/sources/queries.js'
import { normaliseReed, type ReedJob } from '../src/sources/reed.js'
import { normaliseRemoteOk, type RemoteOkJob } from '../src/sources/remoteok.js'

describe('Reed', () => {
  const jobs = (reedFixture.results as ReedJob[]).map(normaliseReed)

  it('normalises core fields', () => {
    const job = jobs.find((j) => j.title === 'Senior PHP Developer')!
    expect(job).toMatchObject({
      source: 'reed',
      salaryMin: 50000,
      salaryMax: 60000,
      salaryCurrency: 'GBP',
      location: 'London',
      postedAt: '2026-11-06T00:00:00.000Z',
      workMode: null,
    })
    expect(job.url).toMatch(/^https:\/\/www\.reed\.co\.uk\/jobs\//)
  })

  it('treats a 0 salary as not stated', () => {
    const plumber = jobs.find((j) => j.title === 'Plumber')!
    expect(plumber.salaryMin).toBeNull()
    expect(plumber.salaryMax).toBeNull()
  })

  it('decodes HTML entities in the description', () => {
    expect(jobs.every((j) => !/&amp;|&#\d+;/.test(j.description))).toBe(true)
  })
})

describe('Adzuna', () => {
  const jobs = (adzunaFixture.results as AdzunaJob[]).map(normaliseAdzuna)

  it('normalises core fields', () => {
    expect(jobs[0]).toMatchObject({ source: 'adzuna', salaryCurrency: 'GBP' })
    expect(jobs[0]!.postedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect(jobs[0]!.company).not.toBe('')
  })

  it('ignores predicted salaries', () => {
    const job = normaliseAdzuna({ ...(adzunaFixture.results[0] as AdzunaJob), salary_is_predicted: '1' })
    expect(job.salaryMin).toBeNull()
    expect(job.salaryMax).toBeNull()
  })
})

describe('parseSalaryText', () => {
  it('parses free-text salaries', () => {
    expect(parseSalaryText('$170k - $200k')).toEqual({ min: 170000, max: 200000, currency: 'USD' })
    expect(parseSalaryText('$57K - $67K')).toEqual({ min: 57000, max: 67000, currency: 'USD' })
    expect(parseSalaryText('£50,000 - £60,000')).toEqual({ min: 50000, max: 60000, currency: 'GBP' })
    expect(parseSalaryText('$35,3k- $52k')).toEqual({ min: 35300, max: 52000, currency: 'USD' })
    expect(parseSalaryText('$14/hour')).toEqual({ min: 14, max: 14, currency: 'USD' })
    expect(parseSalaryText('')).toEqual({ min: null, max: null, currency: 'USD' })
  })
})

describe('Arbeitnow (UK)', () => {
  const jobs = (arbeitnowFixture.data as ArbeitnowJob[]).map(normaliseArbeitnow)
  it('trusts an explicit remote flag, otherwise leaves work mode to detection', () => {
    expect(jobs[0]).toMatchObject({ source: 'arbeitnow', workMode: 'remote' })
    expect(jobs[1]!.workMode).toBeNull()
  })
  it('converts unix timestamps and strips HTML', () => {
    expect(jobs[0]!.postedAt).toMatch(/^20\d\d-\d\d-\d\dT/)
    expect(jobs.every((j) => !/<[a-z]/i.test(j.description))).toBe(true)
  })
})

describe('Himalayas', () => {
  const raw = himalayasFixture.jobs as HimalayasJob[]
  it('uses the country restriction list for UK eligibility', () => {
    const job = normaliseHimalayas(raw[0]!)
    expect(job).toMatchObject({ source: 'himalayas', workMode: 'remote', ukEligible: true })
    expect(normaliseHimalayas({ ...raw[0]!, locationRestrictions: ['United States', 'Canada'] }).ukEligible).toBe(false)
    expect(normaliseHimalayas({ ...raw[0]!, locationRestrictions: [] })).toMatchObject({ ukEligible: true, location: 'Worldwide' })
  })
  it('links to the canonical listing without tracking params', () => {
    expect(normaliseHimalayas(raw[0]!).url).not.toContain('utm_')
  })
})

describe('Jobicy', () => {
  const jobs = (jobicyFixture.jobs as JobicyJob[]).map(normaliseJobicy)
  it('normalises remote jobs with salary and currency', () => {
    const withSalary = jobs.find((j) => j.salaryMin)!
    expect(withSalary).toMatchObject({ source: 'jobicy', workMode: 'remote', salaryMin: 98000, salaryMax: 133000, salaryCurrency: 'EUR' })
    expect(jobs.every((j) => j.location.startsWith('Remote'))).toBe(true)
  })
})

describe('Company boards', () => {
  const company = (ats: WatchedCompany['ats'], name: string): WatchedCompany => ({ id: 1, ats, slug: name.toLowerCase(), name, enabled: true })

  it('Greenhouse: decodes escaped HTML and checks UK eligibility by location', () => {
    const [uk, spain] = (greenhouseFixture.jobs as GreenhouseJob[]).map((j) => normaliseGreenhouse(company('greenhouse', 'Monzo'), j))
    expect(uk).toMatchObject({ source: 'companies', company: 'Monzo', ukEligible: true })
    expect(uk!.externalId).toMatch(/^greenhouse:monzo:\d+$/)
    expect(uk!.description).not.toMatch(/&lt;|<div/)
    expect(spain!.ukEligible).toBe(false) // Barcelona
  })

  it('Lever: uses workplaceType and location', () => {
    const [ny, london] = (leverFixture as LeverJob[]).map((j) => normaliseLever(company('lever', 'Spotify'), j))
    expect(ny).toMatchObject({ workMode: 'hybrid', ukEligible: false })
    expect(london).toMatchObject({ workMode: 'hybrid', ukEligible: true })
  })

  it('Ashby: remote roles open to Europe count as UK-eligible', () => {
    const [job] = (ashbyFixture.jobs as AshbyJob[]).map((j) => normaliseAshby(company('ashby', 'Linear'), j))
    expect(job).toMatchObject({ workMode: 'remote', location: 'Europe', ukEligible: true })
  })

  it.each([
    ['https://boards.greenhouse.io/monzo', { ats: 'greenhouse', slug: 'monzo' }],
    ['https://job-boards.greenhouse.io/monzo/jobs/123', { ats: 'greenhouse', slug: 'monzo' }],
    ['boards.greenhouse.io/embed/job_board?for=monzo', { ats: 'greenhouse', slug: 'monzo' }],
    ['https://boards-api.greenhouse.io/v1/boards/monzo/jobs', { ats: 'greenhouse', slug: 'monzo' }],
    ['https://jobs.lever.co/spotify', { ats: 'lever', slug: 'spotify' }],
    ['https://jobs.lever.co/spotify/2a55d6c9-c564', { ats: 'lever', slug: 'spotify' }],
    ['https://jobs.ashbyhq.com/linear', { ats: 'ashby', slug: 'linear' }],
    ['lever:spotify', { ats: 'lever', slug: 'spotify' }],
    ['https://monzo.com/careers', null],
    ['not a url at all', null],
  ])('parseCareersUrl(%s)', (input, expected) => {
    expect(parseCareersUrl(input)).toEqual(expected)
  })
})

describe('rate limiting helpers', () => {
  it('throttle spaces calls out', async () => {
    const wait = createThrottle(40)
    const start = Date.now()
    await Promise.all([wait(), wait(), wait()])
    expect(Date.now() - start).toBeGreaterThanOrEqual(75)
  })
  it('daily budget stops at the limit', () => {
    const budget = createDailyBudget(2)
    expect([budget.take(), budget.take(), budget.take()]).toEqual([true, true, false])
    expect(budget.remaining).toBe(0)
  })
})

describe('RemoteOK', () => {
  const raw = (remoteokFixture as unknown[]).filter((j): j is RemoteOkJob => typeof j === 'object' && j !== null && 'position' in j)
  const jobs = raw.map(normaliseRemoteOk)

  it('skips the legal notice and normalises jobs', () => {
    expect(jobs).toHaveLength(3)
    expect(jobs[0]).toMatchObject({ source: 'remoteok', workMode: 'remote', salaryCurrency: 'USD', salaryMin: null })
    expect(jobs.find((j) => j.location === 'US Only')?.ukEligible).toBe(false)
  })
})

describe('buildQueries', () => {
  const base = { keywords: ['vue developer'], locations: ['Manchester', 'Leeds'] }

  it('remote_only searches UK-wide, with and without "remote", ignoring locations', () => {
    expect(buildQueries({ ...base, remoteMode: 'remote_only' })).toEqual([
      { keywords: 'vue developer remote' },
      { keywords: 'vue developer' },
    ])
  })

  it('remote_preferred adds location searches', () => {
    expect(buildQueries({ ...base, remoteMode: 'remote_preferred' })).toEqual([
      { keywords: 'vue developer remote' },
      { keywords: 'vue developer', location: 'Manchester' },
      { keywords: 'vue developer', location: 'Leeds' },
    ])
  })

  it('any without locations searches UK-wide', () => {
    expect(buildQueries({ keywords: ['vue developer'], locations: [], remoteMode: 'any' })).toEqual([
      { keywords: 'vue developer' },
    ])
  })
})
