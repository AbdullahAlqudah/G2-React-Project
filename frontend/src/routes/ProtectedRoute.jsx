import { homeForUser } from './homeForUser'
import { useSelector } from 'react-redux'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { selectAuthInitialized, selectCurrentUser, selectAuthLoading } from '../features/auth/authSlice'
import { Loading } from '../features/dev1/ui'

// The UI guard complements server middleware; it never grants API permission.


export default function ProtectedRoute({ roles, verified = true, approved = false }) {
  const initialized = useSelector(selectAuthInitialized)
  const loading = useSelector(selectAuthLoading)
  const user = useSelector(selectCurrentUser)
  const location = useLocation()
  const discoveryFailed = useSelector(state => state.auth.discoveryFailed)

  if (discoveryFailed) return null
  if (!initialized || (loading && !user)) return <div className="cp1"><Loading /></div>
  if (!user) {
    const portal = roles?.length === 1 && ['admin','student','instructor'].includes(roles[0]) ? '/login/'+roles[0] : '/login'
    return <Navigate to={portal} state={{ from: location.pathname + location.search + location.hash }} replace />
  }
  if (user.status !== 'active') return <Navigate to="/account-unavailable" replace />
  if (verified && !user.email_verified) return <Navigate to={homeForUser(user)} state={{ from: location.pathname + location.search + location.hash }} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homeForUser(user)} replace />
  if (approved && user.role === 'instructor' && user.instructor_status !== 'approved') return <Navigate to="/instructor-status" replace />
  return <Outlet />
}
