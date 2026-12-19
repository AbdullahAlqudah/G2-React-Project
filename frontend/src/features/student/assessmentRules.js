export function savedAnswer(attempt, questionId) {
  return attempt.answers.find((row) => String(row.question_id) === String(questionId))?.answer ?? null
}

export function normalizeDraft(value) {
  return typeof value === 'string' && value.trim() === '' ? null : value
}

export function serverOffset(serverNow, clientNow = Date.now()) {
  const parsed = Date.parse(serverNow)
  return Number.isFinite(parsed) ? parsed - clientNow : 0
}

export function remainingSeconds(deadline, offset, clientNow = Date.now()) {
  if (!deadline) return null
  const parsed = Date.parse(deadline)
  return Number.isFinite(parsed) ? Math.max(0, Math.ceil((parsed - clientNow - offset) / 1000)) : null
}

export function formatRemaining(seconds) {
  if (seconds === null) return '—'
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor(seconds % 3600 / 60)
  const tail = String(minutes).padStart(2, '0') + ':' + String(seconds % 60).padStart(2, '0')
  return hours ? hours + ':' + tail : tail
}
