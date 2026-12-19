import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

export const fetchCourseDetails = createAsyncThunk(
  'courseDetails/fetch',
  async (id, { rejectWithValue, signal }) => {
    try {
      const { data } = await api.get('/marketplace/courses/' + encodeURIComponent(id), { timeout: 10000, signal })
      const course = data?.data
      if (String(course?.id) !== id || !course?.instructor || !course?.category ||
          !Array.isArray(course.sections) || !course.sections.every(s => Array.isArray(s.lessons)) ||
          !Array.isArray(course.skills) || !Array.isArray(course.related_courses) || !Array.isArray(course.reviews)) {
        return rejectWithValue('Unable to read course details.')
      }
      return course
    } catch (error) {
      return rejectWithValue(error.status === 404 ? 'Course not found or no longer available.' : 'Unable to load course details. Please try again.')
    }
  },
  { condition: (id, { getState }) => {
    const state = getState().courseDetails
    return state.status !== 'loading' || state.id !== id
  } },
)

const courseDetailsSlice = createSlice({
  name: 'courseDetails',
  initialState: { id: null, requestId: null, data: null, status: 'idle', error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchCourseDetails.pending, (state, action) => {
        state.id = action.meta.arg
        state.requestId = action.meta.requestId
        state.status = 'loading'
        state.data = null
        state.error = null
      })
      .addCase(fetchCourseDetails.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'success'
        state.data = action.payload
      })
      .addCase(fetchCourseDetails.rejected, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.status = 'error'
        state.error = action.payload || 'Unable to load course details.'
      })
  },
})

export default courseDetailsSlice.reducer
