import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import AppShell from '../layouts/AppShell'
import ProtectedRoute from './ProtectedRoute'
import { PublicAccountLayout, LoginChoicePage, LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage, InstructorStatusPage, AccountUnavailablePage } from '../features/auth/pages/AuthPages'
import { ProfilePage, PasswordPage, CvPage, CvDeletedPage } from '../features/auth/pages/ProfilePages'
import AccountContinue from '../features/auth/pages/AccountContinue'
import AdminLayout from '../features/admin/components/AdminLayout'
const DashboardPage = lazy(() => import('../features/admin/pages/DashboardPage').then(m => ({ default: m.DashboardPage })))
import { UsersPage, UserEditorPage } from '../features/admin/pages/UsersPages'
import { CatalogEditor, CatalogList } from '../features/admin/pages/CatalogPages'
import { InstructorsPage, InstructorDetail, CoursesPage, CourseDetail, TransactionsPage, TransactionDetail, ReviewsPage, ReviewDetail } from '../features/admin/pages/ModerationPages'
const InsightsPage = lazy(() => import('../features/admin/pages/InsightsPage').then(m => ({ default: m.InsightsPage })))
import { LinkButton, Loading } from '../features/dev1/ui'

function Home() {
  return <section><h1>CareerPath AI</h1><p>Shared application foundation.</p><LinkButton to="/login">تسجيل الدخول</LinkButton></section>
}
function PendingIntegration(){return <div className="cp-center-card"><h1>الصفحة غير متاحة حالياً</h1><p>بانتظار ربط صفحات الفريق أو تحقق من عنوان الصفحة.</p><LinkButton to="/">الرئيسية</LinkButton></div>}
export default function AppRoutes() {
  return <Suspense fallback={<div className="cp1"><Loading/></div>}><Routes>
    {/* Preserve the shared home route. Other developers can add their own routes. */}
    <Route element={<AppShell/>}><Route index element={<Home/>}/></Route>
    <Route element={<PublicAccountLayout/>}>
      <Route path="login" element={<LoginChoicePage/>}/>
      <Route path="login/student" element={<LoginPage key="student" role="student"/>}/>
      <Route path="login/instructor" element={<LoginPage key="instructor" role="instructor"/>}/>
      <Route path="login/admin" element={<LoginPage key="admin" role="admin"/>}/><Route path="register" element={<RegisterPage/>}/>
      <Route path="forgot-password" element={<ForgotPasswordPage/>}/><Route path="reset-password" element={<ResetPasswordPage/>}/>
      <Route path="account-unavailable" element={<AccountUnavailablePage/>}/>
      <Route path="verify-email" element={<VerifyEmailPage/>}/>
      <Route element={<ProtectedRoute/>}>
        <Route path="instructor-status" element={<InstructorStatusPage/>}/>
        <Route path="account/continue" element={<AccountContinue/>}/>
        <Route path="profile" element={<ProfilePage/>}/>
        <Route path="profile/settings" element={<PasswordPage/>}/>
        <Route path="profile/cv" element={<CvPage/>}/>
        <Route path="profile/cv/deleted" element={<CvDeletedPage/>}/>
      </Route>
      <Route path="*" element={<PendingIntegration/>}/>
    </Route>
    <Route element={<ProtectedRoute roles={['admin']}/>}>
      <Route path="admin" element={<AdminLayout/>}>
        <Route index element={<DashboardPage/>}/>
        <Route path="users" element={<UsersPage/>}/><Route path="users/new" element={<UserEditorPage/>}/><Route path="users/:id" element={<UserEditorPage/>}/>
        <Route path="instructors" element={<InstructorsPage/>}/><Route path="instructors/:id" element={<InstructorDetail/>}/>
        <Route path="courses" element={<CoursesPage/>}/><Route path="courses/:id" element={<CourseDetail/>}/>
        {['categories','career-paths','skills'].map(kind=><Route key={kind} path={kind}><Route index element={<CatalogList kind={kind}/>}/><Route path="new" element={<CatalogEditor kind={kind}/>}/><Route path=":id" element={<CatalogEditor kind={kind}/>}/></Route>)}
        <Route path="transactions" element={<TransactionsPage/>}/><Route path="transactions/:id" element={<TransactionDetail/>}/>
        <Route path="reviews" element={<ReviewsPage/>}/><Route path="reviews/:id" element={<ReviewDetail/>}/>
        <Route path="ai-insights" element={<InsightsPage/>}/>
      </Route>
    </Route>
  </Routes></Suspense>
}
