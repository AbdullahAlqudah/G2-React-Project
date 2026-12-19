import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BookOpen, ClipboardList, Files, LayoutDashboard, ListVideo, LogOut, SquarePen, Star, UserRound, Users, Wallet } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource-variable/noto-kufi-arabic'
import { beginSession, instructorApi, useAccountQuery, useActionMutation } from './instructorApi'
import { Field, Heading, LoadingButton, Problem, Result } from './ui'
import { CourseContentIndex, CourseEditor, CourseList } from './Courses'
import { QuestionBank, QuizEditor, QuizList } from './Quizzes'
import { QuizGenerator } from './QuizGenerator'
import { Dashboard, Earnings, Reviews, StudentDetail, Students } from './Reports'
import { InstructorProfile } from './InstructorProfile'
import './instructor.css'

const navigation = [
  ['', 'نظرة عامة', LayoutDashboard], ['courses', 'إدارة الدورات', BookOpen],
  ['content', 'محتوى الدورة', ListVideo], ['quizzes', 'الاختبارات', ClipboardList],
  ['question-bank', 'بنك الأسئلة', Files], ['students', 'الطلاب', Users],
  ['earnings', 'الإيرادات', Wallet], ['reviews', 'التقييمات', Star], ['profile', 'حسابي', UserRound],
]

function Brand() {
  return <Link className="iw-brand" to="/instructor" aria-label="CareerPath AI">
    <span><SquarePen size={20} strokeWidth={2.5} /></span><bdi>CareerPath<strong>AI</strong></bdi>
  </Link>
}

function Login({ onLogin }) {
  const [action, { isLoading }] = useActionMutation()
  const [error, setError] = useState(null)

  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setError(null)
    try {
      await beginSession()
      await action({ method: 'POST', url: '/auth/login', data: fields }).unwrap()
      await onLogin()
    } catch (failure) {
      setError(failure)
    }
  }

  return <div className="iw-login">
    <Brand />
    <Heading title="تسجيل دخول المدرّب" />
    <form className="iw-stack" onSubmit={submit}>
      <Field label="البريد الإلكتروني"><input dir="ltr" type="email" name="email" autoComplete="username" required /></Field>
      <Field label="كلمة المرور"><input dir="ltr" type="password" name="password" autoComplete="current-password" required /></Field>
      <Problem error={error} />
      <LoadingButton pending={isLoading} className="iw-primary" type="submit">تسجيل الدخول</LoadingButton>
    </form>
  </div>
}

export default function InstructorWorkspace() {
  const account = useAccountQuery()
  const [action, logout] = useActionMutation()
  const [error, setError] = useState(null)
  const dispatch = useDispatch()
  const location = useLocation()
  const section = location.pathname.split('/')[2] ?? ''
  const contentView = section === 'content' || (section === 'courses' && new URLSearchParams(location.search).get('view') === 'curriculum')
  const activeSection = contentView ? 'content' : section === 'generate-quiz' ? 'quizzes' : section
  const currentPage = section === 'generate-quiz' ? 'توليد اختبار بالذكاء الاصطناعي'
    : navigation.find(([path]) => path === activeSection)?.[1] ?? 'نظرة عامة'

  useEffect(() => {
    const previousTitle = document.title
    document.title = 'مساحة المدرّب | CareerPath AI'
    return () => { document.title = previousTitle }
  }, [])

  async function signOut() {
    try {
      await action({ method: 'POST', url: '/auth/logout' }).unwrap()
      dispatch(instructorApi.util.resetApiState())
    } catch (failure) {
      setError(failure)
    }
  }

  if (account.error?.status === 401 || account.error?.status === 403) {
    return <div className="iw-root iw-centered" dir="rtl" lang="ar"><Login onLogin={account.refetch} /></div>
  }

  return <div className="iw-root" dir="rtl" lang="ar"><Result query={account}>{(response) => {
    const user = response.data ?? response
    if (user.role !== 'instructor' || user.instructor_status !== 'approved' || !user.email_verified) {
      return <main className="iw-centered iw-stack">
        <Heading title="الدخول لمساحة المدرّب غير متاح" description="تأكد من تفعيل حسابك وتأكيد بريدك وموافقة الإدارة." />
        <LoadingButton onClick={signOut} pending={logout.isLoading}>تسجيل الخروج</LoadingButton>
        <Problem error={error} />
      </main>
    }
    return <div className="iw-workspace">
      <div className="iw-layout">
        <aside className="iw-sidebar">
          <Brand />
          <div className="iw-sidebar-label">مدرّب</div>
          <nav aria-label="مساحة المدرّب">{navigation.map(([path, label, Icon]) =>
            <NavLink key={path} to={path ? '/instructor/' + path : '/instructor'} end={!path}
              className={activeSection === path ? 'iw-selected' : 'iw-nav-link'}
              aria-current={activeSection === path ? 'page' : undefined}>
              <Icon size={18} />{label}
            </NavLink>)}
          </nav>
          <div className="iw-signout">
            <LoadingButton onClick={signOut} pending={logout.isLoading}><LogOut size={17} />تسجيل الخروج</LoadingButton>
          </div>
        </aside>
        <div className="iw-stage">
          <header className="iw-topbar">
            <div className="iw-breadcrumb"><Link to="/instructor">مدرّب</Link><span aria-hidden="true">/</span><span>{currentPage}</span></div>
            <Link className="iw-account" to="/instructor/profile">
              <bdi>{user.name}</bdi>
              {user.avatar_url ? <img src={user.avatar_url} alt="" /> : <span>{Array.from(user.name)[0]}</span>}
            </Link>
          </header>
          <main className="iw-main">
            <Problem error={error} />
            <Routes>
              <Route index element={<Dashboard name={user.name} />} />
              <Route path="courses" element={<CourseList />} />
              <Route path="courses/new" element={<CourseEditor />} />
              <Route path="courses/:id" element={<CourseEditor />} />
              <Route path="content" element={<CourseContentIndex />} />
              <Route path="quizzes" element={<QuizList />} />
              <Route path="quizzes/new" element={<QuizEditor />} />
              <Route path="quizzes/:id" element={<QuizEditor />} />
              <Route path="question-bank" element={<QuestionBank />} />
              <Route path="generate-quiz" element={<QuizGenerator />} />
              <Route path="students" element={<Students />} />
              <Route path="students/:id" element={<StudentDetail />} />
              <Route path="earnings" element={<Earnings />} />
              <Route path="reviews" element={<Reviews />} />
              <Route path="profile" element={<InstructorProfile user={user} />} />
              <Route path="*" element={<Navigate to="/instructor" replace />} />
            </Routes>
          </main>
        </div>
      </div>
      <footer className="iw-footer">
        <span>مساحة المدرّب <span aria-hidden="true">/</span> {currentPage}</span>
        <nav aria-label="روابط الصفحة"><Link to="/instructor">المدرّب</Link><Link to="/">الرئيسية</Link></nav>
      </footer>
    </div>
  }}</Result></div>
}
