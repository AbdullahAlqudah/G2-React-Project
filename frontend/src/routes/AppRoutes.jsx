
import { lazy, Suspense } from 'react'
import { Outlet, Route, Routes } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { selectAuthInitialized, selectCurrentUser } from '../features/auth/authSlice'

import AppShell from '../layouts/AppShell'
import ProtectedRoute from './ProtectedRoute'

// DEV1 - Authentication
import {
  PublicAccountLayout,
  LoginChoicePage,
  LoginPage,
  RegisterPage,
  ForgotPasswordPage,
  ResetPasswordPage,
  VerifyEmailPage,
  InstructorStatusPage,
  AccountUnavailablePage,
} from '../features/auth/pages/AuthPages'

import {
  ProfilePage,
  PasswordPage,
  CvPage,
  CvDeletedPage,
} from '../features/auth/pages/ProfilePages'

import AccountContinue from '../features/auth/pages/AccountContinue'

// DEV1 - Admin
import AdminLayout from '../features/admin/components/AdminLayout'

import {
  UsersPage,
  UserEditorPage,
} from '../features/admin/pages/UsersPages'

import {
  CatalogEditor,
  CatalogList,
} from '../features/admin/pages/CatalogPages'

import {
  InstructorsPage,
  InstructorDetail,
  CoursesPage,
  CourseDetail,
  TransactionsPage,
  TransactionDetail,
  ReviewsPage,
  ReviewDetail,
} from '../features/admin/pages/ModerationPages'

import { LinkButton, Loading } from '../features/dev1/ui'

// DEV2 - Marketplace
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

// DEV4 - Career & Interview
import CareerPathsPage from '../features/career/pages/CareerPathsPage'
import CareerPathDetailsPage from '../features/career/pages/CareerPathDetailsPage'
import CareerAnalysisPage from '../features/career/pages/CareerAnalysisPage'
import AnalysisHistoryPage from '../features/career/pages/AnalysisHistoryPage'
import AnalysisDetailsPage from '../features/career/pages/AnalysisDetailsPage'
import MockInterviewPage from '../features/interview/pages/MockInterviewPage'
import InterviewSessionPage from '../features/interview/pages/InterviewSessionPage'
import InterviewHistoryPage from '../features/interview/pages/InterviewHistoryPage'

// Lazy Loading
const DashboardPage = lazy(() =>
  import('../features/admin/pages/DashboardPage').then(m => ({
    default: m.DashboardPage,
  }))
)

const InsightsPage = lazy(() =>
  import('../features/admin/pages/InsightsPage').then(m => ({
    default: m.InsightsPage,
  }))
)

const InstructorWorkspace = lazy(() =>
  import('../features/instructor/InstructorWorkspace')
)

const StudentWorkspace = lazy(() =>
  import('../features/student/StudentWorkspace')
)

function NotFoundPage() {
  return (
    <div className="cp-center-card" dir="rtl" lang="ar">
      <h1>الصفحة غير موجودة</h1>
      <p>تحقق من عنوان الصفحة وحاول مرة أخرى.</p>
      <LinkButton to="/">العودة إلى الرئيسية</LinkButton>
    </div>
  )
}

export default function AppRoutes() {
  const initialized = useSelector(selectAuthInitialized)
  const user = useSelector(selectCurrentUser)
  if (!initialized) return <div className="cp1"><Loading /></div>
  return (
    <Suspense fallback={<div className="cp1"><Loading /></div>}>
      <Routes key={user?.id ?? "guest"}>

        {/* DEV2 - Marketplace */}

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

          <Route element={<ProtectedRoute roles={['student']} />}>
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="cart" element={<Cart />} />

            <Route path="recommendations" element={<Recommendations />} />
            <Route path="roadmap" element={<Roadmap />} />

            <Route path="purchase-history" element={<PurchaseHistory />} />

            <Route path="checkout/success" element={<CheckoutResult />} />
            <Route path="checkout/failed" element={<CheckoutResult />} />
            <Route path="checkout/cancel" element={<CheckoutResult cancelled />} />
          </Route>
        </Route>

        {/* DEV1 - Authentication & Profile */}

        <Route element={<PublicAccountLayout />}>

          <Route path="login" element={<LoginChoicePage />} />

          <Route
            path="login/student"
            element={<LoginPage key="student" role="student" />}
          />

          <Route
            path="login/instructor"
            element={<LoginPage key="instructor" role="instructor" />}
          />

          <Route
            path="login/admin"
            element={<LoginPage key="admin" role="admin" />}
          />

          <Route path="register" element={<RegisterPage />} />
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route path="account-unavailable" element={<AccountUnavailablePage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="instructor-status" element={<InstructorStatusPage />} />
            <Route path="account/continue" element={<AccountContinue />} />

            <Route path="profile" element={<ProfilePage />} />
            <Route path="profile/settings" element={<PasswordPage />} />
            <Route path="profile/cv" element={<CvPage />} />
            <Route path="profile/cv/deleted" element={<CvDeletedPage />} />
          </Route>

        </Route>

        {/* DEV1 - Admin Dashboard */}

        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="admin" element={<AdminLayout />}>

            <Route index element={<DashboardPage />} />

            <Route path="users" element={<UsersPage />} />
            <Route path="users/new" element={<UserEditorPage />} />
            <Route path="users/:id" element={<UserEditorPage />} />

            <Route path="instructors" element={<InstructorsPage />} />
            <Route path="instructors/:id" element={<InstructorDetail />} />

            <Route path="courses" element={<CoursesPage />} />
            <Route path="courses/:id" element={<CourseDetail />} />

            {['categories', 'career-paths', 'skills'].map(kind => (
              <Route key={kind} path={kind}>
                <Route index element={<CatalogList kind={kind} />} />
                <Route path="new" element={<CatalogEditor kind={kind} />} />
                <Route path=":id" element={<CatalogEditor kind={kind} />} />
              </Route>
            ))}

            <Route path="transactions" element={<TransactionsPage />} />
            <Route path="transactions/:id" element={<TransactionDetail />} />

            <Route path="reviews" element={<ReviewsPage />} />
            <Route path="reviews/:id" element={<ReviewDetail />} />

            <Route path="ai-insights" element={<InsightsPage />} />

          </Route>
        </Route>

        {/* DEV4 - Career & Interview */}

        <Route element={<AppShell />}>

          <Route path="career-paths" element={<CareerPathsPage />} />
          <Route path="career-paths/:id" element={<CareerPathDetailsPage />} />

          <Route element={<ProtectedRoute roles={['student']} />}>
            <Route path="career-analysis" element={<CareerAnalysisPage />} />
            <Route path="career-analysis/history" element={<AnalysisHistoryPage />} />
            <Route path="career-analysis/:id" element={<AnalysisDetailsPage />} />

            <Route path="mock-interviews" element={<MockInterviewPage />} />
            <Route path="mock-interviews/history" element={<InterviewHistoryPage />} />
            <Route path="mock-interviews/:id" element={<InterviewSessionPage />} />
          </Route>
        </Route>

        {/* DEV3 - Instructor */}

<Route
  element={
    <ProtectedRoute
      roles={['instructor']}
      approved
    />
  }
>
  <Route
    path="/instructor/*"
    element={<InstructorWorkspace />}
  />
</Route>

{/* DEV5 - Student */}

<Route element={<ProtectedRoute roles={['student']} />}>
  <Route
    path="/student/*"
    element={<StudentWorkspace />}
  />
</Route>
<Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  )
}
