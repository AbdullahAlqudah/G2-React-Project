import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { api } from '../../services/api'

export const fetchPurchaseHistory = createAsyncThunk('purchaseHistory/fetch', async ({ status, page }, { signal, rejectWithValue }) => {
  try {
    const { data } = await api.get('/marketplace/orders', { params: { page, ...(status ? { status } : {}) }, signal, timeout: 10000 })
    if (!Array.isArray(data?.data) || !data.meta || !data.data.every(order => Array.isArray(order.items))) throw new Error('Invalid history response')
    return data
  } catch (error) {
    return rejectWithValue({
      status: error.status,
      message: ({
        401: 'Sign in to see your purchase history.',
        403: 'Purchase history is available to active, verified students only.',
        422: 'Invalid purchase history filter.',
      })[error.status] || 'Unable to load purchase history. Please try again.',
    })
  }
})

const slice = createSlice({
  name: 'purchaseHistory',
  initialState: { data: null, status: 'idle', error: null, requestId: null },
  reducers: {},
  extraReducers: builder => builder
    .addCase(fetchPurchaseHistory.pending, (state, action) => {
      state.requestId = action.meta.requestId; state.status = 'loading'; state.data = null; state.error = null
    })
    .addCase(fetchPurchaseHistory.fulfilled, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = 'success'; state.data = action.payload
    })
    .addCase(fetchPurchaseHistory.rejected, (state, action) => {
      if (state.requestId !== action.meta.requestId) return
      state.status = action.payload?.status === 401 ? 'guest' : 'error'
      state.error = action.payload?.message || 'Unable to load purchase history.'
      state.data = null
    }),
})

export default slice.reducer
