import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

const url = '/marketplace/recommendations'
const errorPayload = error => ({
  status: error.status,
  message: ({
    401: 'Sign in with your student account.',
    403: 'Only active, verified students can use recommendations.',
    409: 'Choose a career goal or refresh your learning context.',
    422: 'The selected career goal is no longer available.',
    429: 'Too many requests. Wait a minute before trying again.',
    503: 'AI recommendations are temporarily unavailable. Please try again.',
  })[error.status] || 'Unable to complete the request. Please try again.',
})
const contextValid = data => Array.isArray(data?.career_paths) && Array.isArray(data?.skills)
export const fetchRecommendationContext = createAsyncThunk('recommendations/context', async (_, { signal, rejectWithValue }) => {
  try {
    const { data: { data } } = await api.get(url, { signal, timeout: 10000 })
    if (!contextValid(data)) throw new Error('Invalid context')
    return data
  } catch (error) { return rejectWithValue(errorPayload(error)) }
})
export const saveCareerGoal = createAsyncThunk('recommendations/goal', async (id, { signal, rejectWithValue }) => {
  try {
    const { data: { data } } = await api.put(url + '/career-goal', { career_path_id: id }, { signal, timeout: 10000 })
    if (!contextValid(data)) throw new Error('Invalid context')
    return data
  } catch (error) { return rejectWithValue(errorPayload(error)) }
})
export const generateRecommendations = createAsyncThunk('recommendations/generate', async (locale, { signal, rejectWithValue }) => {
  try {
    const { data: { data } } = await api.post(url, { locale }, { signal, timeout: 90000 })
    if (!Array.isArray(data?.free) || !Array.isArray(data?.paid) || !Array.isArray(data?.context?.skills)) throw new Error('Invalid results')
    return data
  } catch (error) { return rejectWithValue(errorPayload(error)) }
}, { condition: (_, { getState }) => getState().recommendations.status === 'success' })

const start = (state, action, status) => {
  state.requestId = action.meta.requestId; state.status = status; state.error = null; state.result = null
}
const fail = (state, action, retainContext) => {
  if (state.requestId !== action.meta.requestId) return
  state.status = action.payload?.status === 401 ? 'guest' : retainContext && state.context ? 'success' : 'error'
  state.error = action.payload?.message || 'Unable to complete the request.'
  if (state.status !== 'success') state.context = null
}
const contextReady = (state, action) => {
  if (state.requestId !== action.meta.requestId) return
  state.status = 'success'; state.context = action.payload
}
const slice = createSlice({
  name: 'recommendations',
  initialState: { context: null, result: null, status: 'idle', error: null, requestId: null },
  reducers: {},
  extraReducers: builder => builder
    .addCase(fetchRecommendationContext.pending, (state, action) => { start(state, action, 'loading'); state.context = null })
    .addCase(fetchRecommendationContext.fulfilled, contextReady)
    .addCase(fetchRecommendationContext.rejected, (state, action) => fail(state, action, false))
    .addCase(saveCareerGoal.pending, (state, action) => start(state, action, 'saving'))
    .addCase(saveCareerGoal.fulfilled, contextReady)
    .addCase(saveCareerGoal.rejected, (state, action) => fail(state, action, true))
    .addCase(generateRecommendations.pending, (state, action) => start(state, action, 'generating'))
    .addCase(generateRecommendations.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = 'success'; state.result = action.payload
      state.context = { ...state.context, ...action.payload.context }
    })
    .addCase(generateRecommendations.rejected, (state, action) => fail(state, action, true)),
})
export default slice.reducer
