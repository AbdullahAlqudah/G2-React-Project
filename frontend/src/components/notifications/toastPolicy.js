import { toastStore } from './toastStore.js'

const thunks = {
  'cart/change': arg => ({ add: 'cartAdd', remove: 'cartRemove', clear: 'cartClear', move: 'cartMove' })[arg?.action],
  'wishlist/change': arg => arg?.remove ? 'wishlistRemove' : 'wishlistAdd',
  'enrollment/create': () => 'enrolled',
  'studentReview/mutate': arg => arg?.action === 'delete' ? 'reviewDeleted' : 'reviewSaved',
  'career/saveCareerGoal': () => 'goalSaved',
  'recommendations/goal': () => 'goalSaved',
  'recommendations/generate': () => 'request',
  'roadmap/generate': () => 'request',
  'analysis/runCareerAnalysis': () => 'request',
  'analysis/runJobAnalysis': () => 'request',
  // Checkout only starts Stripe checkout; a fulfilled request is not a paid order.
  'checkout/start': () => 'errorOnly',
  'auth/login': () => 'errorOnly',
  'auth/logout': () => 'errorOnly',
}
const studentActions = {
  saveLessonProgress: arg => arg?.data?.action === 'complete' ? 'lessonComplete' : null,
  startPlacement: () => 'assessmentStart',
  startCourseQuiz: () => 'assessmentStart',
  submitPlacement: () => 'assessmentSubmit',
  submitCourseQuiz: () => 'assessmentSubmit',
  completeCourse: () => 'courseComplete',
  issueCertificate: () => 'certificate',
  updateRoadmapStep: () => 'saved',
  sendStudyMessage: () => 'errorOnly',
  clearStudyHistory: () => 'historyCleared',
  gradeCourseAttempt: () => 'request',
  gradePlacementAttempt: () => 'request',
}
function writeMessage(config) {
  const method = config?.method?.toUpperCase()
  if (!['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) return null
  const url = config?.url || ''
  if (/^\/admin\/courses\/[^/]+\/suspend$/.test(url)) return 'suspended'
  if (/^\/admin\/courses\/[^/]+\/approve$/.test(url)) return 'approved'
  if (/^\/admin\/courses\/[^/]+\/reject$/.test(url)) return 'rejected'
  if (/\/request-approval$/.test(url)) return 'approvalRequested'
  if (/\/publish$/.test(url)) return 'published'
  if (/\/unpublish$/.test(url)) return 'unpublished'
  if (/\/(generate|generate-quiz)$/.test(url)) return 'request'
  if (method === 'DELETE') return 'deleted'
  if (method === 'PUT' || method === 'PATCH') return 'saved'
  return 'success'
}
export function toastActionKey(action) {
  const { arg, requestStatus } = action.meta ?? {}
  if (!['pending', 'fulfilled', 'rejected'].includes(requestStatus) || typeof action.type !== 'string') return null
  const prefix = action.type.slice(0, -(requestStatus.length + 1))
  if (Object.hasOwn(thunks, prefix)) return thunks[prefix](arg)
  if (arg?.type !== 'mutation') return null
  if (prefix === 'dev1Api/executeMutation' && arg.endpointName === 'write' ||
      prefix === 'instructorApi/executeMutation' && arg.endpointName === 'action') {
    return writeMessage(arg.originalArgs)
  }
  if (prefix === 'studentApi/executeMutation' && Object.hasOwn(studentActions, arg.endpointName)) {
    return studentActions[arg.endpointName](arg.originalArgs)
  }
  return null
}
const boundaries = new Set(['auth/clearSession', 'auth/initialize/fulfilled', 'auth/login/fulfilled', 'auth/logout/fulfilled'])
export function ignoreToastError(error) {
  return error?.status === 'SESSION_CHANGED' || error?.name === 'AbortError' || error?.code === 'ERR_CANCELED'
}

export function failedResponse(payload) {
  return payload?.success === false || payload?.data?.success === false ||
    payload?.status === 'failed' || payload?.data?.status === 'failed'
}

export function createToastMiddleware(notifications = toastStore) {
  const pending = new Set()
  let generation = 0
  return () => next => action => {
    const key = toastActionKey(action)
    const { requestId, requestStatus, aborted, condition } = action.meta ?? {}
    if (key && requestId && requestStatus === 'pending') pending.add(requestId)
    const settled = key && requestId && ['fulfilled', 'rejected'].includes(requestStatus) && pending.delete(requestId)
    const boundary = boundaries.has(action.type)
    if (boundary) {
      generation++
      pending.clear()
      notifications.clear()
    }
    const currentGeneration = generation
    const result = next(action)
    if (!boundary && generation === currentGeneration && settled && !aborted && !condition) {
      if (requestStatus === 'rejected' && !ignoreToastError(action.payload) && !ignoreToastError(action.error)) notifications.publish('error', 'error')
      if (requestStatus === 'fulfilled') {
        if (failedResponse(action.payload)) notifications.publish('error', 'error')
        else if (key !== 'errorOnly') notifications.publish('success', key)
      }
    }
    return result
  }
}
