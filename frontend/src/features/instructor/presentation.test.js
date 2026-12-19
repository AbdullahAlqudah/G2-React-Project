import test from 'node:test'
import assert from 'node:assert/strict'
import { instructorStatus } from './presentation.js'

test('instructor badges use the selected language without changing status keys', () => {
  for (const [status, ar, en] of [
    ['published', 'منشورة', 'Published'],
    ['draft', 'مسودة', 'Draft'],
    ['suspended', 'موقوفة', 'Suspended'],
    ['active', 'يتعلّم', 'Learning'],
    ['completed', 'مكتمل', 'Completed'],
    ['revoked', 'ملغى', 'Cancelled'],
    ['started', 'قيد الحل', 'In progress'],
    ['submitted', 'تم التسليم', 'Submitted'],
    ['graded', 'تم التصحيح', 'Graded'],
  ]) {
    assert.deepEqual(instructorStatus(status, 'ar'), { status, label: ar })
    assert.deepEqual(instructorStatus(status, 'en'), { status, label: en })
  }
  assert.deepEqual(instructorStatus(true, 'en'), { status: 'published', label: 'Published' })
  assert.deepEqual(instructorStatus(false, 'en'), { status: 'draft', label: 'Draft' })
  assert.equal(instructorStatus('custom', 'ar').label, 'custom')
  assert.equal(instructorStatus(null, 'en').label, '—')
})
