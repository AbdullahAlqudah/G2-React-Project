import test from 'node:test'
import assert from 'node:assert/strict'
import { translateUi } from './localeText.js'

test('shared interface labels translate in both directions', () => {
  assert.equal(translateUi('ar', 'Dashboard'), 'لوحة التحكم')
  assert.equal(translateUi('en', 'مدير المنصة'), 'Administrator')
  assert.equal(translateUi('ar', 'Verify email'), 'تأكيد البريد الإلكتروني')
})
test('translation preserves whitespace and unknown content', () => {
  assert.equal(translateUi('ar', '  Dashboard '), '  لوحة التحكم ')
  const name = 'Example course: 9f207c'
  assert.equal(translateUi('ar', name), name)
  assert.equal(translateUi('en', name), name)
  assert.equal(translateUi('en', 42), 42)
  const data = { id: 1 }
  assert.equal(translateUi('en', data), data)
  assert.equal(translateUi('en', 'toString'), 'toString')
})

test('admin filter labels, catalog actions and dashboard copy are localized', () => {
  for (const [ar, en] of [
    ['الكل', 'All'], ['طالب', 'Student'], ['مدرّب', 'Instructor'],
    ['إضافة مسار', 'Add path'], ['تعديل مسار', 'Edit path'],
    ['إضافة تصنيف', 'Add category'], ['تعديل مهارة', 'Edit skill'],
    ['مهارات', 'Skills'], ['عرض الدورات', 'View courses'],
    ['مراجعة المحتوى', 'Review content'],
    ['من تاريخ', 'From date'], ['إلى تاريخ', 'To date'],
    ['تم تنفيذ الإجراء بنجاح.', 'Action completed successfully.'],
  ]) {
    assert.equal(translateUi('en', ar), en)
    assert.equal(translateUi('ar', ar), ar)
  }
})
