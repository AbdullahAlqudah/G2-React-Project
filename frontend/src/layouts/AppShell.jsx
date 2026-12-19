import { NavLink, Outlet } from 'react-router-dom'

export default function AppShell() {
  return (
    <div className="app-shell">
      <header>
        <strong>CareerPath AI</strong>

        <nav>
          <NavLink to="/">الرئيسية</NavLink>
          {' | '}

          <NavLink to="/courses">الدورات</NavLink>
          {' | '}

          <NavLink to="/career-paths">
            المسارات المهنية
          </NavLink>
          {' | '}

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