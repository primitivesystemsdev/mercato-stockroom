import { limits, settings } from './demand.js'

export const sample = `week,units
2026-01-05,42
2026-01-12,38
2026-01-19,51
2026-01-26,47
2026-02-02,40
2026-02-09,55
2026-02-16,49
2026-02-23,44
2026-03-02,53
2026-03-09,46
2026-03-16,50
2026-03-23,41`

function whole(value, max) {
  return typeof value === 'string' && /^(0|[1-9]\d{0,8})$/.test(value) && Number(value) <= max
}

function weekStart(value) {
  if (value.startsWith('0000-') || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(value + 'T00:00:00Z')
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null
  return date.getTime()
}

// One product, one complete week per row. A gap is not evidence of zero sales.
export function parsePlan(csv, lead, available) {
  if (!whole(lead, limits.lead) || lead === '0') return { problem: 'horizon' }
  if (!whole(available, 104_000_000)) return { problem: 'stock' }
  if (csv.length > 16_384) return { problem: 'size' }
  const lines = csv.replace(/^\uFEFF/, '').replace(/\r?\n$/, '').split(/\r?\n/)
  if (lines.shift() !== 'week,units') return { problem: 'format' }
  if (lines.length < limits.minWeeks || lines.length > limits.maxWeeks) return { problem: 'size' }
  const history = []
  let previous
  for (const [index, row] of lines.entries()) {
    const fields = row.split(',')
    const day = weekStart(fields[0])
    if (fields.length !== 2 || day === null || !whole(fields[1], limits.units))
      return { problem: 'row', line: index + 2 }
    if (previous === undefined && new Date(day).getUTCDay() !== 1)
      return { problem: 'monday', line: index + 2 }
    if (previous !== undefined && day - previous !== 7 * 86_400_000)
      return { problem: 'gap', line: index + 2 }
    previous = day
    history.push(Number(fields[1]))
  }
  return {
    input: { history, horizon: Number(lead), ...settings },
    stock: Number(available),
    first: lines[0].slice(0, 10),
    last: lines.at(-1).slice(0, 10),
  }
}

export function summarize(plan, result) {
  const { horizon, history, trials } = plan.input
  if (result?.horizon !== horizon || result.trials !== trials ||
      !Number.isSafeInteger(result.p90) || result.p90 < Math.min(...history) * horizon ||
      result.p90 > Math.max(...history) * horizon) throw new Error('Invalid forecast')
  return { target: result.p90, shortfall: Math.max(0, result.p90 - plan.stock) }
}
