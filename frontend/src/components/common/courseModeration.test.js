import test from 'node:test'
import assert from 'node:assert/strict'
import { adminCourseActions, instructorCourseAction, canEditCourse, moderationRequest } from './courseModeration.js'
import { translateUi } from './localeText.js'
import { instructorStatus } from '../../features/instructor/presentation.js'

test('course moderation actions follow server status transitions', () => {
  for (const [status, admin, instructor, editable] of [
    ['draft', [], 'publish', true],
    ['published', ['suspend'], 'unpublish', true],
    ['suspended', [], 'request-approval', true],
    ['pending_approval', ['approve', 'reject'], null, false],
    ['unknown', [], null, false],
  ]) {
    assert.deepEqual(adminCourseActions(status), admin)
    assert.equal(instructorCourseAction(status), instructor)
    assert.equal(canEditCourse(status), editable)
  }
})

test('suspend requires reason and explicit student access; reject requires reason', () => {
  assert.equal(moderationRequest(7, 'suspend', ' ', 'allow'), null)
  assert.equal(moderationRequest(7, 'suspend', 'Correction needed'), null)
  assert.equal(moderationRequest(7, 'suspend', 'a'.repeat(2001), 'block'), null)
  for (const [choice, block] of [['allow', false], ['block', true]]) {
    assert.deepEqual(moderationRequest(7, 'suspend', ' Correction needed ', choice), {
      url: '/admin/courses/7/suspend', method: 'PATCH',
      data: { reason: 'Correction needed', block_existing_students: block },
    })
  }
  assert.equal(moderationRequest(7, 'reject', ' '), null)
  assert.deepEqual(moderationRequest(7, 'reject', 'Needs updates'), {
    url: '/admin/courses/7/reject', method: 'PATCH', data: { reason: 'Needs updates' },
  })
  assert.deepEqual(moderationRequest(7, 'approve'), { url: '/admin/courses/7/approve', method: 'PATCH' })
  assert.equal(moderationRequest(7, 'restore'), null)
})

test('new moderation labels localize without changing API status keys', () => {
  assert.deepEqual(instructorStatus('pending_approval', 'en'), { status: 'pending_approval', label: 'Pending approval' })
  assert.deepEqual(instructorStatus('pending_approval', 'ar'), { status: 'pending_approval', label: 'بانتظار الموافقة' })
  for (const key of ['Request re-approval', 'Suspension reason', 'Existing student access', 'Reject approval request']) {
    assert.notEqual(translateUi('ar', key), key)
    assert.equal(translateUi('en', key), key)
  }
})
