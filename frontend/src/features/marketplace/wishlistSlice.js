import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

const messageFor = error => {
  if (error.status === 401) return { status: 401, message: 'Sign in to manage your wishlist.' }
  if (error.status === 403) return { status: 403, message: 'Wishlist is available to active, verified students only.' }
  if (error.status === 404) return { status: 404, message: 'This course is no longer available.' }
  if (error.status === 419) return { status: 419, message: 'Session expired. Reload the page and try again.' }
  return { status: error.status, message: 'Unable to complete the wishlist request. Please try again.' }
}

async function readWishlist(signal) {
  const { data } = await api.get('/marketplace/wishlist', { signal, timeout: 10000 })
  if (!Array.isArray(data?.data)) throw new Error('Invalid wishlist response')
  return data.data
}

export const fetchWishlist = createAsyncThunk('wishlist/fetch', async (_, { signal, rejectWithValue }) => {
  try {
    return await readWishlist(signal)
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
}, { condition: (_, { getState }) => {
  const state = getState().wishlist
  return state.status !== 'loading' && state.changingId === null
} })

export const changeWishlist = createAsyncThunk('wishlist/change', async ({ courseId, remove }, { signal, rejectWithValue }) => {
  try {
    if (remove) {
      await api.delete('/marketplace/wishlist/' + encodeURIComponent(courseId), { signal, timeout: 10000 })
    } else {
      await api.post('/marketplace/wishlist', { course_id: courseId }, { signal, timeout: 10000 })
    }
    return await readWishlist(signal)
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
}, { condition: (_, { getState }) => {
  const state = getState().wishlist
  return state.status === 'success' && state.changingId === null
} })

const wishlistSlice = createSlice({
  name: 'wishlist',
  initialState: { items: [], status: 'idle', changingId: null, error: null },
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchWishlist.pending, state => {
        state.status = 'loading'
        state.items = []
        state.error = null
      })
      .addCase(fetchWishlist.fulfilled, (state, action) => {
        state.status = 'success'
        state.items = action.payload
      })
      .addCase(fetchWishlist.rejected, (state, action) => {
        state.items = []
        state.status = action.payload?.status === 401 ? 'guest' : 'error'
        state.error = action.payload || { message: 'Unable to load wishlist.' }
      })
      .addCase(changeWishlist.pending, (state, action) => {
        state.changingId = action.meta.arg.courseId
        state.error = null
      })
      .addCase(changeWishlist.fulfilled, (state, action) => {
        state.items = action.payload
        state.changingId = null
      })
      .addCase(changeWishlist.rejected, (state, action) => {
        state.changingId = null
        state.items = []
        state.error = action.payload || { message: 'Unable to update wishlist.' }
        state.status = action.payload?.status === 401 ? 'guest' : 'error'
      })
  },
})

export default wishlistSlice.reducer
