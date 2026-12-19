import test from 'node:test'
import assert from 'node:assert/strict'
import { formatUiNumber, formatUiDate, formatUiMonth } from './displayFormats.js'

test('numbers and calendar labels follow the selected language', () => {
  assert.equal(formatUiNumber(1234, 'en'), '1,234')
  assert.equal(formatUiNumber(1234, 'ar'), '١٬٢٣٤')
  assert.equal(formatUiDate('2026-12-19T12:00:00Z', 'en', { weekday: 'short', timeZone: 'UTC' }), 'Sat')
  assert.match(formatUiMonth('2026-12', 'ar'), /[\u0600-\u06ff]/)
  assert.equal(formatUiMonth('2026-12', 'en'), 'Dec')
  assert.equal(formatUiDate('bad date', 'en'), '—')
})
