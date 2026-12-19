import { createApi } from '@reduxjs/toolkit/query/react'
import { api } from '../../services/api'

// Keep the shared Axios client and Sanctum session cookie. No tokens in localStorage.
export const dev1Api = createApi({
  reducerPath: 'dev1Api',
  baseQuery: async ({ url, method = 'GET', data, params }, { signal }) => {
    try {
      const response = await api.request({ url, method, data, params, signal })
      return { data: response.data }
    } catch (error) {
      return { error: { status: error.status ?? 'NETWORK_ERROR', message: error.message, errors: error.errors || {} } }
    }
  },
  tagTypes: ['AdminData', 'Profile'],
  endpoints: builder => ({
    read: builder.query({
      query: ({ url, params }) => ({ url, params }),
      providesTags: (result, error, { url }) => [url.startsWith('/profile') ? 'Profile' : 'AdminData'],
    }),
    write: builder.mutation({
      query: args => args,
      invalidatesTags: (_result, error, { url }) => error && url !== '/admin/ai-insights/generate' ? [] : [url.startsWith('/profile') ? 'Profile' : 'AdminData'],
    }),
  }),
})

export const { useReadQuery, useWriteMutation } = dev1Api
