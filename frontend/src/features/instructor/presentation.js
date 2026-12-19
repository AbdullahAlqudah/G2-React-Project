import { translateUi } from '../../components/common/localeText.js'
import { formatUiDate, uiLocale } from '../../components/common/displayFormats.js'
export const dateLabel = formatUiDate
export const money = (total, currency = 'USD', language = 'ar') => new Intl.NumberFormat(uiLocale(language), {
  style: 'currency', currency, currencyDisplay: 'code',
}).format(Number(total ?? 0))

export const questionTypes = { mcq: 'اختيار من متعدد', true_false: 'صح أو خطأ', written: 'إجابة كتابية' }
export const levelLabels = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }
export const difficulties = Object.keys(levelLabels)

const statusLabels = {
  published: 'منشورة', draft: 'مسودة', suspended: 'موقوفة', pending_approval: 'Pending approval', active: 'يتعلّم',
  completed: 'مكتمل', revoked: 'ملغى', started: 'قيد الحل', submitted: 'تم التسليم', graded: 'تم التصحيح',
}

// Keep the backend status key and CSS badge colors independent from the display language.
export function instructorStatus(value, language) {
  const status = value === true ? 'published' : value === false ? 'draft' : value
  return { status, label: Object.hasOwn(statusLabels, status)
    ? translateUi(language, statusLabels[status])
    : status ?? '—' }
}
