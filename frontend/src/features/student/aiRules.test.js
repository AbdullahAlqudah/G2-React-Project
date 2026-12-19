import test from 'node:test'
import assert from 'node:assert/strict'
import { aiError, requestId } from './aiRules.js'

test('AI failures distinguish missing configuration, model failure, conflict and limit', () => {
  for (const status of [503, 502, 409, 429, 403, 401]) assert.ok(aiError({ status }).length > 10)
  assert.notEqual(aiError({ status: 503 }), aiError({ status: 502 }))
  assert.notEqual(aiError({ status: 409 }), aiError({ status: 429 }))
  assert.equal(aiError({ errors: { message: ['invalid message'] } }), 'invalid message')
})

test('study message IDs use UUID format and differ per request', () => {
  const a = requestId()
  const b = requestId()
  assert.match(a, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.notEqual(a, b)
})
