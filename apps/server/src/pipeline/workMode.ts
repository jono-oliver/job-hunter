import type { WorkMode } from '@job-hunter/shared'

// "hybrid", or a split week such as "3 days onsite", "2 days a week in the office", "2 days from home".
const HYBRID =
  /\bhybrid\b|\b\d\s*days?\s*((a|per)\s*week\s*)?(on[- ]?site|in[- ]?(the\s*)?office|at\s*(the\s*)?office|from\s*home|remote(ly)?|wfh)\b/i
const REMOTE = /\b(fully[- ]remote|remote[- ]first|100%\s*remote|remote|work(ing)?\s*from\s*home|wfh|home[- ]based)\b/i
const ONSITE = /\b(on[- ]?site|office[- ]based|in[- ]office|in the office)\b/i

/**
 * Infer remote/hybrid/onsite from listing text. Hybrid is checked first because
 * listings often say "remote" when they mean "partly remote".
 */
export function detectWorkMode(title: string, location: string, description: string): WorkMode {
  const text = `${title}\n${location}\n${description}`
  if (HYBRID.test(text)) return 'hybrid'
  if (REMOTE.test(text)) return 'remote'
  if (ONSITE.test(text)) return 'onsite'
  return 'unknown'
}

const UK_PLACE =
  /\b(uk|u\.k\.|united kingdom|great britain|britain|england|scotland|wales|northern ireland|london|manchester|leeds|bristol|birmingham|edinburgh|glasgow|cardiff|cambridge|oxford|belfast|liverpool|newcastle|sheffield|nottingham|brighton|reading|milton keynes|southampton|york)\b/i
const UK_ELIGIBLE_REGION = /worldwide|anywhere|global|\beurope|\bemea\b|\bgmt\b|\bbst\b|\bcet\b|\butc\b/i

/** Non-UK places whose names contain UK ones ("New York", "New South Wales"…). */
const LOOKALIKES = /\bnew (york|england|south wales|hampshire|jersey)\b|\bcambridge,?\s*ma\b|\blondon,?\s*(ontario|on)\b/gi

/** Does the location name a UK place? */
export function isUkPlace(location: string): boolean {
  return UK_PLACE.test(location.replace(LOOKALIKES, ' '))
}

/**
 * For a remote job's location text: can someone based in the UK apply?
 * "Remote" alone counts as yes; "Remote - US only" doesn't.
 */
export function openToUk(location: string): boolean {
  const rest = location
    .replace(/\b(fully remote|remote|work from home|wfh|only)\b/gi, ' ')
    .replace(/[-–—(),/|:]+/g, ' ')
    .trim()
  return rest === '' || isUkPlace(rest) || UK_ELIGIBLE_REGION.test(rest)
}

/**
 * For employer boards, which list jobs worldwide: a job is relevant if it's in
 * a UK place, or remote and open to UK applicants.
 */
export function ukEligibleFor(location: string, workMode: WorkMode): boolean {
  if (isUkPlace(location)) return true
  return workMode === 'remote' && openToUk(location)
}
