import { createElement as h } from 'react'
import { Page, PageBody } from '@open-mercato/ui/backend/Page'
import Planner from './Planner.js'

export default function StockroomPage() {
  return h(Page, null, h(PageBody, null, h(Planner)))
}
