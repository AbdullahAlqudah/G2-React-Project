const validMonth = value => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
const currencyCode = value => typeof value === 'string' ? value.trim().toUpperCase() : ''
const validCurrency = value => /^[A-Z]{3}$/.test(value)
const numberOrNull = value => value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)

// The API groups paid orders by currency; never combine currency totals.
export function revenueByCurrency(rows) {
  if (!Array.isArray(rows)) return []
  return rows.flatMap(row => {
    const currency = currencyCode(row?.currency)
    const total = numberOrNull(row?.total)
    return validCurrency(currency) && total !== null ? [{ currency, total }] : []
  }).sort((a, b) => a.currency.localeCompare(b.currency))
}

export function revenueCurrencies(totalRows, months) {
  return [...new Set([
    ...revenueByCurrency(totalRows).map(row => row.currency),
    ...(Array.isArray(months) ? months : []).flatMap(month => revenueByCurrency(month?.revenue).map(row => row.currency)),
  ])].sort()
}

export function monthlyRevenueFor(months, currency) {
  if (!Array.isArray(months) || !validCurrency(currency)) return []
  return months.filter(row => validMonth(row?.month)).map(row => {
    // Empty revenue array is a month with no paid orders; missing data is unknown.
    const group = Array.isArray(row.revenue) ? row.revenue.find(item => currencyCode(item?.currency) === currency) : null
    return { month: row.month, total: !Array.isArray(row.revenue) ? null : group ? numberOrNull(group.total) : 0 }
  }).sort((a, b) => a.month.localeCompare(b.month))
}

export function monthlyUserGrowth(rows) {
  if (!Array.isArray(rows)) return []
  return rows.filter(row => validMonth(row?.month)).map(row => ({
    month: row.month,
    total: numberOrNull(row.total),
    students: numberOrNull(row.students),
    instructors: numberOrNull(row.instructors),
  })).sort((a, b) => a.month.localeCompare(b.month))
}

// Translate known activity types without modifying user names or course titles.
const activities = {
  user_registered: { label: 'New user registration', route: '/admin/users/', suffix: ' registered.' },
  course_created: { label: 'Course created', route: '/admin/courses/', suffix: ' was created.' },
  payment_completed: { label: 'Payment completed', route: '/admin/transactions/', suffix: ' was paid.' },
}
export function activityDetails(activity) {
  const type = Object.hasOwn(activities, activity?.type) ? activities[activity.type] : null
  const id = activity?.reference_id
  const safeId = /^[1-9]\d*$/.test(String(id))
  const description = typeof activity?.description === 'string' ? activity.description : ''
  const subject = type && description.endsWith(type.suffix) ? description.slice(0, -type.suffix.length) : description
  return { label: type?.label ?? 'Activity', text: subject || '—', to: type && safeId ? type.route + id : null }
}
