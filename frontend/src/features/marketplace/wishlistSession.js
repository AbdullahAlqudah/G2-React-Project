import { api } from '../../services/api'

// Temporary consumer of DEV 1's session endpoints until the shared Auth UI is integrated.
export async function signInForWishlist(email, password) {
  const base = new URL(api.defaults.baseURL, window.location.origin).href.replace(/\/+$/, '')
  const csrfUrl = base.replace(/\/api$/, '') + '/sanctum/csrf-cookie'
  await api.get(csrfUrl, { timeout: 10000 })
  await api.post('/auth/login', { email, password }, { timeout: 10000 })
}
