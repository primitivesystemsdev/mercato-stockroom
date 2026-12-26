'use client'

import { createElement as h, useEffect, useState } from 'react'
import { useOrganizationScopeVersion } from '@open-mercato/shared/lib/frontend/useOrganizationScope'
import { useT } from '@open-mercato/shared/lib/i18n/context'
import { Button } from '@open-mercato/ui/primitives/button'
import { Input } from '@open-mercato/ui/primitives/input'
import { Textarea } from '@open-mercato/ui/primitives/textarea'
import { parsePlan, sample, summarize } from '../../lib/plan.js'

const empty = { csv: '', lead: '4', available: '' }
const example = { csv: sample, lead: '4', available: '180' }

export default function Planner() {
  return h(Sheet, { key: useOrganizationScopeVersion() })
}

function Sheet() {
  const t = useT()
  const [draft, setDraft] = useState(empty)
  const [checked, setChecked] = useState(null)

  function edit(next) {
    setChecked(null)
    setDraft(next)
  }

  function field(key) {
    return {
      value: draft[key], autoComplete: 'off',
      onChange: event => edit({ ...draft, [key]: event.currentTarget.value }),
    }
  }

  function calculate() {
    setChecked(parsePlan(draft.csv, draft.lead, draft.available))
  }

  return h('section', { className: 'max-w-2xl space-y-5' },
    h('h1', { className: 'text-2xl font-semibold' }, t('stockroom.title')),
    h('p', null, t('stockroom.help')),
    h('div', { className: 'flex gap-2' },
      h(Button, { type: 'button', variant: 'outline', onClick: () => edit(example) }, t('stockroom.sample')),
      h(Button, { type: 'button', variant: 'ghost', onClick: () => edit(empty) }, t('stockroom.clear')),
    ),
    h('label', { className: 'block space-y-2' },
      h('span', { className: 'font-medium' }, t('stockroom.history')),
      h(Textarea, {
        ...field('csv'), rows: 8, className: 'font-mono', spellCheck: false,
        placeholder: 'week,units\n2026-01-05,42\n2026-01-12,38',
      }),
      h('span', { className: 'text-sm text-muted-foreground' }, t('stockroom.csv')),
    ),
    h('div', { className: 'grid gap-4 sm:grid-cols-2' },
      h('label', { className: 'space-y-2' }, t('stockroom.lead'), h(Input, { inputMode: 'numeric', ...field('lead') })),
      h('label', { className: 'space-y-2' }, t('stockroom.available'), h(Input, { inputMode: 'numeric', ...field('available') })),
    ),
    h(Button, { type: 'button', onClick: calculate }, t('stockroom.run')),
    checked && (checked.problem
      ? h('p', { role: 'alert' }, t('stockroom.error.' + checked.problem, { line: checked.line ?? 0 }))
      : h(Result, { plan: checked })),
    h('p', { className: 'text-sm text-muted-foreground' }, t('stockroom.limits')),
  )
}

function useForecast(plan) {
  const [result, setResult] = useState(null)
  useEffect(() => {
    setResult(null)
    let worker
    try {
      worker = new Worker(new URL('../../lib/forecast.worker.js', import.meta.url), { type: 'module' })
    } catch {
      setResult('failed')
      return
    }
    let active = true
    const timer = setTimeout(fail, 10_000)
    function stop() {
      if (!active) return
      active = false
      clearTimeout(timer)
      worker.terminate()
    }
    function fail() {
      if (active) setResult('failed')
      stop()
    }
    worker.onerror = fail
    worker.onmessageerror = fail
    worker.onmessage = ({ data }) => {
      if (!active) return
      try {
        setResult(summarize(plan, data))
        stop()
      } catch { fail() }
    }
    try { worker.postMessage(plan.input) } catch { fail() }
    return stop
  }, [plan])
  return result
}

function metric(label, value) {
  return h('div', null, h('dt', null, label), h('dd', { className: 'text-2xl font-semibold' }, value))
}

function Result({ plan }) {
  const t = useT()
  const result = useForecast(plan)
  if (result === 'failed') return h('p', { role: 'alert' }, t('stockroom.failed'))
  if (!result) return h('p', { role: 'status' }, t('stockroom.busy'))
  return h('div', { role: 'status', className: 'space-y-3 rounded-lg border p-4' },
    h('p', null, t('stockroom.range', { first: plan.first, last: plan.last, count: plan.input.history.length })),
    h('dl', { className: 'grid grid-cols-2 gap-4' },
      metric(t('stockroom.target'), result.target),
      metric(t('stockroom.shortfall'), result.shortfall),
    ),
    h('p', null, t('stockroom.explain', { weeks: plan.input.horizon })),
  )
}
