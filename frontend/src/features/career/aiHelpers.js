import { uiLocale } from '../../components/common/displayFormats.js'
import { api } from '../../services/api'

export async function getStudentProfile() {
  const response = await api.get('/user')
  return response.data.data ?? response.data
}

export function errorMessage(error) {
  const message = error?.message || (typeof error === 'string' ? error : '')
  if (error?.status === 401) return 'سجّل دخولك بحساب طالب أولاً.'
  if (error?.status === 403) return 'لا تملك صلاحية الوصول إلى هذه الصفحة.'
  if (error?.status === 419) return 'انتهت الجلسة. سجّل الدخول مرة أخرى.'
  if (error?.status === 429) return 'طلبات كثيرة. انتظر دقيقة ثم حاول مجدداً.'
  if ([502, 503, 504].includes(error?.status)) return 'الخدمة غير متاحة حالياً. حاول مجدداً بعد قليل.'
  if (error?.status === 404) return 'لم يتم العثور على البيانات المطلوبة.'
  if (message === 'Please upload your CV first.') return 'ارفع سيرتك الذاتية بصيغة PDF أولاً.'
  return Object.values(error?.errors ?? {}).flat()[0] || message || 'تعذر إكمال الطلب.'
}

export const statusNames = {
  pending: 'قيد المعالجة',
  in_progress: 'قيد التنفيذ',
  completed: 'مكتمل',
  failed: 'فشل',
}

export const levelNames = { junior: 'Junior', mid: 'Mid-level', senior: 'Senior' }
export const interviewTypeNames = { technical: 'Technical', hr: 'HR', mixed: 'Mixed' }

export function dateLabel(value, language = 'ar') {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString(uiLocale(language))
}

export function percentage(value) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return null
  return Math.max(0, Math.min(100, Number(value)))
}
