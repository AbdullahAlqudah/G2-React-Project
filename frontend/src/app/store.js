
import { configureStore } from '@reduxjs/toolkit'

import { instructorApi } from '../features/instructor/instructorApi'
import { studentApi } from '../features/student/studentApi'

import careerReducer from '../features/career/careerSlice'
import analysisReducer from '../features/career/analysisSlice'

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

export const store = configureStore({
  reducer: {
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

    [instructorApi.reducerPath]: instructorApi.reducer,
    [studentApi.reducerPath]: studentApi.reducer,
  },

  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(
      instructorApi.middleware,
      studentApi.middleware
    ),
})
