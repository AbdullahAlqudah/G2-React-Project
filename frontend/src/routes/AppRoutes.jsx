import { useMarketplaceLocale as useUiLocale } from '../features/marketplace/theme/languageContext'

import { lazy, Suspense } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { initializeAuth, selectAuthLoading, selectCurrentUser } from '../features/auth/authSlice'

import {
  AccountUnavailablePage,
  ForgotPasswordPage,
  InstructorStatusPage,
  LoginChoicePage,
  LoginPage,
  PublicAccountLayout,
  RegisterPage,
  ResetPasswordPage,
  VerifyEmailPage,
} from '../features/auth/pages/AuthPages'
import CourseListing from '../features/marketplace/CourseListing'
import LandingPage from '../features/marketplace/LandingPage'
import AppShell from '../layouts/AppShell'
import ProtectedRoute from './ProtectedRoute'

import { LinkButton, Loading } from '../features/dev1/ui'
import RouteErrorBoundary from './RouteErrorBoundary'
import '../features/marketplace/theme/theme.css'

const lazyExport = (load, name) => lazy(() => load().then(module => ({ default: module[name] })))

const loadProfilePages = () => import("../features/auth/pages/ProfilePages")
const ProfilePage = lazyExport(loadProfilePages, 'ProfilePage')
const PasswordPage = lazyExport(loadProfilePages, 'PasswordPage')
const CvPage = lazyExport(loadProfilePages, 'CvPage')
const CvDeletedPage = lazyExport(loadProfilePages, 'CvDeletedPage')
const AccountContinue = lazy(() => import("../features/auth/pages/AccountContinue"))
const AdminLayout = lazy(() => import("../features/admin/components/AdminLayout"))
const loadUsersPages = () => import("../features/admin/pages/UsersPages")
const UsersPage = lazyExport(loadUsersPages, 'UsersPage')
const UserEditorPage = lazyExport(loadUsersPages, 'UserEditorPage')
const loadCatalogPages = () => import("../features/admin/pages/CatalogPages")
const CatalogEditor = lazyExport(loadCatalogPages, 'CatalogEditor')
const CatalogList = lazyExport(loadCatalogPages, 'CatalogList')
const loadModerationPages = () => import("../features/admin/pages/ModerationPages")
const InstructorsPage = lazyExport(loadModerationPages, 'InstructorsPage')
const InstructorDetail = lazyExport(loadModerationPages, 'InstructorDetail')
const CoursesPage = lazyExport(loadModerationPages, 'CoursesPage')
const CourseDetail = lazyExport(loadModerationPages, 'CourseDetail')
const TransactionsPage = lazyExport(loadModerationPages, 'TransactionsPage')
const TransactionDetail = lazyExport(loadModerationPages, 'TransactionDetail')
const ReviewsPage = lazyExport(loadModerationPages, 'ReviewsPage')
const ReviewDetail = lazyExport(loadModerationPages, 'ReviewDetail')
const CourseDetails = lazy(() => import("../features/marketplace/CourseDetails"))
const InstructorProfile = lazy(() => import("../features/marketplace/InstructorProfile"))
const Wishlist = lazy(() => import("../features/marketplace/Wishlist"))
const Cart = lazy(() => import("../features/cart/Cart"))
const CheckoutResult = lazy(() => import("../features/payment/CheckoutResult"))
const PurchaseHistory = lazy(() => import("../features/payment/PurchaseHistory"))
const Recommendations = lazy(() => import("../features/recommendations/Recommendations"))
const Roadmap = lazy(() => import("../features/roadmap/Roadmap"))
const CareerPathsPage = lazy(() => import("../features/career/pages/CareerPathsPage"))
const CareerPathDetailsPage = lazy(() => import("../features/career/pages/CareerPathDetailsPage"))
const CareerAnalysisPage = lazy(() => import("../features/career/pages/CareerAnalysisPage"))
const AnalysisHistoryPage = lazy(() => import("../features/career/pages/AnalysisHistoryPage"))
const AnalysisDetailsPage = lazy(() => import("../features/career/pages/AnalysisDetailsPage"))
const MockInterviewPage = lazy(() => import("../features/interview/pages/MockInterviewPage"))
const InterviewSessionPage = lazy(() => import("../features/interview/pages/InterviewSessionPage"))
const InterviewHistoryPage = lazy(() => import("../features/interview/pages/InterviewHistoryPage"))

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
  const { t: trUi } = useUiLocale()

  return (
    <div className="cp-center-card">
      <h1>{trUi("الصفحة غير موجودة")}</h1>
      <p>{trUi("تحقق من عنوان الصفحة وحاول مرة أخرى.")}</p>
      <LinkButton to="/">{trUi("العودة إلى الرئيسية")}</LinkButton>
    </div>
  )
}

export default function AppRoutes() {
  const dispatch = useDispatch()
  const { t } = useUiLocale()
  const discoveryFailed = useSelector(state => state.auth.discoveryFailed)
  const loading = useSelector(selectAuthLoading)
  const userId = useSelector(state => selectCurrentUser(state)?.id)
  const { pathname } = useLocation()
  return (
    <>
      {discoveryFailed && <div className="cp1"><section className="cp-center-card" role="status">
        <p>{t("تعذر التحقق من جلسة الحساب.")}</p>
        <button type="button" className="cpai-button" disabled={loading} onClick={() => dispatch(initializeAuth())}>
          {t("إعادة المحاولة")}
        </button>
      </section></div>}
      <RouteErrorBoundary pathname={pathname} message={t("تعذّر عرض هذه الصفحة.")} reloadLabel={t("إعادة تحميل الصفحة")}>
        <Suspense fallback={<div className="cp1"><Loading /></div>}>
          <Routes key={userId ?? "guest"}>

        {/* DEV2 - Marketplace */}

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
      </RouteErrorBoundary>
    </>
  )
}
