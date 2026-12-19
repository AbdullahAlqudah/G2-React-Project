export function answerText(answer) {
  if (answer === null || answer === undefined) return 'لم تتم الإجابة'
  if (answer === true) return 'صح'
  if (answer === false) return 'خطأ'
  return String(answer)
}
