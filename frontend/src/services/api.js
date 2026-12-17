import axios from 'axios'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000/api',
  withCredentials: true,
  withXSRFToken: true,
  headers: { Accept: 'application/json' },
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const response = error.response
    return Promise.reject({
      status: response?.status,
      message: response?.data?.message || 'Unable to complete the request.',
      errors: response?.data?.errors || {},
    })
  },
)
