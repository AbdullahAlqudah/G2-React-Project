import {
  configureStore,
  combineReducers,
  createListenerMiddleware,
  isAnyOf,
} from '@reduxjs/toolkit'

// DEV1 - Authentication & Admin
import authReducer, {
  clearSession,
  initializeAuth,
  updateAuthUser,
  login,
  logout,
} from '../features/auth/authSlice'

import { dev1Api } from '../features/dev1/dataApi'

// DEV3 - Instructor
import { instructorApi } from '../features/instructor/instructorApi'

// DEV5 - Student
import { studentApi } from '../features/student/studentApi'

// DEV4 - Career
import careerReducer, { saveCareerGoal as savePathGoal } from '../features/career/careerSlice'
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
import recommendations, { saveCareerGoal as saveRecommendationGoal } from '../features/recommendations/recommendationsSlice'
import roadmap from '../features/roadmap/roadmapSlice'
import { createToastMiddleware } from '../components/notifications/toastPolicy'
import { configureSessionTracking, sessionEpoch } from '../services/api'

// Authentication events
const sessionChanged = isAnyOf(
  clearSession,
  initializeAuth.fulfilled,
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

// Reducers stay pure. Track outstanding thunk IDs in store-local middleware.
function rootReducer(state, action) {
  if (state && sessionChanged(action)) {
    state = { auth: state.auth }
  }
  return appReducer(state, action)
}

function createSessionGuard() {
  const activeRequests = new Set()
  return () => next => action => {
    if (typeof action?.type !== 'string') return next(action)
    if (sessionChanged(action)) activeRequests.clear()

    const { requestId, requestStatus } = action.meta ?? {}
    const isAuthAction = action.type.startsWith('auth/')
    const isApiAction = [dev1Api, instructorApi, studentApi]
      .some(api => action.type.startsWith(api.reducerPath + '/'))

    if (requestId && !isAuthAction && !isApiAction) {
      if (requestStatus === 'pending') activeRequests.add(requestId)
      if (requestStatus === 'fulfilled' || requestStatus === 'rejected') {
        if (!activeRequests.delete(requestId)) return action
      }
    }

    return next(action)
  }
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

// Both career-goal entry points update the single account state.
sessionListener.startListening({
  matcher: isAnyOf(savePathGoal.fulfilled, saveRecommendationGoal.fulfilled),
  effect: (action, listener) => {
    const user = listener.getState().auth.user
    const path = savePathGoal.fulfilled.match(action)
      ? action.payload
      : action.payload.career_path
    if (user?.role === 'student' && path?.id) {
      listener.dispatch(updateAuthUser({ id: user.id, career_path_id: path.id }))
      listener.dispatch(studentApi.util.invalidateTags(['StudentDashboard', 'CareerProgress', 'Roadmaps']))
      listener.dispatch(dev1Api.util.invalidateTags(['Profile']))
    }
  },
})

export const store = configureStore({
  reducer: rootReducer,

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .prepend(createSessionGuard(), sessionListener.middleware, createToastMiddleware())
      .concat(
        dev1Api.middleware,
        instructorApi.middleware,
        studentApi.middleware
      ),
})

// Requests initiated for a previous account must not update a new session.
configureSessionTracking(
  () => store.getState().auth,
  () => store.dispatch(clearSession())
)

store.subscribe(sessionEpoch)
