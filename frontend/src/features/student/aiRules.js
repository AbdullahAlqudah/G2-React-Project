export function aiError(error) {
  if (error?.status === 503) return 'خدمة الذكاء الاصطناعي غير مهيأة. تواصل مع مسؤول المشروع.'
  if (error?.status === 502) return 'تعذّر الحصول على نتيجة موثوقة من خدمة الذكاء الاصطناعي. حاول مجدداً.'
  if (error?.status === 429) return 'تم بلوغ حد الطلبات. انتظر قليلاً ثم أعد المحاولة.'
  if (error?.status === 409) return 'هناك طلب سابق أو تغيّرت البيانات. حدّث النتيجة أو سجل المحادثة.'
  if (error?.status === 403) return 'لا تملك صلاحية الوصول.'
  if (error?.status === 401) return 'انتهت جلسة تسجيل الدخول.'
  return Object.values(error?.errors || {}).flat()[0] || error?.message || 'تعذّر تنفيذ الطلب.'
}

export function requestId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID()
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 15) | 64
  bytes[8] = (bytes[8] & 63) | 128
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-')
}
