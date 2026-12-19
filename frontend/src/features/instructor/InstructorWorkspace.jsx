import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import {
  logout,
  selectCurrentUser,
  selectAuthLoading,
} from '../auth/authSlice'

import { Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { BookOpen, ClipboardList, Files, LayoutDashboard, ListVideo, LogOut, SquarePen, Star, UserRound, Users, Wallet } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource-variable/noto-kufi-arabic'
import { LoadingButton, Problem } from './ui'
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



export default function InstructorWorkspace() {
  const user = useSelector(selectCurrentUser)
  const loading = useSelector(selectAuthLoading)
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
  setError(null)

  try {
    await dispatch(logout()).unwrap()
  } catch (failure) {
    setError(failure)
  }
}


    if (!user) return <Navigate to="/login/instructor" replace />

return <div className="iw-root" dir="rtl" lang="ar" key={user.id}>
  <div className="iw-workspace">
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
            <LoadingButton onClick={signOut} pending={loading}><LogOut size={17} />تسجيل الخروج</LoadingButton>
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

  </div>
}
