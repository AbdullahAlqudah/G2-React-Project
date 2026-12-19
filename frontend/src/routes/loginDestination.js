import { homeForUser } from './homeForUser.js'

const studentPaths = /^(?:\/(?:cart|wishlist|recommendations|roadmap|purchase-history)|\/(?:career-analysis|mock-interviews)(?:\/(?:history|[1-9]\d*))?|\/courses\/[1-9]\d*|\/career-paths\/[1-9]\d*|\/checkout\/(?:success|failed|cancel)|\/student(?:\/[A-Za-z0-9_-]+)*|\/instructors\/[1-9]\d*)$/
const profilePaths = /^\/profile(?:\/(?:settings|cv(?:\/deleted)?))?$/

export function loginDestination(user, from) {
  const home = homeForUser(user)
  if (!user || !['/student', '/instructor', '/admin'].includes(home)) return home
  if (typeof from !== 'string' || !from.startsWith('/') || from.includes('\\') || Array.from(from).some(char => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)) return home
  const pathname = from.split(/[?#]/, 1)[0]
  if (profilePaths.test(pathname)) return from
  if (user.role === 'student' && studentPaths.test(pathname)) return from
  if (user.role === 'admin' && /^\/admin(?:\/[A-Za-z0-9_-]+)*$/.test(pathname)) return from
  if (user.role === 'instructor' && /^\/instructor(?:\/[A-Za-z0-9_-]+)*$/.test(pathname)) return from
  return home
}

export function verificationPath(email) {
  return email ? '/verify-email?email=' + encodeURIComponent(email) : '/verify-email'
}
