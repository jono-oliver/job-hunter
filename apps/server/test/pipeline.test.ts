import { describe, expect, it } from 'vitest'
import type { RoleSearch } from '@job-hunter/shared'
import { containsTerm, fingerprint, htmlToText } from '../src/lib/text.js'
import { evaluate, matchTitle, type Candidate } from '../src/pipeline/filter.js'
import { score } from '../src/pipeline/score.js'
import { detectWorkMode, openToUk, ukEligibleFor } from '../src/pipeline/workMode.js'

const NOW = new Date('2026-12-01T12:00:00Z')

const role: RoleSearch = {
  id: 1,
  name: 'Frontend',
  keywords: ['frontend developer', 'vue developer'],
  bonusSkills: ['vue', 'typescript', 'tailwind'],
  excludeKeywords: ['junior', 'graduate'],
  locations: [],
  radiusMiles: 20,
  remoteMode: 'remote_preferred',
  minSalary: 50000,
  sources: ['reed', 'adzuna', 'arbeitnow', 'himalayas', 'jobicy', 'remoteok', 'companies'],
  enabled: true,
  sortOrder: 0,
}

function job(overrides: Partial<Candidate> = {}): Candidate {
  return {
    source: 'reed',
    externalId: '1',
    url: 'https://example.com',
    title: 'Senior Frontend Developer',
    company: 'Acme Ltd',
    location: 'London',
    workMode: 'remote',
    salaryMin: 55000,
    salaryMax: 65000,
    salaryCurrency: 'GBP',
    description: 'Vue 3 and TypeScript, Tailwind CSS. Fully remote.',
    postedAt: '2026-12-01T08:00:00Z',
    ...overrides,
  }
}

describe('text helpers', () => {
  it('matches terms on word boundaries, including dotted/symbol names', () => {
    expect(containsTerm('We use Vue.js daily', 'vue')).toBe(true)
    expect(containsTerm('Revue magazine', 'vue')).toBe(false)
    expect(containsTerm('C# / .NET developer', 'c#')).toBe(true)
    expect(containsTerm('Front-End Engineer', 'frontend')).toBe(true)
  })

  it('fingerprints the same job across boards', () => {
    expect(fingerprint('Senior Front-End Developer', 'Acme Ltd')).toBe(fingerprint('senior frontend developer', 'ACME'))
    expect(fingerprint('Senior Frontend Developer', 'Acme')).not.toBe(fingerprint('Frontend Developer', 'Acme'))
  })

  it('converts HTML to text', () => {
    expect(htmlToText('<p>Hello &amp; welcome</p><ul><li>Vue</li><li>TS</li></ul>')).toBe('Hello & welcome\n\n• Vue\n• TS')
  })

  it('handles entity-escaped HTML (Greenhouse/Arbeitnow)', () => {
    expect(htmlToText('&lt;p&gt;Fish &amp;amp; chips&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Vue&lt;/li&gt;&lt;/ul&gt;')).toBe('Fish & chips\n\n• Vue')
  })
})

describe('detectWorkMode', () => {
  it.each([
    ['Frontend Dev (Remote)', '', '', 'remote'],
    ['Frontend Dev', 'London', 'Hybrid working, 2 days in office', 'hybrid'],
    ['Frontend Dev', 'London', 'Remote or hybrid options', 'hybrid'],
    ['Frontend Dev', 'Leeds', 'This is an office-based role', 'onsite'],
    ['Frontend Dev', 'Leeds', 'Great team', 'unknown'],
    ['Frontend Dev', '', 'Work from home', 'remote'],
    ['Frontend Eng', 'London', 'Central London (3 days onsite and 2 days from home)', 'hybrid'],
    ['Frontend Eng', 'Leeds', '2 days a week in the office', 'hybrid'],
    ['Frontend Eng', 'Leeds', 'Onsite 5 days, great canteen', 'onsite'],
  ])('%s / %s / %s → %s', (title, loc, desc, expected) => {
    expect(detectWorkMode(title, loc, desc)).toBe(expected)
  })
})

describe('openToUk', () => {
  it.each([
    ['Worldwide', true],
    ['UK Only', true],
    ['Europe, EMEA, Germany, European timezones', true],
    ['', true],
    ['US Only', false],
    ['USA, Canada', false],
    ['Latin America', false],
    ['Remote', true],
    ['Remote - US', false],
    ['Remote (UK)', true],
    ['Remote, EMEA', true],
  ])('%s → %s', (loc, expected) => expect(openToUk(loc)).toBe(expected))
})

