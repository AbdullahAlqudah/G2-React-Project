import { sessionEpoch } from '../../services/api'
import { toastStore } from './toastStore'
import { failedResponse, ignoreToastError } from './toastPolicy'

// Explicit opt-in for API calls outside Redux; preserve return values and errors.
export async function notifyRequest(task, key) {
  const epoch = sessionEpoch()
  try {
    const result = await task()
    if (epoch === sessionEpoch()) {
      if (failedResponse(result)) toastStore.publish('error', 'error')
      else if (key) toastStore.publish('success', key)
    }
    return result
  } catch (error) {
    if (epoch === sessionEpoch() && !ignoreToastError(error)) toastStore.publish('error', 'error')
    throw error
  }
}
