import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

const messageFor = error => ({
  status: error.status,
  message: ({
    401: 'Sign in with your student account.',
    403: 'Only active, verified students can enroll.',
    404: 'This course is no longer available.',
    409: 'Enrollment is unavailable. The course price, access status, or previous checkout may have changed.',
    422: 'Invalid Enrollment request.',
  })[error.status] || 'Unable to check Enrollment. Please try again.',
})

const endpoint = id => '/marketplace/courses/' + encodeURIComponent(id) + '/enrollment'

function dataFor(response, courseId, allowEmpty) {
  const data = response?.data?.data
  if (allowEmpty && data === null) return null
  if (String(data?.course_id) !== String(courseId) || !['active', 'completed', 'revoked'].includes(data.status)) throw new Error('Invalid Enrollment response')
  return data
}

export const fetchEnrollment = createAsyncThunk('enrollment/fetch', async (courseId, { signal, rejectWithValue }) => {
  try {
    return dataFor(await api.get(endpoint(courseId), { signal, timeout: 10000 }), courseId, true)
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
})

export const enrollFree = createAsyncThunk('enrollment/create', async (courseId, { signal, rejectWithValue }) => {
  try {
    return dataFor(await api.post(endpoint(courseId), {}, { signal, timeout: 10000 }), courseId, false)
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
}, { condition: (_, { getState }) => getState().enrollment.status !== 'enrolling' })

const enrollmentSlice = createSlice({
  name: 'enrollment',
  initialState: { courseId: null, data: null, status: 'idle', error: null, requestId: null },
  reducers: {},
  extraReducers: builder => {
    const pending = (state, action, status) => {
      state.courseId = action.meta.arg
      state.requestId = action.meta.requestId
      state.status = status
      state.error = null
      state.data = null
    }
    const success = (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = 'success'
      state.data = action.payload
    }
    const failure = (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = action.payload?.status === 401 ? 'guest' : 'error'
      state.error = action.payload?.message || 'Unable to check Enrollment.'
      state.data = null
    }
    builder
      .addCase(fetchEnrollment.pending, (state, action) => pending(state, action, 'loading'))
      .addCase(fetchEnrollment.fulfilled, success)
      .addCase(fetchEnrollment.rejected, failure)
      .addCase(enrollFree.pending, (state, action) => pending(state, action, 'enrolling'))
      .addCase(enrollFree.fulfilled, success)
      .addCase(enrollFree.rejected, failure)
  },
})

export default enrollmentSlice.reducer
