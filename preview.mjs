// Checkout only. Use the planner's exact CSV checks and seeded calculation in Node.
import messages from './src/modules/stockroom/i18n/en.json' with { type: 'json' }
import { forecast } from './src/modules/stockroom/lib/demand.js'
import { parsePlan, sample, summarize } from './src/modules/stockroom/lib/plan.js'

async function readPlan(lead, available) {
  let csv = ''
  process.stdin.setEncoding('utf8')
  for await (const chunk of process.stdin) {
    csv += chunk
    if (csv.length > 16_384) break
  }
  return parsePlan(csv, lead, available)
}

async function preview(args) {
  let plan
  if (args.length === 1 && args[0] === '--sample') {
    plan = parsePlan(sample, '4', '180')
  } else if (args.length === 2 && !process.stdin.isTTY) {
    plan = await readPlan(...args)
  } else {
    throw new Error('Use node preview.mjs --sample or node preview.mjs WEEKS AVAILABLE < weeks.csv')
  }
  if (plan.problem) {
    throw new Error(messages['stockroom.error.' + plan.problem].replace('{line}', plan.line))
  }
  console.log(JSON.stringify(summarize(plan, forecast(plan.input))))
}

preview(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
