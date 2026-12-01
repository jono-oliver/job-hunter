/**
 * Salary helpers shared by server (filtering/scoring) and web (display).
 *
 * Job boards mix annual salaries, day rates and hourly rates in the same
 * fields, so the period is inferred from magnitude.
 */
export type SalaryPeriod = 'year' | 'day' | 'hour'

export function salaryPeriod(amount: number): SalaryPeriod {
  if (amount >= 10_000) return 'year'
  if (amount >= 100) return 'day'
  return 'hour'
}

/** Upper bound of an annual GBP salary, or null if unknown / not comparable. */
export function annualGbpMax(job: {
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string
}): number | null {
  if (job.salaryCurrency !== 'GBP') return null
  const top = job.salaryMax ?? job.salaryMin
  if (!top || salaryPeriod(top) !== 'year') return null
  return top
}

const SYMBOLS: Record<string, string> = { GBP: '£', USD: '$', EUR: '€' }

function compact(n: number): string {
  return n >= 10_000 ? `${Math.round(n / 1000)}k` : n.toLocaleString('en-GB')
}

export function formatSalary(job: {
  salaryMin: number | null
  salaryMax: number | null
  salaryCurrency: string
}): string | null {
  const { salaryMin: min, salaryMax: max } = job
  const top = max ?? min
  if (!top) return null
  const sym = SYMBOLS[job.salaryCurrency] ?? `${job.salaryCurrency} `
  const range = min && max && min !== max ? `${sym}${compact(min)}–${compact(max)}` : `${sym}${compact(top)}`
  const period = salaryPeriod(top)
  return period === 'year' ? range : `${range}/${period}`
}
