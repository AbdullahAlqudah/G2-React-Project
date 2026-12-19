import { createSlice, createAsyncThunk, isAnyOf } from '@reduxjs/toolkit'
import { analyzeCareerPath, analyzeJobDescription, getAnalysisHistory, getAnalysisDetails } from './careerApi'
import { errorMessage } from './aiHelpers'

export const runCareerAnalysis = createAsyncThunk(
  'analysis/runCareerAnalysis',
  async ({ careerPathId, consent }, { rejectWithValue }) => {
    try {
      return await analyzeCareerPath(careerPathId, consent)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  }
)

export const runJobAnalysis = createAsyncThunk(
  'analysis/runJobAnalysis',
  async ({ jobDescription, consent }, { rejectWithValue }) => {
    try {
      return await analyzeJobDescription(jobDescription, consent)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  }
)

export const fetchAnalysisHistory = createAsyncThunk(
  'analysis/fetchHistory',
  async (page = 1, { rejectWithValue }) => {
    try {
      return await getAnalysisHistory(page)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  }
)

export const fetchAnalysisDetails = createAsyncThunk(
  'analysis/fetchDetails',
  async (id, { rejectWithValue }) => {
    try {
      return await getAnalysisDetails(id)
    } catch (error) {
      return rejectWithValue(errorMessage(error))
    }
  }
)

const initialState = {
  result: null,
  history: [],
  pagination: { current_page: 1, last_page: 1 },
  loading: false,
  analyzing: false,
  error: null,
  requestId: null,
}

const analysisSlice = createSlice({
  name: 'analysis',
  initialState,
  reducers: {
    clearAnalysisResult(state) {
      state.result = null
      state.error = null
    },
    clearAnalysisError(state) {
      state.error = null
    },
    resetAnalysisState() {
      return initialState
    },
  },
  extraReducers: (builder) => {
    builder
      // History uses Laravel's paginator (data, current_page, last_page).
      .addCase(fetchAnalysisHistory.fulfilled, (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.history = action.payload.data
        state.pagination = {
          current_page: action.payload.current_page,
          last_page: action.payload.last_page,
        }
        state.loading = false
        state.requestId = null
      })
      // One pending request per analysis screen.
      .addMatcher(isAnyOf(runCareerAnalysis.pending, runJobAnalysis.pending), (state, action) => {
        state.analyzing = true
        state.loading = false
        state.error = null
        state.result = null
        state.requestId = action.meta.requestId
      })
      .addMatcher(isAnyOf(fetchAnalysisHistory.pending, fetchAnalysisDetails.pending), (state, action) => {
        state.loading = true
        state.analyzing = false
        state.error = null
        state.history = []
        state.result = null
        state.requestId = action.meta.requestId
      })
      .addMatcher(isAnyOf(runCareerAnalysis.fulfilled, runJobAnalysis.fulfilled, fetchAnalysisDetails.fulfilled), (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.analyzing = false
        state.loading = false
        state.result = action.payload
        state.requestId = null
      })
      .addMatcher(isAnyOf(runCareerAnalysis.rejected, runJobAnalysis.rejected, fetchAnalysisDetails.rejected, fetchAnalysisHistory.rejected), (state, action) => {
        if (state.requestId !== action.meta.requestId) return
        state.analyzing = false
        state.loading = false
        state.error = action.meta.aborted ? null : action.payload || 'تعذر إكمال الطلب.'
        state.requestId = null
      })
  },
})

export const { clearAnalysisResult, clearAnalysisError, resetAnalysisState } = analysisSlice.actions
export default analysisSlice.reducer