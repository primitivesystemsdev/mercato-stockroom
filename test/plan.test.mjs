import assert from 'node:assert/strict'
import test from 'node:test'
import { forecast } from '../src/modules/stockroom/lib/demand.js'
import { parsePlan, sample, summarize } from '../src/modules/stockroom/lib/plan.js'

function valid(csv = sample, horizon = '4', stock = '180') {
  const plan = parsePlan(csv, horizon, stock)
  if ('problem' in plan) assert.fail(JSON.stringify(plan))
  return plan
}

test('the same four and ten week forecasts as the public Stockroom sample', () => {
  const plan = valid('\uFEFF' + sample.replaceAll('\n', '\r\n') + '\r\n')
  assert.equal(plan.first, '2026-01-05')
  assert.equal(plan.last, '2026-03-23')
  assert.equal(plan.input.history.length, 12)
  assert.deepEqual(summarize(plan, forecast(plan.input)), { target: 199, shortfall: 19 })
  const ten = valid(sample, '10', '500')
  const result = forecast(ten.input)
  assert.deepEqual(result, { horizon: 10, trials: 5000, mean: 462.94, p10: 442, p50: 463, p90: 484 })
  assert.deepEqual(summarize(ten, result), { target: 484, shortfall: 0 })
  assert.throws(() => summarize(plan, result))
  assert.throws(() => summarize(ten, { ...result, p90: 551 }))
})

test('weekly gaps, duplicates and invalid calendar dates identify the line', () => {
  for (const date of ['2026-01-05', '2026-01-19', '2026-01-11']) {
    assert.deepEqual(parsePlan(sample.replace('2026-01-12', date), '4', '100'), { problem: 'gap', line: 3 })
  }
  assert.deepEqual(parsePlan(sample.replace('2026-01-12', '2026-02-30'), '4', '100'), { problem: 'row', line: 3 })
  assert.deepEqual(parsePlan(sample.replace('2026-01-12,38\n', ''), '4', '100'), { problem: 'gap', line: 3 })
})

test('the first week starts on a real Monday in years 0001 to 9999', () => {
  const check = date => parsePlan(sample.replace('2026-01-05', date), '4', '180')
  assert.deepEqual(check('2026-01-04'), { problem: 'monday', line: 2 })
  assert.deepEqual(check('0000-01-03'), { problem: 'row', line: 2 })
  const earliest = valid('week,units\n0001-01-01,6\n0001-01-08,7\n0001-01-15,8\n0001-01-22,0')
  assert.equal(earliest.first, '0001-01-01')
})

test('explicit zero sales differ from missing weeks, even across a leap day', () => {
  const zero = valid('week,units\n2024-02-19,0\n2024-02-26,0\n2024-03-04,0\n2024-03-11,0', '1', '0')
  assert.deepEqual(summarize(zero, forecast(zero.input)), { target: 0, shortfall: 0 })
})

test('rejects unrelated fields, malformed values and out-of-range inputs', () => {
  for (const value of ['', '-2', '1.2', '2,3', '1000001', ' 2', '5e1', '=2+2']) {
    assert.deepEqual(parsePlan(sample.replace(',42', ',' + value), '4', '100'), { problem: 'row', line: 2 })
  }
  assert.deepEqual(parsePlan('sales\n' + sample, '4', '100'), { problem: 'format' })
  for (const csv of ['week,units\n2024-01-01,0', sample.repeat(100)])
    assert.deepEqual(parsePlan(csv, '4', '100'), { problem: 'size' })
  for (const value of ['0', '13', '1.5', ''])
    assert.deepEqual(parsePlan(sample, value, '100'), { problem: 'horizon' })
  for (const value of ['-1', '104000001', '', '1.1'])
    assert.deepEqual(parsePlan(sample, '4', value), { problem: 'stock' })
})

test('520 complete weeks fit and 521 do not', () => {
  const rows = Array.from({ length: 521 }, (_, i) =>
    new Date(Date.UTC(2016, 0, 4 + i * 7)).toISOString().slice(0, 10) + ',1000000')
  const max = valid('week,units\n' + rows.slice(0, 520).join('\n'), '12', '0')
  assert.equal(summarize(max, forecast(max.input)).target, 12000000)
  assert.deepEqual(parsePlan('week,units\n' + rows.join('\n'), '12', '0'), { problem: 'size' })
})

test('Stockroom sample p90 across all twelve lead times', () => {
  const expected = [53, 102, 151, 199, 247, 294, 342, 389, 437, 484, 531, 578]
  for (const [index, units] of expected.entries()) {
    const plan = valid(sample, String(index + 1))
    assert.equal(forecast(plan.input).p90, units)
  }
})

test('the worker gets only demand parameters and enforces the calculation limits', async () => {
  const messages = []
  const port = { postMessage: value => messages.push(value) }
  Object.defineProperty(globalThis, 'self', { value: port, configurable: true })
  try {
    await import('../src/modules/stockroom/lib/forecast.worker.js')
    const { input } = valid()
    assert.deepEqual(Object.keys(input).sort(), ['history', 'horizon', 'seed', 'trials'])
    port.onmessage({ data: input })
    for (const changes of [{ history: [] }, { trials: 5001 }, { seed: 0 }, { horizon: 13 }, { history: [0, 0, 0, -1] }])
      port.onmessage({ data: { ...input, ...changes } })
    assert.deepEqual(messages, [forecast(input), null, null, null, null, null])
  } finally {
    Reflect.deleteProperty(globalThis, 'self')
  }
})
