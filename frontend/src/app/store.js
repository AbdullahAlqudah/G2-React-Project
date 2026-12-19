import {
  configureStore,
  combineReducers,
  createListenerMiddleware,
  isAnyOf,
} from '@reduxjs/toolkit'

// DEV1 - Authentication & Admin
import authReducer, {
  clearSession,
  login,
  logout,
} from '../features/auth/authSlice'

import { dev1Api } from '../features/dev1/dataApi'

// DEV3 - Instructor
import { instructorApi } from '../features/instructor/instructorApi'

// DEV5 - Student
import { studentApi } from '../features/student/studentApi'

// DEV4 - Career
import careerReducer from '../features/career/careerSlice'
import analysisReducer from '../features/career/analysisSlice'

// DEV2 - Marketplace
import landing from '../features/marketplace/landingSlice'
import catalog from '../features/marketplace/catalogSlice'
import courseDetails from '../features/marketplace/courseDetailsSlice'
import instructorProfile from '../features/marketplace/instructorProfileSlice'
import wishlist from '../features/marketplace/wishlistSlice'
import cart from '../features/cart/cartSlice'
import checkout from '../features/payment/checkoutSlice'
import enrollment from '../features/enrollment/enrollmentSlice'
import purchaseHistory from '../features/payment/purchaseHistorySlice'
import studentReview from '../features/reviews/studentReviewSlice'
import recommendations from '../features/recommendations/recommendationsSlice'
import roadmap from '../features/roadmap/roadmapSlice'

// Authentication events
const sessionChanged = isAnyOf(
  clearSession,
  login.fulfilled,
  logout.fulfilled
)

// Combine all reducers
const appReducer = combineReducers({
  auth: authReducer,

  career: careerReducer,
  analysis: analysisReducer,

  landing,
  catalog,
  courseDetails,
  instructorProfile,
  wishlist,
  cart,
  checkout,
  enrollment,
  purchaseHistory,
  studentReview,
  recommendations,
  roadmap,

  [dev1Api.reducerPath]: dev1Api.reducer,
  [instructorApi.reducerPath]: instructorApi.reducer,
  [studentApi.reducerPath]: studentApi.reducer,
})

// Reset Redux data when the session changes
const activeRequests = new Set()

function rootReducer(state, action) {
  if (state && sessionChanged(action)) {
    activeRequests.clear()

    state = {
      auth: state.auth,
    }
  }

  const requestId = action.meta?.requestId
  const requestStatus = action.meta?.requestStatus

  const isAuthAction = action.type.startsWith('auth/')

  const isApiAction = [
    dev1Api.reducerPath,
    instructorApi.reducerPath,
    studentApi.reducerPath,
  ].some(path => action.type.startsWith(path + '/'))

  if (requestId && !isAuthAction && !isApiAction) {
    if (requestStatus === 'pending') {
      activeRequests.add(requestId)
    }

    if (
      requestStatus === 'fulfilled' ||
      requestStatus === 'rejected'
    ) {
      if (!activeRequests.has(requestId)) {
        return state
      }

      activeRequests.delete(requestId)
    }
  }

  return appReducer(state, action)
}

// Clear RTK Query cache
const sessionListener = createListenerMiddleware()

sessionListener.startListening({
  matcher: sessionChanged,

  effect: (_, listener) => {
    listener.dispatch(dev1Api.util.resetApiState())
    listener.dispatch(instructorApi.util.resetApiState())
    listener.dispatch(studentApi.util.resetApiState())
  },
})

export const store = configureStore({
  reducer: rootReducer,

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .prepend(sessionListener.middleware)
      .concat(
        dev1Api.middleware,
        instructorApi.middleware,
        studentApi.middleware
      ),
})