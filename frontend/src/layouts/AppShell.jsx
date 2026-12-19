import { NavLink, Outlet } from 'react-router-dom'

export default function AppShell() {
  return (
    <div className="app-shell">
      <header>
        <strong>CareerPath AI</strong>

        <nav>
          <NavLink to="/">Home</NavLink>
          <NavLink to="/career-paths">المسارات المهنية</NavLink>
        </nav>
      </header>

      <main>
        <Outlet />
      </main>
    </div>
  )
}