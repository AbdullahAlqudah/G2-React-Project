export function homeForUser(user) {
  if (!user) return '/login'
  if (user.status !== 'active') return '/account-unavailable'
  if (!user.email_verified) return '/verify-email'
  if (user.role === 'admin') return '/admin'
  if (user.role === 'instructor' && user.instructor_status !== 'approved') return '/instructor-status'
  return '/account/continue'
}
