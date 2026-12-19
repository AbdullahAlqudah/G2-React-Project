
import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'

import AppShell from '../layouts/AppShell'

// DEV2 - Marketplace
import LandingPage from '../features/marketplace/LandingPage'
import CourseListing from '../features/marketplace/CourseListing'
import CourseDetails from '../features/marketplace/CourseDetails'
import InstructorProfile from '../features/marketplace/InstructorProfile'
import Wishlist from '../features/marketplace/Wishlist'
import Cart from '../features/cart/Cart'
import CheckoutResult from '../features/payment/CheckoutResult'
import PurchaseHistory from '../features/payment/PurchaseHistory'
import Recommendations from '../features/recommendations/Recommendations'
import Roadmap from '../features/roadmap/Roadmap'

// DEV4 - Career & Interview
import CareerPathsPage from '../features/career/pages/CareerPathsPage'
import CareerPathDetailsPage from '../features/career/pages/CareerPathDetailsPage'
import CareerAnalysisPage from '../features/career/pages/CareerAnalysisPage'
import AnalysisHistoryPage from '../features/career/pages/AnalysisHistoryPage'
import AnalysisDetailsPage from '../features/career/pages/AnalysisDetailsPage'
import MockInterviewPage from '../features/interview/pages/MockInterviewPage'
import InterviewSessionPage from '../features/interview/pages/InterviewSessionPage'
import InterviewHistoryPage from '../features/interview/pages/InterviewHistoryPage'

// DEV3 - Instructor
const InstructorWorkspace = lazy(() =>
  import('../features/instructor/InstructorWorkspace')
)

// DEV5 - Student
const StudentWorkspace = lazy(() =>
  import('../features/student/StudentWorkspace')
)

export default function AppRoutes() {
  return (
    <Routes>

      {/* DEV2 - Marketplace */}

      <Route index element={<LandingPage />} />

      <Route path="courses" element={<CourseListing />} />

      <Route
        path="courses/:courseId"
        element={<CourseDetails />}
      />

      <Route
        path="instructors/:instructorId"
        element={<InstructorProfile />}
      />

      <Route path="wishlist" element={<Wishlist />} />

      <Route path="cart" element={<Cart />} />

      <Route
        path="recommendations"
        element={<Recommendations />}
      />

      <Route
        path="roadmap"
        element={<Roadmap />}
      />

      <Route
        path="purchase-history"
        element={<PurchaseHistory />}
      />

      <Route
        path="checkout/success"
        element={<CheckoutResult />}
      />

      <Route
        path="checkout/failed"
        element={<CheckoutResult />}
      />

      <Route
        path="checkout/cancel"
        element={<CheckoutResult cancelled />}
      />

      {/* DEV4 - Career & Interview */}

      <Route element={<AppShell />}>

        <Route
          path="career-paths"
          element={<CareerPathsPage />}
        />

        <Route
          path="career-paths/:id"
          element={<CareerPathDetailsPage />}
        />

        <Route
          path="career-analysis"
          element={<CareerAnalysisPage />}
        />

        <Route
          path="career-analysis/history"
          element={<AnalysisHistoryPage />}
        />

        <Route
          path="career-analysis/:id"
          element={<AnalysisDetailsPage />}
        />

        <Route
          path="mock-interviews"
          element={<MockInterviewPage />}
        />

        <Route
          path="mock-interviews/history"
          element={<InterviewHistoryPage />}
        />

        <Route
          path="mock-interviews/:id"
          element={<InterviewSessionPage />}
        />

      </Route>

      {/* DEV3 - Instructor */}

      <Route
        path="/instructor/*"
        element={
          <Suspense
            fallback={
              <p role="status" lang="ar" dir="rtl">
                جاري تحميل لوحة المدرّب...
              </p>
            }
          >
            <InstructorWorkspace />
          </Suspense>
        }
      />

      {/* DEV5 - Student */}

      <Route
        path="/student/*"
        element={
          <Suspense
            fallback={
              <p role="status" lang="ar" dir="rtl">
                جاري تحميل لوحة الطالب...
              </p>
            }
          >
            <StudentWorkspace />
          </Suspense>
        }
      />

    </Routes>
  )
}
