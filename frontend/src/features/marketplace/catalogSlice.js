import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

export const fetchCourses = createAsyncThunk(
  'catalog/fetch',
  async (query, { rejectWithValue, signal }) => {
    try {
      const { data } = await api.get('/marketplace/courses', {
        params: Object.fromEntries(Object.entries(query).filter(([, value]) => value !== '')),
        timeout: 10000,
        signal,
      })
      if (!Array.isArray(data?.data) || !data?.meta || !Array.isArray(data?.filters?.categories) ||
          !Array.isArray(data?.filters?.instructors)) {
        return rejectWithValue({ message: 'Unexpected catalog response.', errors: {} })
      }
      return data
    } catch (error) {
      return rejectWithValue({
        message: error.status === 422 ? 'Check the filters and try again.' : 'Unable to load courses. Please try again.',
        errors: error.status === 422 ? error.errors : {},
      })
    }
  },
  {
    condition: (_, { getState }) => getState().catalog.status !== 'loading',
  },
)

const catalogSlice = createSlice({
  name: 'catalog',
  initialState: { status: 'idle', data: null, query: {}, error: null },
  reducers: { invalidateCatalog: state => { state.status = 'idle'; state.data = null } },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCourses.pending, (state, action) => {
        state.status = 'loading'
        state.query = action.meta.arg
        state.error = null
      })
      .addCase(fetchCourses.fulfilled, (state, action) => {
        state.status = 'success'
        state.data = action.payload
      })
      .addCase(fetchCourses.rejected, (state, action) => {
        state.status = 'error'
        state.error = action.payload || { message: 'Unable to load courses.', errors: {} }
      })
  },
})

export const { invalidateCatalog } = catalogSlice.actions
export default catalogSlice.reducer
