
import { NavLink, Outlet } from 'react-router-dom'
import '../features/career/careerAi.css'

export default function AppShell() {
  return (
    <div className="app-shell">
      <header className="cpai-shell-header" dir="rtl">
        <NavLink className="cpai-brand" to="/" dir="ltr">
          CareerPath AI
        </NavLink>

        <nav>
          <NavLink to="/" end>الرئيسية</NavLink>

          <NavLink to="/courses">الدورات</NavLink>

          <NavLink to="/career-paths">
            المسارات المهنية
          </NavLink>

          <NavLink to="/career-analysis">
            تحليل المهارات
          </NavLink>

          <NavLink to="/mock-interviews">
            المقابلات الذكية
          </NavLink>

          <NavLink to="/student">
            لوحة الطالب
          </NavLink>

          <NavLink to="/instructor">
            لوحة المدرّب
          </NavLink>
        </nav>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  )
}
