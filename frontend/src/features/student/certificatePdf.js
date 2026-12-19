// Dependency-free PDF containing a single high-resolution JPEG. Offsets are byte
// counts, not JS string lengths. Arabic shaping is done by the browser canvas.
export function jpegToPdf(jpeg, width, height) {
  if (!(jpeg instanceof Uint8Array) || jpeg.length < 4 || jpeg[0] !== 255 || jpeg[1] !== 216 ||
      !Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0) {
    throw new TypeError('Invalid certificate image')
  }
  const encoder = new TextEncoder()
  const parts = []
  const offsets = [0]
  let size = 0
  function write(value) {
    const bytes = typeof value === 'string' ? encoder.encode(value) : value
    parts.push(bytes)
    size += bytes.length
  }
  function object(id, body) {
    offsets[id] = size
    write(id + ' 0 obj\n')
    for (const part of body) write(part)
    write('\nendobj\n')
  }
  const pageWidth = 842
  const pageHeight = 595
  const scale = Math.min(pageWidth / width, pageHeight / height)
  const w = (width * scale).toFixed(3)
  const h = (height * scale).toFixed(3)
  const x = ((pageWidth - Number(w)) / 2).toFixed(3)
  const y = ((pageHeight - Number(h)) / 2).toFixed(3)
  const draw = 'q\n' + w + ' 0 0 ' + h + ' ' + x + ' ' + y + ' cm\n/Certificate Do\nQ\n'
  write('%PDF-1.4\n')
  write(new Uint8Array([37, 226, 227, 207, 211, 10]))
  object(1, ['<< /Type /Catalog /Pages 2 0 R >>'])
  object(2, ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'])
  object(3, ['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 842 595] /Resources << /XObject << /Certificate 4 0 R >> >> /Contents 5 0 R >>'])
  object(4, ['<< /Type /XObject /Subtype /Image /Width ' + width + ' /Height ' + height +
    ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n', jpeg, '\nendstream'])
  object(5, ['<< /Length ' + encoder.encode(draw).length + ' >>\nstream\n', draw, 'endstream'])
  const startXref = size
  write('xref\n0 6\n0000000000 65535 f \n')
  for (let id = 1; id <= 5; id++) write(String(offsets[id]).padStart(10, '0') + ' 00000 n \n')
  write('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + startXref + '\n%%EOF\n')
  const result = new Uint8Array(size)
  let offset = 0
  for (const part of parts) { result.set(part, offset); offset += part.length }
  return result
}

export async function downloadCertificate(certificate) {
  if (!certificate?.code || !certificate.student_name || !certificate.course_title) throw new Error('بيانات الشهادة غير مكتملة.')
  if (document.fonts) {
    const font = '600 42px "Noto Sans Arabic Variable"'
    await document.fonts.load(font, certificate.student_name + ' ' + certificate.course_title + ' شهادة إتمام الدورة')
    await document.fonts.ready
  }
  const canvas = document.createElement('canvas')
  canvas.width = 1684
  canvas.height = 1190
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('تعذر إنشاء ملف الشهادة.')
  ctx.fillStyle = '#fbfbf8'
  ctx.fillRect(0, 0, 1684, 1190)
  ctx.strokeStyle = '#164d64'
  ctx.lineWidth = 12
  ctx.strokeRect(34, 34, 1616, 1122)
  ctx.strokeStyle = '#c6ad67'
  ctx.lineWidth = 3
  ctx.strokeRect(56, 56, 1572, 1078)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  function line(value, y, size, color, direction = 'rtl', weight = 600) {
    ctx.direction = direction
    ctx.fillStyle = color
    ctx.font = weight + ' ' + size + 'px "Noto Sans Arabic Variable", Arial, sans-serif'
    // Canvas maxWidth ensures long student names and course titles remain inside.
    ctx.fillText(String(value), 842, y, 1420)
  }
  line('CareerPath AI', 145, 50, '#164d64', 'ltr', 700)
  line('شهادة إتمام الدورة', 285, 70, '#164d64', 'rtl', 700)
  line('تشهد منصة CareerPath AI بأن', 400, 36, '#475569')
  const direction = (value) => /^[^\p{L}]*\p{Script=Arabic}/u.test(value) ? 'rtl' : 'ltr'
  line(certificate.student_name, 505, 68, '#164d64', direction(certificate.student_name), 700)
  line('قد أتم متطلبات الدورة التعليمية', 625, 36, '#475569')
  line(certificate.course_title, 735, 55, '#164d64', direction(certificate.course_title), 700)
  const date = (value) => new Intl.DateTimeFormat('ar-JO', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value))
  line('تاريخ الإتمام: ' + date(certificate.completed_at), 890, 32, '#334155')
  line('تاريخ الإصدار: ' + date(certificate.issued_at), 955, 32, '#334155')
  line('Certificate ID: ' + certificate.code, 1065, 25, '#334155', 'ltr', 400)
  const jpeg = await new Promise((resolve, reject) => canvas.toBlob(
    (blob) => blob ? resolve(blob) : reject(new Error('تعذر إنشاء صورة الشهادة.')), 'image/jpeg', 0.94))
  const pdf = jpegToPdf(new Uint8Array(await jpeg.arrayBuffer()), canvas.width, canvas.height)
  const url = URL.createObjectURL(new Blob([pdf], { type: 'application/pdf' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'CareerPath-' + String(certificate.code).replace(/[^A-Za-z0-9-]/g, '') + '.pdf'
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
