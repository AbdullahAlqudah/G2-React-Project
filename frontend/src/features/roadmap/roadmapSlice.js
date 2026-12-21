import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

const url = '/marketplace/roadmap'
const request = method => async (locale, { signal, rejectWithValue }) => {
  try {
    const response = method === 'get'
      ? await api.get(url, { signal, timeout: 10000 })
      : await api.post(url, { locale }, { signal, timeout: 200000 })
    const data = response.data.data
    if (!Array.isArray(data?.context?.skills) || (data.roadmap !== null && !Array.isArray(data.roadmap?.steps))) throw new Error('Invalid roadmap')
    return data
  } catch (error) {
    return rejectWithValue({ status: error.status, message: ({
      401: 'Sign in with your student account.',
      403: 'Only active, verified students can use roadmaps.',
      409: 'Your learning context changed or there are no outstanding skills. Refresh and try again.',
      422: 'This career path cannot be generated in a single roadmap.',
      429: 'Too many requests. Wait a minute before trying again.',
      503: 'AI roadmap is temporarily unavailable. Please try again.',
    })[error.status] || 'Unable to load your roadmap. Please try again.' })
  }
}
export const fetchRoadmap = createAsyncThunk('roadmap/fetch', request('get'))
export const generateRoadmap = createAsyncThunk('roadmap/generate', request('post'), {
  condition: (_, { getState }) => getState().roadmap.status === 'success',
})
const start = (state, action, status) => {
  state.requestId = action.meta.requestId
  state.status = status
  state.error = null
}
const done = (state, action) => {
  if (state.requestId !== action.meta.requestId) return
  state.status = 'success'
  state.data = action.payload
}
const fail = (state, action, retain) => {
  if (state.requestId !== action.meta.requestId) return
  state.status = action.payload?.status === 401 ? 'guest' : retain && state.data && action.payload?.status !== 403 ? 'success' : 'error'
  state.error = action.payload?.message || 'Unable to complete the request.'
  if (state.status !== 'success') state.data = null
}
export default createSlice({
  name: 'roadmap',
  initialState: { data: null, status: 'idle', requestId: null, error: null },
  reducers: {},
  extraReducers: builder => builder
    .addCase(fetchRoadmap.pending, (state, action) => { start(state, action, 'loading'); state.data = null })
    .addCase(fetchRoadmap.fulfilled, done)
    .addCase(fetchRoadmap.rejected, (state, action) => fail(state, action, false))
    .addCase(generateRoadmap.pending, (state, action) => start(state, action, 'generating'))
    .addCase(generateRoadmap.fulfilled, done)
    .addCase(generateRoadmap.rejected, (state, action) => fail(state, action, true)),
}).reducer
