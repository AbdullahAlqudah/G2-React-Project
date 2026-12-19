export const dateLabel = (value) => value ? new Date(value).toLocaleDateString('ar-JO-u-nu-latn') : '—'
export const money = (total, currency = 'USD') => new Intl.NumberFormat('ar-JO-u-nu-latn', {
  style: 'currency', currency,
}).format(Number(total ?? 0))

export const questionTypes = { mcq: 'اختيار من متعدد', true_false: 'صح أو خطأ', written: 'إجابة كتابية' }
export const levelLabels = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }
export const difficulties = Object.keys(levelLabels)
