// Stockroom's seeded weekly resampling, restricted to this planner's settings.
// https://github.com/primitivesystemsdev/nextjs-web-worker/blob/d20eaa2fff662dc99d7b9a5b12764626544741b4/lib/demand.ts
export const settings = Object.freeze({ trials: 5000, seed: 7 })
export const limits = Object.freeze({ minWeeks: 4, maxWeeks: 520, units: 1_000_000, lead: 12 })

function randomGenerator(seed) {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let bits = Math.imul(state ^ (state >>> 15), state | 1)
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
    return ((bits ^ (bits >>> 14)) >>> 0) / 4294967296
  }
}

export function forecast({ history, horizon, trials, seed }) {
  if (!Array.isArray(history) || history.length < limits.minWeeks || history.length > limits.maxWeeks ||
      !Number.isInteger(horizon) || horizon < 1 || horizon > limits.lead ||
      trials !== settings.trials || seed !== settings.seed) throw new RangeError('Invalid forecast settings')
  for (const count of history) {
    if (!Number.isInteger(count) || count < 0 || count > limits.units) throw new RangeError('Invalid weekly units')
  }
  const random = randomGenerator(seed)
  const totals = new Uint32Array(trials)
  let sum = 0
  for (let trial = 0; trial < trials; trial++) {
    for (let week = 0; week < horizon; week++) {
      totals[trial] += history[Math.floor(random() * history.length)]
    }
    sum += totals[trial]
  }
  totals.sort()
  const percentile = p => totals[Math.ceil(trials * p / 100) - 1]
  return {
    horizon, trials, mean: Math.round((sum / trials) * 100) / 100,
    p10: percentile(10), p50: percentile(50), p90: percentile(90),
  }
}
