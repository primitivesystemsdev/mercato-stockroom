import { forecast } from './demand.js'

self.onmessage = ({ data }) => {
  try {
    self.postMessage(forecast(data))
  } catch {
    self.postMessage(null)
  }
}
