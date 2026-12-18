import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

const sections = ['featured_courses', 'categories', 'top_instructors', 'career_paths', 'testimonials']

export const fetchLanding = createAsyncThunk(
  'landing/fetch',
  async (categoryId, { rejectWithValue, signal }) => {
    try {
      const response = await api.get('/marketplace/landing', {
        params: categoryId ? { category_id: categoryId } : {},
        timeout: 10000,
        signal,
      })
      const data = response.data?.data
      if (!sections.every((key) => Array.isArray(data?.[key]))) {
        return rejectWithValue('The course catalog returned an unexpected response.')
      }
      return data
    } catch (error) {
      return rejectWithValue(error.status === 422
        ? 'Choose a valid course category.'
        : 'We could not load the course catalog. Please try again.')
    }
  },
  {
    // A second mount in React StrictMode should not repeat an in-flight request.
    condition: (_, { getState }) => getState().landing.status !== 'loading',
  },
)

const landingSlice = createSlice({
  name: 'landing',
  initialState: { status: 'idle', data: null, categoryId: '', error: null },
  reducers: { invalidateLanding: state => { state.status = 'idle'; state.data = null } },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLanding.pending, (state, action) => {
        state.status = 'loading'
        state.categoryId = action.meta.arg || ''
        state.error = null
      })
      .addCase(fetchLanding.fulfilled, (state, action) => {
        state.status = 'success'
        state.data = action.payload
      })
      .addCase(fetchLanding.rejected, (state, action) => {
        state.status = 'error'
        state.error = action.payload || 'The request failed. Please try again.'
      })
  },
})

export const { invalidateLanding } = landingSlice.actions
export default landingSlice.reducer
