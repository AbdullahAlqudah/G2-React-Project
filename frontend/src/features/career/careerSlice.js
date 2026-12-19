import { createSlice, createAsyncThunk } from '@reduxjs/toolkit'

import {
  getCareerPaths,
  getCareerPath,
  getCareerGoal,
  updateCareerGoal,
} from './careerApi'

// Async Actions

export const fetchCareerPaths = createAsyncThunk(
  'career/fetchCareerPaths',
  async () => {
    return await getCareerPaths()
  }
)

export const fetchCareerPath = createAsyncThunk(
  'career/fetchCareerPath',
  async (id) => {
    return await getCareerPath(id)
  }
)

export const fetchCareerGoal = createAsyncThunk(
  'career/fetchCareerGoal',
  async () => {
    return await getCareerGoal()
  }
)

export const saveCareerGoal = createAsyncThunk(
  'career/saveCareerGoal',
  async (careerPathId) => {
    return await updateCareerGoal(careerPathId)
  }
)

// Initial State

const initialState = {
  paths: [],
  selectedPath: null,
  pathRequestId: null,
  currentGoal: null,
  loading: false,
  saving: false,
  error: null,
}

// Career Slice

const careerSlice = createSlice({
  name: 'career',

  initialState,

  reducers: {
    clearCareerError(state) {
      state.error = null
    },

    clearCareerState() {
      return initialState
    },
  },

  extraReducers: (builder) => {
    builder

      // Get all career paths
      .addCase(fetchCareerPaths.pending, (state) => {
        state.loading = true
        state.error = null
      })

      .addCase(fetchCareerPaths.fulfilled, (state, action) => {
        state.loading = false
        state.paths = action.payload
      })

      .addCase(fetchCareerPaths.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message
      })

      // Get career path details
      .addCase(fetchCareerPath.pending, (state, action) => {
        state.pathRequestId = action.meta.requestId
        state.loading = true
        state.error = null
        state.selectedPath = null
      })

      .addCase(fetchCareerPath.fulfilled, (state, action) => {
        if (state.pathRequestId !== action.meta.requestId) return
        state.pathRequestId = null
        state.loading = false
        state.selectedPath = action.payload
      })

      .addCase(fetchCareerPath.rejected, (state, action) => {
        if (state.pathRequestId !== action.meta.requestId) return
        state.pathRequestId = null
        state.loading = false
        state.error = action.meta.aborted ? null : action.error.message
      })

      // Get current career goal
      .addCase(fetchCareerGoal.pending, (state) => {
        state.loading = true
        state.error = null
      })

      .addCase(fetchCareerGoal.fulfilled, (state, action) => {
        state.loading = false
        state.currentGoal = action.payload
      })

      .addCase(fetchCareerGoal.rejected, (state, action) => {
        state.loading = false
        state.error = action.error.message
      })

      // Save career goal
      .addCase(saveCareerGoal.pending, (state) => {
        state.saving = true
        state.error = null
      })

      .addCase(saveCareerGoal.fulfilled, (state, action) => {
        state.saving = false
        state.currentGoal = action.payload
      })

      .addCase(saveCareerGoal.rejected, (state, action) => {
        state.saving = false
        state.error = action.error.message
      })
  },
})

export const { clearCareerError, clearCareerState } =
  careerSlice.actions

export default careerSlice.reducer