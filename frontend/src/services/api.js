import axios from 'axios'

// The store registers these callbacks once, avoiding an import cycle.
let readAuth = () => null
let invalidateSession = () => {}
let epoch = 0
let identity = null

export function configureSessionTracking(getAuth, onExpired) {
  readAuth = getAuth
  invalidateSession = onExpired
  sessionEpoch()
}

export function sessionEpoch() {
  const current = readAuth()?.user?.id ?? null
  if (current !== identity) {
    identity = current
    epoch += 1
  }
  return epoch
}

const staleSession = () => ({ status: 'SESSION_CHANGED', message: 'تغيّرت جلسة الحساب. أعد المحاولة.', errors: {} })

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
})

api.interceptors.request.use(config => {
  config.sessionEpoch = sessionEpoch()
  return config
}, undefined, { synchronous: true })

api.interceptors.response.use(
  (response) => response.config.sessionEpoch === sessionEpoch()
    ? response
    : Promise.reject(staleSession()),
  (error) => {
    const response = error.response
    if (error.config && error.config.sessionEpoch !== sessionEpoch()) {
      return Promise.reject(staleSession())
    }
    const auth = readAuth()
    const sessionExpired = response?.status === 401 ||
      (response?.status === 403 && response?.data?.message === 'Your account is blocked.')
    if (sessionExpired && auth?.user && !auth.loading) {
      invalidateSession()
      sessionEpoch()
    }
    return Promise.reject({
      status: response?.status,
      message: response?.data?.message || 'Unable to complete the request.',
      errors: response?.data?.errors || {},
    })
  },
)
