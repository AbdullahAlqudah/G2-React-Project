import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

function errorMessage(error) {
  return {
    401: 'Sign in to view your payment.',
    403: 'Only active, verified students can check out.',
    404: 'Order not found.',
    409: 'Review your cart or wait for the previous payment to be confirmed.',
    422: 'Your cart is outside the supported payment limits.',
    503: 'Stripe Test Mode is not configured or temporarily unavailable.',
  }[error.status] || 'Unable to complete the payment request. Please try again.'
}

export const startCheckout = createAsyncThunk('checkout/start', async (_, { rejectWithValue, signal }) => {
  try {
    const { data } = (await api.post('/marketplace/checkout', {}, { signal, timeout: 35000 })).data
    const url = new URL(data.checkout_url)
    if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com' || url.username || url.password || url.port) throw new Error('Invalid checkout URL')
    return data
  } catch (error) {
    return rejectWithValue(errorMessage(error))
  }
}, { condition: (_, { getState }) => getState().checkout.startStatus !== 'loading' })

export const fetchOrder = createAsyncThunk('checkout/order', async (id, { rejectWithValue, signal }) => {
  try {
    const { data } = (await api.get('/marketplace/checkout/orders/' + encodeURIComponent(id), { signal, timeout: 10000 })).data
    if (String(data.id) !== id || !['pending', 'paid', 'failed', 'cancelled', 'canceled', 'refunded'].includes(data.status)) throw new Error('Invalid order')
    return data
  } catch (error) {
    return rejectWithValue(errorMessage(error))
  }
})

const slice = createSlice({
  name: 'checkout',
  initialState: { startStatus: 'idle', startError: null, order: null, orderStatus: 'idle', orderError: null, requestId: null },
  reducers: {},
  extraReducers: builder => builder
    .addCase(startCheckout.pending, state => { state.startStatus = 'loading'; state.startError = null })
    .addCase(startCheckout.fulfilled, state => { state.startStatus = 'success' })
    .addCase(startCheckout.rejected, (state, action) => { state.startStatus = 'error'; state.startError = action.payload || 'Unable to open checkout.' })
    .addCase(fetchOrder.pending, (state, action) => {
      state.requestId = action.meta.requestId; state.orderStatus = 'loading'; state.order = null; state.orderError = null
    })
    .addCase(fetchOrder.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.orderStatus = 'success'; state.order = action.payload
    })
    .addCase(fetchOrder.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.orderStatus = 'error'; state.orderError = action.payload || 'Unable to load order.'
    }),
})

export default slice.reducer