describe('ukEligibleFor (employer boards)', () => {
  it.each([
    ['Cardiff, London or Remote (UK)', 'hybrid', true],
    ['Barcelona', 'onsite', false],
    ['New York, NY', 'hybrid', false],
    ['Europe', 'remote', true],
    ['Remote - US', 'remote', false],
    ['Berlin', 'remote', false],
    ['New South Wales', 'onsite', false],
    ['London, Ontario', 'onsite', false],
    ['York', 'onsite', true],
  ] as const)('%s (%s) → %s', (loc, mode, expected) => expect(ukEligibleFor(loc, mode)).toBe(expected))
})

describe('matchTitle', () => {
  it('full match when every keyword word is present', () => {
    expect(matchTitle('Senior Front End Developer', role)).toEqual({ kind: 'full', keyword: 'frontend developer' })
  })
  it('partial match on a bonus skill', () => {
    expect(matchTitle('Software Engineer (Vue)', role)).toEqual({ kind: 'partial', term: 'vue' })
  })
  it('rejects titles that only share generic words', () => {
    expect(matchTitle('Applications Developer', role)).toBeNull()
    expect(matchTitle('Plumber', role)).toBeNull()
  })
})

describe('evaluate', () => {
  it('keeps a good match', () => {
    expect(evaluate(job(), role, NOW)).toMatchObject({ keep: true })
  })
  it('drops excluded keywords', () => {
    expect(evaluate(job({ title: 'Junior Frontend Developer' }), role, NOW)).toMatchObject({ keep: false })
  })
  it('drops irrelevant titles (Reed returned a Plumber for "vue developer")', () => {
    expect(evaluate(job({ title: 'Plumber' }), role, NOW)).toMatchObject({ keep: false, reason: 'title not relevant' })
  })
  it('drops old listings', () => {
    expect(evaluate(job({ postedAt: '2026-10-01T00:00:00Z' }), role, NOW)).toMatchObject({ keep: false })
  })
  it('keeps long-open roles from employer boards (they only list open roles)', () => {
    expect(evaluate(job({ source: 'companies', postedAt: '2026-06-01T00:00:00Z' }), role, NOW)).toMatchObject({ keep: true })
  })
  it('drops jobs a source marks as not open to the UK', () => {
    const us = job({ source: 'remoteok', location: 'US Only', salaryCurrency: 'USD', ukEligible: false })
    expect(evaluate(us, role, NOW)).toMatchObject({ keep: false })
    expect(evaluate({ ...us, ukEligible: null }, role, NOW)).toMatchObject({ keep: true })
  })
  it('drops onsite/hybrid when the role is remote only', () => {
    const r = { ...role, remoteMode: 'remote_only' as const }
    expect(evaluate(job({ workMode: 'hybrid' }), r, NOW)).toMatchObject({ keep: false })
    expect(evaluate(job({ workMode: 'unknown' }), r, NOW)).toMatchObject({ keep: true })
  })
  it('drops GBP annual salaries below the minimum but keeps unknown, day-rate and USD', () => {
    expect(evaluate(job({ salaryMin: 30000, salaryMax: 40000 }), role, NOW)).toMatchObject({ keep: false })
    expect(evaluate(job({ salaryMin: null, salaryMax: null }), role, NOW)).toMatchObject({ keep: true })
    expect(evaluate(job({ salaryMin: 500, salaryMax: 600 }), role, NOW)).toMatchObject({ keep: true })
    expect(evaluate(job({ salaryMin: 30000, salaryMax: 40000, salaryCurrency: 'USD' }), role, NOW)).toMatchObject({ keep: true })
  })
})

describe('score', () => {
  const full = { kind: 'full', keyword: 'frontend developer' } as const

  it('gives a perfect job 100', () => {
    expect(score(job(), role, full, NOW)).toEqual({
      score: 100,
      matchedTerms: ['frontend developer', 'vue', 'typescript', 'tailwind', 'remote', 'salary fits'],
    })
  })

  it('ranks remote above hybrid above onsite', () => {
    const s = (workMode: Candidate['workMode']) => score(job({ workMode }), role, full, NOW).score
    expect(s('remote')).toBeGreaterThan(s('hybrid'))
    expect(s('hybrid')).toBeGreaterThan(s('onsite'))
  })

  it('scores a partial title match lower', () => {
    const partial = score(job({ title: 'Software Engineer (Vue)' }), role, { kind: 'partial', term: 'vue' }, NOW)
    expect(partial.score).toBeLessThan(score(job(), role, full, NOW).score)
  })

  it('leaves out components the role does not use', () => {
    const minimal: RoleSearch = { ...role, bonusSkills: [], remoteMode: 'any', minSalary: null }
    expect(score(job({ workMode: 'onsite' }), minimal, full, NOW).score).toBe(100)
  })
})
