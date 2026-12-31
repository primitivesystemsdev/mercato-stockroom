import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { sample } from '../src/modules/stockroom/lib/plan.js'

function run(args, input = '') {
  return spawnSync(process.execPath, ['preview.mjs', ...args], {
    cwd: new URL('../', import.meta.url), input, encoding: 'utf8', timeout: 5000,
  })
}

test('a checkout gives the sample target and checks a separate CSV without a host', () => {
  const demo = run(['--sample'])
  assert.equal(demo.status, 0, demo.stderr)
  assert.deepEqual(JSON.parse(demo.stdout), { target: 199, shortfall: 19 })
  const local = run(['10', '500'], sample + '\n')
  assert.equal(local.status, 0, local.stderr)
  assert.deepEqual(JSON.parse(local.stdout), { target: 484, shortfall: 0 })
})

test('wrong or missing input never falls back to the sample', () => {
  const gap = run(['4', '180'], sample.replace('2026-01-12,38\n', ''))
  assert.match(gap.stderr, /line 3/i)
  for (const reply of [gap, run([]), run(['4', '180']), run(['4', '180'], sample.repeat(200))]) {
    assert.equal(reply.status, 1)
    assert.equal(reply.stdout, '')
    assert.doesNotMatch(reply.stderr, /2026-/)
  }
})
