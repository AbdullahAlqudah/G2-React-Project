import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

const messageFor = error => {
  if (error.status === 401) return { status: 401, message: 'Sign in to manage your cart.' }
  if (error.status === 403) return { status: 403, message: 'Cart is available to active, verified students only.' }
  if (error.status === 404) return { status: 404, message: 'This course or saved item is no longer available.' }
  if (error.status === 409) return { status: 409, message: 'This course is free or you already have an Enrollment.' }
  if (error.status === 419) return { status: 419, message: 'Session expired. Reload the page and try again.' }
  return { status: error.status, message: 'Unable to complete the cart request. Please try again.' }
}

function readData(response) {
  const cart = response?.data?.data
  if (!Array.isArray(cart?.items) || typeof cart.total !== 'string' || cart.currency !== 'USD' ||
    typeof cart.ready_for_checkout !== 'boolean') throw new Error('Invalid cart response')
  return cart
}

async function readCart(signal) {
  return readData(await api.get('/marketplace/cart', { signal, timeout: 10000 }))
}

export const fetchCart = createAsyncThunk('cart/fetch', async (_, { signal, rejectWithValue }) => {
  try {
    return await readCart(signal)
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
}, { condition: (_, { getState }) => {
  const state = getState().cart
  return state.status !== 'loading' && state.changingId === null
} })

export const changeCart = createAsyncThunk('cart/change', async ({ courseId, action }, { signal, rejectWithValue }) => {
  try {
    if (action === 'clear') {
      await api.delete('/marketplace/cart', { signal, timeout: 10000 })
      return await readCart(signal)
    }
    if (action === 'remove') {
      await api.delete('/marketplace/cart/' + encodeURIComponent(courseId), { signal, timeout: 10000 })
      return await readCart(signal)
    }
    const endpoint = action === 'move' ? '/marketplace/cart/move-from-wishlist' : '/marketplace/cart'
    return readData(await api.post(endpoint, { course_id: courseId }, { signal, timeout: 10000 }))
  } catch (error) {
    return rejectWithValue(messageFor(error))
  }
}, { condition: (_, { getState }) => getState().cart.changingId === null && getState().cart.status !== 'loading' })

const cartSlice = createSlice({
  name: 'cart',
  initialState: { data: null, status: 'idle', changingId: null, error: null },
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(fetchCart.pending, state => {
        state.status = 'loading'
        state.data = null
        state.error = null
      })
      .addCase(fetchCart.fulfilled, (state, action) => {
        state.status = 'success'
        state.data = action.payload
      })
      .addCase(fetchCart.rejected, (state, action) => {
        state.status = action.payload?.status === 401 ? 'guest' : 'error'
        state.error = action.payload || { message: 'Unable to load cart.' }
        state.data = null
      })
      .addCase(changeCart.pending, (state, action) => {
        state.changingId = action.meta.arg.action === 'clear' ? 'clear' : action.meta.arg.courseId
        state.error = null
      })
      .addCase(changeCart.fulfilled, (state, action) => {
        state.status = 'success'
        state.data = action.payload
        state.changingId = null
      })
      .addCase(changeCart.rejected, (state, action) => {
        state.changingId = null
        state.error = action.payload || { message: 'Unable to update cart.' }
        if ([401, 403].includes(action.payload?.status) || !state.data) {
          state.data = null
          state.status = action.payload?.status === 401 ? 'guest' : 'error'
        }
      })
  },
})

export default cartSlice.reducer
