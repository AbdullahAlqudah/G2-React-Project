export const uiLocale = language => language === 'en' ? 'en-US' : 'ar-JO'

export const formatUiNumber = (value, language, options) =>
  new Intl.NumberFormat(uiLocale(language), options).format(value ?? 0)

export function formatUiDate(value, language, options) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString(uiLocale(language), options)
}

export function formatUiMonth(value, language) {
  return formatUiDate(value + '-15T12:00:00', language, {month: 'short'})
}
