export function allowedAssetUrl(value, lessonId, baseUrl, origin) {
  if (!value || !/^\d+$/.test(String(lessonId))) return null
  try {
    const base = new URL(baseUrl, origin)
    const url = new URL(value, base)
    const prefix = base.pathname.replace(/\/$/, '') + '/instructor-content/lessons/' + lessonId + '/assets/'
    if (url.origin !== base.origin || !['http:', 'https:'].includes(url.protocol)
      || !url.pathname.startsWith(prefix) || url.username || url.password
      || !/^[A-Za-z0-9_-]+$/.test(url.pathname.slice(prefix.length))) return null
    return url.href
  } catch { return null }
}

export function initialLessonId(lessons, lastLessonId) {
  return lessons.find((lesson) => String(lesson.id) === String(lastLessonId))?.id ?? lessons[0]?.id
}

export function accumulatePlayback(total, prior, position, duration, playing) {
  if (!playing || prior === null || !Number.isFinite(prior) || !Number.isFinite(position)
    || position < prior || position - prior > 3) return total
  return Math.max(total, Math.min(Math.max(0, Number(duration) || 0), total + position - prior))
}
