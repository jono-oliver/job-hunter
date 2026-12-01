/** Free-text salary parsing for sources that only give a string. */
const CURRENCY_BY_SYMBOL: Record<string, string> = { $: 'USD', '£': 'GBP', '€': 'EUR' }

/** Parse free-text salaries like "$85k - $155k", "£50,000", "$14/hour". */
export function parseSalaryText(text: string): { min: number | null; max: number | null; currency: string } {
  const currency = CURRENCY_BY_SYMBOL[/[$£€]/.exec(text)?.[0] ?? '$'] ?? 'USD'
  const nums = [...text.matchAll(/(\d+(?:[.,]\d+)*)\s*(k)?/gi)]
    .map(([, n, k]) => {
      // "50,000" → thousands separator; "35,3k" → decimal comma.
      const clean = /,\d{3}(?!\d)/.test(n!) ? n!.replace(/,/g, '') : n!.replace(',', '.')
      return parseFloat(clean) * (k ? 1000 : 1)
    })
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(0, 2)
  if (!nums.length) return { min: null, max: null, currency }
  return { min: Math.round(Math.min(...nums)), max: Math.round(Math.max(...nums)), currency }
}
