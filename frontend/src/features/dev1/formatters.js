import { formatUiDate, uiLocale } from '../../components/common/displayFormats.js'
export const roleLabels = {student:'طالب', instructor:'مدرّب', admin:'مدير المنصة'}
export const dateText = formatUiDate
// JOD uses three decimal places (fils); preserve the currency reported by Laravel.
export function money(value, currency, language = 'ar') {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  const code = String(currency || '').trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(code)) return String(value) + (language === 'en' ? ' (Currency unspecified)' : ' (العملة غير محددة)')
  const options = { style:'currency', currency:code }
  if (code === 'JOD') Object.assign(options, { minimumFractionDigits:3, maximumFractionDigits:3 })
  return new Intl.NumberFormat(uiLocale(language), options).format(Number(value))
}
export const unknown = value => value == null || value === '' ? '—' : value
