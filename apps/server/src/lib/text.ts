const ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  pound: '£',
  euro: '€',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  rsquo: '’',
  lsquo: '‘',
  rdquo: '”',
  ldquo: '“',
  bull: '•',
}

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1]?.toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(n) ? String.fromCodePoint(n) : m
    }
    return ENTITIES[code.toLowerCase()] ?? m
  })
}

/** Convert listing HTML into readable plain text with paragraph breaks. */
export function htmlToText(input: string, maxLength = 8000): string {
  // Some APIs (Greenhouse, Arbeitnow) send entity-escaped HTML ("&lt;p&gt;"); unescape it first.
  const html = /&lt;\/?[a-z][\s\S]*?&gt;/i.test(input) ? decodeEntities(input) : input
  const text = decodeEntities(
    html
      .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, '')
      .replace(/<li[^>]*>/gi, '\n• ')
      .replace(/<br\s*\/?>|<\/(p|div|h[1-6]|ul|ol|tr)>/gi, '\n')
      .replace(/<[^>]+>/g, '')
      .replace(/<[^>]*$/, ''), // unclosed tag at the end (truncated input)
  )
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
  return text.length > maxLength ? `${text.slice(0, maxLength).trimEnd()}…` : text
}

/**
 * Lowercase and unify common spelling variants so "Front-End Developer",
 * "front end developer" and "Frontend Developer" all compare equal.
 */
export function normalise(s: string): string {
  return s
    .toLowerCase()
    .replace(/\bfront[\s-]+end\b/g, 'frontend')
    .replace(/\bback[\s-]+end\b/g, 'backend')
    .replace(/\bfull[\s-]+stack\b/g, 'fullstack')
    .replace(/\bvue\.?js\b/g, 'vue')
    .replace(/\breact\.?js\b/g, 'react')
    .replace(/\bnode\.?js\b/g, 'node')
    .replace(/\bsr\.?\b/g, 'senior')
    .replace(/\bjr\.?\b/g, 'junior')
}

export function tokens(s: string): string[] {
  return normalise(s)
    .split(/[^a-z0-9#+]+/)
    .filter(Boolean)
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Whole-term, case-insensitive match that copes with terms like "c#" or "node.js". */
export function containsTerm(text: string, term: string): boolean {
  const t = normalise(term).trim()
  if (!t) return false
  return new RegExp(`(?<![a-z0-9])${escapeRegExp(t)}(?![a-z0-9])`).test(normalise(text))
}

/** True when every token of `phrase` appears in `text` (any order). */
export function containsAllTokens(text: string, phrase: string): boolean {
  const have = new Set(tokens(text))
  const need = tokens(phrase)
  return need.length > 0 && need.every((t) => have.has(t))
}

/** Words too generic on their own to make a job title relevant. */
export const GENERIC_TITLE_WORDS = new Set([
  'developer', 'engineer', 'senior', 'junior', 'lead', 'principal', 'staff', 'manager', 'head', 'of',
  'and', 'the', 'a', 'an', 'specialist', 'consultant', 'analyst', 'associate', 'mid', 'level', 'remote',
  'contract', 'permanent', 'i', 'ii', 'iii', 'iv', 'software', 'web', 'developers', 'engineers', 'role',
])

const COMPANY_SUFFIXES = /\b(ltd|limited|plc|llc|inc|incorporated|gmbh|group|uk|co)\b/g

/** Stable key used to spot the same job posted on different boards. */
export function fingerprint(title: string, company: string): string {
  const t = tokens(title).join(' ')
  const c = normalise(company).replace(COMPANY_SUFFIXES, '').replace(/[^a-z0-9]+/g, '')
  return `${t}|${c}`
}
