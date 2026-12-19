import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

export const fetchInstructorProfile = createAsyncThunk(
  'instructorProfile/fetch',
  async ({ id, page }, { rejectWithValue, signal }) => {
    try {
      const { data } = await api.get('/marketplace/instructors/' + encodeURIComponent(id), {
        params: { page }, timeout: 10000, signal,
      })
      const profile = data?.data
      if (String(profile?.id) !== id || !Array.isArray(profile.courses) ||
        !Array.isArray(profile.reviews) || !profile.courses_meta) {
        return rejectWithValue('Unable to read instructor profile.')
      }
      return profile
    } catch (error) {
      if (error.status === 404) return rejectWithValue('Instructor not found or no longer available.')
      if (error.status === 422) return rejectWithValue('Invalid course page number.')
      return rejectWithValue('Unable to load instructor profile. Please try again.')
    }
  },
  { condition: ({ id, page }, { getState }) => {
    const state = getState().instructorProfile
    return state.status !== 'loading' || state.id !== id || state.page !== page
  } },
)

const instructorProfileSlice = createSlice({
  name: 'instructorProfile',
  initialState: { id: null, page: null, requestId: null, data: null, status: 'idle', error: null },
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchInstructorProfile.pending, (state, action) => {
        state.id = action.meta.arg.id
        state.page = action.meta.arg.page
        state.requestId = action.meta.requestId
        state.status = 'loading'
        state.data = null
        state.error = null
      })
      .addCase(fetchInstructorProfile.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'success'
        state.data = action.payload
      })
      .addCase(fetchInstructorProfile.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'error'
        state.error = action.payload || 'Unable to load instructor profile.'
      })
  },
})

export default instructorProfileSlice.reducer
