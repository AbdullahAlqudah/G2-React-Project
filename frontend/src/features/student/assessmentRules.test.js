import { test } from 'node:test'
import assert from 'node:assert/strict'
import { savedAnswer, normalizeDraft, serverOffset, remainingSeconds, formatRemaining } from './assessmentRules.js'

test('saved false is distinct from unanswered and IDs can be strings or numbers', () => {
  const data = { answers: [{ question_id: 3, answer: false }, { question_id: 4, answer: 'A' }] }
  assert.equal(savedAnswer(data, '3'), false)
  assert.equal(savedAnswer(data, 4), 'A')
  assert.equal(savedAnswer(data, 5), null)
  assert.equal(normalizeDraft('  '), null)
  assert.equal(normalizeDraft(false), false)
})

test('server time offset is used and deadline cannot go negative', () => {
  const client = Date.parse('2026-01-01T10:00:00Z')
  const offset = serverOffset('2026-01-01T10:01:00Z', client)
  assert.equal(offset, 60000)
  assert.equal(remainingSeconds('2026-01-01T10:02:00Z', offset, client), 60)
  assert.equal(remainingSeconds('2026-01-01T10:02:00Z', offset, client + 70000), 0)
  assert.equal(remainingSeconds(null, offset, client), null)
  assert.equal(formatRemaining(3661), '1:01:01')
  assert.equal(formatRemaining(9), '00:09')
})
