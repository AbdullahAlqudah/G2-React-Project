import test from 'node:test'
import assert from 'node:assert/strict'
import { loginDestination, verificationPath } from './loginDestination.js'

const student = { role: 'student', status: 'active', email_verified: true }
const instructor = { ...student, role: 'instructor', instructor_status: 'approved' }
const admin = { ...student, role: 'admin' }

test('login destination preserves valid role routes and rejects cross-role and external URLs', () => {
  assert.equal(loginDestination(student, '/cart?next=1'), '/cart?next=1')
  assert.equal(loginDestination(student, '/admin'), '/student')
  assert.equal(loginDestination(admin, '/admin/users'), '/admin/users')
  assert.equal(loginDestination(instructor, '/instructor/courses'), '/instructor/courses')
  assert.equal(loginDestination(student, '//example.com'), '/student')
  assert.equal(loginDestination(student, 'https://example.com'), '/student')
})

test('blocked, unverified and pending accounts cannot bypass required account screens', () => {
  assert.equal(loginDestination({ ...student, status: 'blocked' }, '/cart'), '/account-unavailable')
  assert.equal(loginDestination({ ...student, email_verified: false, email: 'user@example.test' }, '/cart'), '/verify-email?email=user%40example.test')
  assert.equal(loginDestination({ ...instructor, instructor_status: 'pending' }, '/instructor/courses'), '/instructor-status')
  assert.equal(verificationPath('user@example.test'), '/verify-email?email=user%40example.test')
})
