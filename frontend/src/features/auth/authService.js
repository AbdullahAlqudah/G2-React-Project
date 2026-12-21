import axios from 'axios'
import { notifyRequest } from '../../components/notifications/notifyRequest'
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
    return notifyRequest(async () => {
      await this.initializeCsrf()

      const response = await api.post('/auth/register', data)

      return response.data
    }, 'register')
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
    const response = await api.get('/user', { timeout: 8000 })

    const user = response.data?.data
    if (!user?.id || !['student', 'instructor', 'admin'].includes(user.role) ||
        typeof user.email_verified !== 'boolean' || !user.status) {
      throw { message: 'Unable to confirm the current session.' }
    }
    return user
  },

  async forgotPassword(email) {
    return notifyRequest(async () => {
      await this.initializeCsrf()

      const response = await api.post('/auth/forgot-password', {
        email,
      })

      return response.data
    }, 'passwordLink')
  },

  async resetPassword(data) {
    return notifyRequest(async () => {
      await this.initializeCsrf()

      const response = await api.post('/auth/reset-password', data)

      return response.data
    }, 'passwordReset')
  },

  async verifyEmailOtp(data) {
    return notifyRequest(async () => {
      await this.initializeCsrf()
      const response = await api.post('/auth/email/otp/verify', data)
      return response.data
    }, 'verified')
  },

  async resendEmailOtp(email) {
    return notifyRequest(async () => {
      await this.initializeCsrf()
      const response = await api.post('/auth/email/otp/resend', { email })
      return response.data
    }, 'verificationSent')
  },

  async resendVerification() {
    return notifyRequest(async () => {
      await this.initializeCsrf()
      const response = await api.post('/auth/email/resend')

      return response.data
    }, 'verificationSent')
  },
}