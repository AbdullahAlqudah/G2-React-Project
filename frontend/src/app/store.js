
import {
  configureStore,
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

// Clear API cache when the authenticated identity changes
const sessionListener = createListenerMiddleware()

sessionListener.startListening({
  matcher: isAnyOf(
    clearSession,
    login.fulfilled,
    logout.fulfilled
  ),

  effect: (_, listener) => {
    listener.dispatch(dev1Api.util.resetApiState())
    listener.dispatch(instructorApi.util.resetApiState())
    listener.dispatch(studentApi.util.resetApiState())
  },
})

export const store = configureStore({
  reducer: {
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
  },

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware()
      .prepend(sessionListener.middleware)
      .concat(
        dev1Api.middleware,
        instructorApi.middleware,
        studentApi.middleware
      ),
})
