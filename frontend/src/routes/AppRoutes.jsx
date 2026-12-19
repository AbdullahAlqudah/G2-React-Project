import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import AppShell from '../layouts/AppShell'

const InstructorWorkspace = lazy(() => import('../features/instructor/InstructorWorkspace'))
const StudentWorkspace = lazy(() => import('../features/student/StudentWorkspace'))

function Home() {
  return (
    <section>
      <h1>CareerPath AI</h1>
      <p>Shared application foundation.</p>
    </section>
  )
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
      </Route>
      <Route path="/student/*" element={
        <Suspense fallback={<p role="status" lang="ar" dir="rtl">جارٍ تحميل مساحة الطالب…</p>}><StudentWorkspace /></Suspense>
      } />
      <Route path="/instructor/*" element={
        <Suspense fallback={<p role="status" lang="ar" dir="rtl">جارٍ تحميل مساحة المدرّب…</p>}><InstructorWorkspace /></Suspense>
      } />
    </Routes>
  )
}
