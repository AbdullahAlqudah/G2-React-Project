import axios from 'axios'
import { api } from '../../services/api'

const csrf = axios.create({
  baseURL: api.defaults.baseURL.replace(/\/api\/?$/, ''),
  withCredentials: true,
  withXSRFToken: true,
  headers: {
    Accept: 'application/json',
  },
})

export const authService = {
  continueWithGoogle() {
  const backendUrl = api.defaults.baseURL.replace(/\/api\/?$/, '')

  window.location.assign(`${backendUrl}/auth/google/redirect`)
},
  async initializeCsrf() {
    try {
      await csrf.get('/sanctum/csrf-cookie')
    } catch (error) {
      // Keep rejected Redux payloads serializable, including CSRF/network failures.
      throw {
        status: error.response?.status,
        message: error.response?.data?.message || 'Unable to initialize the secure session.',
        errors: error.response?.data?.errors || {},
      }
    }
  },

  async register(data) {
    await this.initializeCsrf()

    const response = await api.post('/auth/register', data)

    return response.data
  },

  async login(credentials) {
    await this.initializeCsrf()

    const response = await api.post('/auth/login', credentials)

    return response.data
  },

  async logout() {
    await this.initializeCsrf()
    await api.post('/auth/logout')
  },

  async getCurrentUser() {
    const response = await api.get('/user')

    return response.data.data
  },

  async forgotPassword(email) {
    await this.initializeCsrf()

    const response = await api.post('/auth/forgot-password', {
      email,
    })

    return response.data
  },

  async resetPassword(data) {
    await this.initializeCsrf()

    const response = await api.post('/auth/reset-password', data)

    return response.data
  },

  async verifyEmailOtp(data) {
    await this.initializeCsrf()
    const response = await api.post('/auth/email/otp/verify', data)
    return response.data
  },

  async resendEmailOtp(email) {
    await this.initializeCsrf()
    const response = await api.post('/auth/email/otp/resend', { email })
    return response.data
  },

  async resendVerification() {
    await this.initializeCsrf()
    const response = await api.post('/auth/email/resend')

    return response.data
  },
}