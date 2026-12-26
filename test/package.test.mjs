import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { metadata } from '@primitivesystemsdev/mercato-stockroom'
import { metadata as moduleInfo } from '@primitivesystemsdev/mercato-stockroom/modules/stockroom/index'
import { features } from '@primitivesystemsdev/mercato-stockroom/modules/stockroom/acl'
import { privacy } from '@primitivesystemsdev/mercato-stockroom/modules/stockroom/privacy'
import { dataExit } from '@primitivesystemsdev/mercato-stockroom/modules/stockroom/data-exit'
import { metadata as page } from '@primitivesystemsdev/mercato-stockroom/modules/stockroom/backend/stockroom/page.meta'
import en from '@primitivesystemsdev/mercato-stockroom/modules/stockroom/i18n/en.json' with { type: 'json' }

test('the public entrypoints and the discovery literal agree', () => {
  const source = readFileSync(new URL('../src/modules/stockroom/index.ts', import.meta.url), 'utf8')
  const literal = source.split('export const metadata = ')[1]
  assert.deepEqual(metadata, JSON.parse(literal))
  assert.equal(moduleInfo, metadata)
  assert.equal(page.requireAuth, true)
  assert.deepEqual(page.requireFeatures, ['stockroom.plan'])
  assert.equal(features[0].id, page.requireFeatures[0])
  assert.equal(features[0].module, metadata.name)
  assert.deepEqual(privacy.dataClasses, [])
  assert.deepEqual(dataExit, {})
})

test('all five languages have the same messages and placeholders', async () => {
  assert.equal(en[page.pageTitleKey], page.pageTitle)
  const slots = value => (value.match(/\{\w+\}/g) ?? []).sort()
  for (const locale of ['de', 'es', 'ko', 'pl']) {
    const name = '@primitivesystemsdev/mercato-stockroom/modules/stockroom/i18n/' + locale + '.json'
    const { default: other } = await import(name, { with: { type: 'json' } })
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort())
    for (const key in en) assert.deepEqual(slots(other[key]), slots(en[key]), key + ' ' + locale)
  }
})
