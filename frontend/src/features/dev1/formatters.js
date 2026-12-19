export const roleLabels = {student:'طالب', instructor:'مدرّب', admin:'مدير المنصة'}
export const dateText = value => value ? new Date(value).toLocaleDateString('ar-JO') : '—'
// JOD uses three decimal places (fils); preserve the currency reported by Laravel.
export function money(value, currency) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '—'
  const code = String(currency || '').trim().toUpperCase()
  if (!/^[A-Z]{3}$/.test(code)) return String(value) + ' (العملة غير محددة)'
  const options = { style:'currency', currency:code }
  if (code === 'JOD') Object.assign(options, { minimumFractionDigits:3, maximumFractionDigits:3 })
  return new Intl.NumberFormat('ar-JO', options).format(Number(value))
}
export const unknown = value => value == null || value === '' ? '—' : value
