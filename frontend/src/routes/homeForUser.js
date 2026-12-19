export function homeForUser(user) {
  if (!user) return '/login'

  if (user.status !== 'active') {
    return '/account-unavailable'
  }

  if (!user.email_verified) {
    return '/verify-email'
  }

  if (user.role === 'admin') {
    return '/admin'
  }

  if (user.role === 'instructor') {
    if (user.instructor_status !== 'approved') {
      return '/instructor-status'
    }

    return '/instructor'
  }

  if (user.role === 'student') {
    return '/student'
  }

  return '/login'
}