import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import { authService } from './authService'

const initialState = {
  user: null,
  isAuthenticated: false,
  initialized: false,
  discoveryFailed: false,
  loading: false,
  error: null,
}

export const initializeAuth = createAsyncThunk(
  'auth/initialize',
  async (_, { rejectWithValue }) => {
    try {
      return await authService.getCurrentUser()
    } catch (error) {
      return rejectWithValue(error)
    }
  },
  {
    condition: (_, { getState }) => {
      const { auth } = getState()
      return (!auth.initialized || auth.discoveryFailed) && !auth.loading
    },
  }
)

export const login = createAsyncThunk(
  'auth/login',
  async (credentials, { rejectWithValue }) => {
    try {
      const response = await authService.login(credentials)
      return response.data
    } catch (error) {
      return rejectWithValue(error)
    }
  }
)

export const logout = createAsyncThunk(
  'auth/logout',
  async (_, { rejectWithValue }) => {
    try {
      await authService.logout()
    } catch (error) {
      if (error.status !== 401) {
        return rejectWithValue(error)
      }
    }
  }
)

const authSlice = createSlice({
  name: 'auth',

  initialState,

  reducers: {
    clearAuthError(state) {
      state.error = null
    },

    updateAuthUser(state, action) {
      if (state.user && action.payload?.id === state.user.id) {
        state.user = { ...state.user, ...action.payload }
      }
    },

    clearSession(state) {
      state.user = null
      state.isAuthenticated = false
      state.discoveryFailed = false
      state.initialized = true
      state.loading = false
      state.error = null
    },
  },

  extraReducers: (builder) => {
    builder

      // Initialize session
      .addCase(initializeAuth.pending, (state) => {
        state.loading = true
        state.error = null
      })

      .addCase(initializeAuth.fulfilled, (state, action) => {
        state.user = action.payload
        state.isAuthenticated = true
        state.discoveryFailed = false
        state.initialized = true
        state.loading = false
      })

      .addCase(initializeAuth.rejected, (state, action) => {
        state.user = null
        state.isAuthenticated = false
        state.initialized = true
        state.loading = false
        const denied = action.payload?.status === 401 ||
          (action.payload?.status === 403 && action.payload.message === 'Your account is blocked.')
        state.discoveryFailed = !denied
        state.error = null
      })

      // Login
      .addCase(login.pending, (state) => {
        state.loading = true
        state.error = null
      })

      .addCase(login.fulfilled, (state, action) => {
        state.user = action.payload
        state.isAuthenticated = true
        state.discoveryFailed = false
        state.initialized = true
        state.loading = false
      })

      .addCase(login.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })

      // Logout
      .addCase(logout.pending, (state) => {
        state.loading = true
        state.error = null
      })

      .addCase(logout.fulfilled, (state) => {
        state.user = null
        state.isAuthenticated = false
        state.discoveryFailed = false
        state.initialized = true
        state.loading = false
        state.error = null
      })

      .addCase(logout.rejected, (state, action) => {
        state.loading = false
        state.error = action.payload
      })
  },
})

export const {
  clearAuthError,
  updateAuthUser,
  clearSession,
} = authSlice.actions

export const selectCurrentUser = (state) => state.auth.user

export const selectIsAuthenticated = (state) =>
  state.auth.isAuthenticated

export const selectAuthLoading = (state) => state.auth.loading

export const selectAuthInitialized = (state) =>
  state.auth.initialized

export const selectAuthError = (state) => state.auth.error

export default authSlice.reducer