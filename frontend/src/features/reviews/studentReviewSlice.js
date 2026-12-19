import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

const endpoint = ({ type, id }) => '/marketplace/reviews/' + type + '/' + encodeURIComponent(id)
const messageFor = error => ({
  status: error.status,
  message: ({
    401: 'Sign in as a student to review.',
    403: 'An eligible Enrollment is required to review.',
    404: 'The review or course is no longer available.',
    409: 'A review already exists or is under moderation. Refresh your review.',
    422: 'Rating must be 1–5 and comments at most 2000 characters.',
  })[error.status] || 'Unable to complete review request. Try again.',
})

export const fetchStudentReview = createAsyncThunk('studentReview/fetch', async (target, { signal, rejectWithValue }) => {
  try {
    const { data } = (await api.get(endpoint(target), { signal, timeout: 10000 })).data
    if (typeof data?.eligible !== 'boolean') throw new Error('Invalid review response')
    return data
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
})

export const mutateStudentReview = createAsyncThunk('studentReview/mutate', async ({ target, action, rating, comment }, { signal, rejectWithValue }) => {
  try {
    const url = endpoint(target)
    if (action === 'delete') {
      await api.delete(url, { signal, timeout: 10000 })
    } else if (action === 'update') {
      await api.put(url, { rating, comment }, { signal, timeout: 10000 })
    } else {
      await api.post(url, { rating, comment }, { signal, timeout: 10000 })
    }
    return action
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
}, { condition: (_, { getState }) => getState().studentReview.status !== 'saving' })

const keyFor = ({ type, id }) => type + ':' + id
const slice = createSlice({
  name: 'studentReview',
  initialState: { key: null, data: null, status: 'idle', error: null, requestId: null },
  reducers: {},
  extraReducers: builder => builder
    .addCase(fetchStudentReview.pending, (state, action) => {
      state.key = keyFor(action.meta.arg); state.requestId = action.meta.requestId; state.status = 'loading'; state.data = null; state.error = null
    })
    .addCase(fetchStudentReview.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = 'success'; state.data = action.payload
    })
    .addCase(fetchStudentReview.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = action.payload?.status === 401 ? 'guest' : 'error'; state.error = action.payload?.message || 'Unable to load review.'
    })
    .addCase(mutateStudentReview.pending, (state, action) => {
      state.requestId = action.meta.requestId; state.status = 'saving'; state.error = null
    })
    .addCase(mutateStudentReview.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = 'loading'; state.data = null
    })
    .addCase(mutateStudentReview.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = action.payload?.status === 401 ? 'guest' : 'success'; state.error = action.payload?.message || 'Unable to save review.'
    }),
})
export default slice.reducer
