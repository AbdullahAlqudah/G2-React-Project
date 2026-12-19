import { test } from 'node:test'
import assert from 'node:assert/strict'
import { allowedAssetUrl, initialLessonId, accumulatePlayback } from './playerRules.js'

const base = 'http://localhost:8000/api'
const prefix = base + '/instructor-content/lessons/17/assets/'

test('allows only matching private asset routes and blocks other origins and paths', () => {
  const valid = (value) => allowedAssetUrl(value, 17, base, 'http://localhost:5173')
  assert.equal(valid(prefix + 'video'), prefix + 'video')
  assert.equal(valid(prefix + 'a-b_c'), prefix + 'a-b_c')
  assert.equal(valid('https://other.test/api/instructor-content/lessons/17/assets/video'), null)
  assert.equal(valid(base + '/instructor-content/lessons/18/assets/video'), null)
  assert.equal(valid(prefix + '../video'), null)
  assert.equal(valid(prefix + 'one/two'), null)
  assert.equal(valid('javascript:alert(1)'), null)
})

test('resume is restricted to the ordered curriculum; missing lesson falls back to first', () => {
  assert.equal(initialLessonId([{ id: 2 }, { id: 5 }], '5'), 5)
  assert.equal(initialLessonId([{ id: 2 }, { id: 5 }], 9), 2)
  assert.equal(initialLessonId([], 5), undefined)
})

test('playback accounting ignores seeks, pause and large jumps and caps new seconds', () => {
  assert.equal(accumulatePlayback(8, 2, 3, 20, true), 9)
  assert.equal(accumulatePlayback(8, 2, 18, 20, true), 8)
  assert.equal(accumulatePlayback(8, 4, 2, 20, true), 8)
  assert.equal(accumulatePlayback(8, null, 3, 20, true), 8)
  assert.equal(accumulatePlayback(8, 2, 3, 20, false), 8)
  assert.equal(accumulatePlayback(19, 2, 4, 20, true), 20)
})
