import { test } from 'node:test'
import assert from 'node:assert/strict'
import { answerText } from './quizReviewRules.js'

test('review shows false as a real answer, distinct from unanswered', () => {
  assert.equal(answerText(false), 'خطأ')
  assert.equal(answerText(true), 'صح')
  assert.equal(answerText(null), 'لم تتم الإجابة')
  assert.equal(answerText(undefined), 'لم تتم الإجابة')
  assert.equal(answerText('React'), 'React')
})
