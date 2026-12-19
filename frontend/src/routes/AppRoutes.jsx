import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router-dom'

import { MarketplaceLanguageProvider } from '../features/marketplace/theme/locale'
import '../features/marketplace/theme/theme.css'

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

const InstructorWorkspace = lazy(
  () => import('../features/instructor/InstructorWorkspace')
)

const StudentWorkspace = lazy(
  () => import('../features/student/StudentWorkspace')
)

export default function AppRoutes() {
  return (
    <Routes>
      <Route
        element={
          <MarketplaceLanguageProvider>
            <Outlet />
          </MarketplaceLanguageProvider>
        }
      >
        <Route index element={<LandingPage />} />
        <Route path="courses" element={<CourseListing />} />
        <Route path="courses/:courseId" element={<CourseDetails />} />
        <Route path="instructors/:instructorId" element={<InstructorProfile />} />
        <Route path="wishlist" element={<Wishlist />} />
        <Route path="cart" element={<Cart />} />
        <Route path="recommendations" element={<Recommendations />} />
        <Route path="roadmap" element={<Roadmap />} />
        <Route path="purchase-history" element={<PurchaseHistory />} />
        <Route path="checkout/success" element={<CheckoutResult />} />
        <Route path="checkout/failed" element={<CheckoutResult />} />
        <Route path="checkout/cancel" element={<CheckoutResult cancelled />} />
      </Route>

      <Route
        path="/student/*"
        element={
          <Suspense fallback={<p role="status" lang="ar" dir="rtl">جارٍ تحميل مساحة الطالب…</p>}>
            <StudentWorkspace />
          </Suspense>
        }
      />

      <Route
        path="/instructor/*"
        element={
          <Suspense fallback={<p role="status" lang="ar" dir="rtl">جارٍ تحميل مساحة المدرّب…</p>}>
            <InstructorWorkspace />
          </Suspense>
        }
      />
    </Routes>
  )
}