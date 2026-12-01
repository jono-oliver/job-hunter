/**
 * Deterministic colours so each role and company keeps the same identity
 * everywhere it appears (side nav dot, cards, monograms, sparklines).
 */
// Ordered so neighbouring role ids get clearly different colours.
const ROLE_HUES = [262, 199, 330, 32, 158, 290, 55, 12]

export function roleHue(roleId: number): number {
  return ROLE_HUES[Math.abs(roleId) % ROLE_HUES.length]!
}

export function roleColor(roleId: number, lightness = 68, chroma = 0.16, alpha = 1): string {
  return `oklch(${lightness}% ${chroma} ${roleHue(roleId)} / ${alpha})`
}

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

export function companyHue(company: string): number {
  return hash(company.toLowerCase()) % 360
}

export function initials(name: string): string {
  const words = name
    .replace(/\b(ltd|limited|plc|inc|llc|group|recruitment|consultancy)\b\.?/gi, '')
    .split(/[\s&/-]+/)
    .filter((w) => /[a-z0-9]/i.test(w))
  if (!words.length) return '?'
  if (words.length === 1) return words[0]!.slice(0, 2).toUpperCase()
  return (words[0]![0]! + words[1]![0]!).toUpperCase()
}

export type ScoreTier = { label: string; color: string; soft: string }

export function scoreTier(score: number): ScoreTier {
  if (score >= 75) return { label: 'Strong match', color: 'var(--good)', soft: 'var(--good-soft)' }
  if (score >= 55) return { label: 'Good match', color: 'var(--accent)', soft: 'var(--accent-soft)' }
  if (score >= 40) return { label: 'Fair match', color: 'var(--warn)', soft: 'var(--warn-soft)' }
  return { label: 'Weak match', color: 'var(--text-faint)', soft: 'var(--surface-2)' }
}

export function greeting(d = new Date()): string {
  const h = d.getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

/** How to name where a job came from ("Reed", or "Monzo careers" for employer boards). */
export function sourceName(job: { source: string; company: string }, labels: Record<string, string>): string {
  return job.source === 'companies' ? `${job.company} careers` : (labels[job.source] ?? job.source)
}
