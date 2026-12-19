import { Outlet } from 'react-router-dom'
import '../features/career/careerAi.css'

export default function AppShell() {
  return <div className="app-shell"><main><Outlet /></main></div>
}
