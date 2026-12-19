import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { BookOpen, CheckCircle, ChevronLeft, ChevronRight, Circle, Download, FileText, Play } from 'lucide-react'
import { api } from '../../services/api'
import { useSaveLessonProgressMutation, useStudentCurriculumQuery, useStudentLessonQuery, useStudentProgressQuery } from './studentApi'
import { allowedAssetUrl, initialLessonId, accumulatePlayback } from './playerRules'
import { CourseCompletion } from './StudentProgress'
import StudyAssistant from './StudyAssistant'
import './course-player.css'

function Problem({ error, retry }) {
  const { t: trUi } = useUiLocale()

  return <div className="sl-problem sl-panel" role="alert">
    <p>{error?.status === 401 ? trUi("انتهت جلسة تسجيل الدخول.") :
      error?.status === 403 ? trUi("ليس لديك صلاحية الوصول إلى محتوى هذه الدورة.") :
      error?.message || trUi("تعذّر الاتصال بالخادم.")}</p>
    {retry && <button onClick={retry}>{trUi("إعادة المحاولة")}</button>}
  </div>
}

function PlayerProgress({ summary }) {
  const { t: trUi } = useUiLocale()

  return <div className="sl-progress sl-player-progress">
    <div><span>{trUi("تقدّم الدورة")}</span><strong dir="ltr">{summary.progress_percentage}%</strong></div>
    <progress aria-label={trUi("تقدم الدورة")} max={100} value={summary.progress_percentage} />
    <small>{summary.lessons_completed}{trUi(" من ")}{summary.lessons_total}{trUi(" دروس مكتملة")}</small>
  </div>
}

// Private media paths are scoped to the current API origin and lesson.
function assetUrl(value, lessonId) {
  return allowedAssetUrl(value, lessonId, api.defaults.baseURL, window.location.origin)
}

function Material({ material, lessonId }) {
  const { t: trUi } = useUiLocale()

  const url = assetUrl(material.url, lessonId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [showPdf, setShowPdf] = useState(false)

  async function download() {
    if (!url || busy) return
    setBusy(true)
    setError(null)
    try {
      const result = await api.get(url, { responseType: 'blob' })
      const link = document.createElement('a')
      const localUrl = URL.createObjectURL(result.data)
      link.href = localUrl
      link.download = (material.name || 'material').replace(/[\\/:*?"<>|]/g, '_').slice(0, 180)
      document.body.append(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(localUrl), 1000)
    } catch (failure) { setError(failure) }
    finally { setBusy(false) }
  }

  return <article className="sl-material">
    <div className="sl-material-row"><FileText size={22} aria-hidden="true" />
      <span dir="auto">{material.name || trUi("ملف تعليمي")}</span>
      {url ? <div className="sl-player-actions">
        {material.kind === 'pdf' && <button onClick={() => setShowPdf((value) => !value)} aria-expanded={showPdf}>{showPdf ? trUi("إغلاق العرض") : trUi("عرض PDF")}</button>}
        <button onClick={download} disabled={busy}><Download size={16} />{busy ? trUi("جارٍ التنزيل…") : trUi("تنزيل")}</button>
      </div> : <small>{trUi("الملف غير متاح.")}</small>}
    </div>
    {error && <Problem error={error} />}
    {showPdf && url && <iframe className="sl-pdf" title={material.name || trUi("عارض ملف PDF")} src={url} loading="lazy" />}
  </article>
}

function LessonPanel({ lesson, row, save, previous, next, select }) {
  const { t: trUi } = useUiLocale()

  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [visited, setVisited] = useState(false)
  const [mediaError, setMediaError] = useState(false)
  const playback = useRef(row?.watched_seconds ?? 0)
  const lastReported = useRef(row?.watched_seconds ?? 0)
  const lastPosition = useRef(null)
  const videoRef = useRef(null)
  const mounted = useRef(false)
  const videoUrl = assetUrl(lesson.video_url, lesson.id)

  const visit = useCallback(async () => {
    try {
      await save(lesson.id, { action: 'visit' })
      if (mounted.current) { setVisited(true); setError(null) }
    } catch (failure) {
      if (mounted.current) setError(failure)
    }
  }, [lesson.id, save])

  useEffect(() => {
    mounted.current = true
    void Promise.resolve().then(() => { if (mounted.current) return visit() })
    return () => { mounted.current = false }
  }, [visit])

  const reportedSeconds = () => Math.max(0, Math.floor(Math.min(
    lesson.duration_seconds || 0, Math.max(playback.current, row?.watched_seconds || 0),
  )))

  async function flushWatch(force = false) {
    const seconds = reportedSeconds()
    const previousReport = lastReported.current
    if (!videoUrl || seconds <= previousReport || (!force && seconds - previousReport < 10)) return
    lastReported.current = seconds
    try { await save(lesson.id, { action: 'watch', watched_seconds: seconds }) }
    catch (failure) {
      if (lastReported.current === seconds) lastReported.current = previousReport
      if (mounted.current) setError(failure)
    }
  }

  function trackPlayback(event) {
    const video = event.currentTarget
    const position = video.currentTime
    const prior = lastPosition.current
    // Avoid attributing seeks or very large timeupdate jumps to learning time.
    playback.current = accumulatePlayback(playback.current, prior, position, lesson.duration_seconds, !video.paused && !video.seeking)
    lastPosition.current = position
    void flushWatch()
  }

  async function completeLesson() {
    setSaving(true)
    setError(null)
    try {
      videoRef.current?.pause()
      const data = { action: 'complete' }
      if (videoUrl) data.watched_seconds = reportedSeconds()
      await save(lesson.id, data)
      if (videoUrl) lastReported.current = Math.max(lastReported.current, data.watched_seconds)
    } catch (failure) { if (mounted.current) setError(failure) }
    finally { if (mounted.current) setSaving(false) }
  }

  async function go(target) {
    videoRef.current?.pause()
    await flushWatch(true)
    if (mounted.current) select(target)
  }

  return <article className="sl-panel sl-lesson-panel">
    <header className="sl-heading"><div><h2 dir="auto">{lesson.title}</h2>
      <small>{row?.completed_at ? trUi("الدرس مكتمل") : visited ? trUi("تم حفظ آخر درس") : trUi("جارٍ حفظ موقع التعلّم…")}</small></div>
      {row?.completed_at && <span className="sl-status sl-completed"><CheckCircle size={14} />{trUi("مكتمل")}</span>}
    </header>
    {error && <Problem error={error} retry={!visited ? visit : undefined} />}
    {videoUrl ? <div className="sl-video-frame">
      <video ref={videoRef} key={videoUrl} controls playsInline preload="metadata" src={videoUrl}
        onPlay={(event) => { lastPosition.current = event.currentTarget.currentTime }}
        onSeeking={() => { lastPosition.current = null }}
        onSeeked={(event) => { lastPosition.current = event.currentTarget.currentTime }}
        onTimeUpdate={trackPlayback}
        onPause={() => { lastPosition.current = null; void flushWatch(true) }}
        onEnded={() => { void flushWatch(true) }}
        onError={() => setMediaError(true)}>{trUi("متصفحك لا يدعم تشغيل الفيديو.")}</video>
      {mediaError && <p className="sl-media-error" role="alert">{trUi("تعذّر تشغيل الفيديو. تأكد من الاتصال وصلاحية التسجيل.")}</p>}
    </div> : lesson.video_url ? <p className="sl-muted">{trUi("رابط الفيديو غير متاح.")}</p> : null}
    {lesson.content && <section className="sl-lesson-text-section"><h3>{trUi("شرح الدرس")}</h3><p className="sl-lesson-text" dir="auto">{lesson.content}</p></section>}
    {lesson.materials?.length > 0 && <section className="sl-materials"><h3>{trUi("المواد التعليمية")}</h3>
      {lesson.materials.map((material, index) => <Material key={material.id ?? index} material={material} lessonId={lesson.id} />)}
    </section>}
    {!videoUrl && !lesson.content && !lesson.materials?.length && <p className="sl-empty">{trUi("لا يوجد محتوى منشور لهذا الدرس.")}</p>}
    {videoUrl && <small className="sl-muted">{trUi("وقت المشاهدة المسجّل: ")}{row?.watched_seconds ?? 0}{trUi(" ثانية")}</small>}
    <div className="sl-lesson-actions">
      <button disabled={!previous || saving} onClick={() => go(previous)}><ChevronRight size={18} />{trUi("السابق")}</button>
      <button className="sl-primary" onClick={completeLesson} disabled={saving || !!row?.completed_at}>
        <CheckCircle size={18} />{row?.completed_at ? trUi("تم الإكمال") : saving ? trUi("جارٍ الحفظ…") : trUi("تحديد كمكتمل")}
      </button>
      <button disabled={!next || saving} onClick={() => go(next)}>{trUi("التالي")}<ChevronLeft size={18} /></button>
    </div>
  </article>
}

function PlayerContent({ courseId, userId, curriculum, initialProgress }) {
  const { t: trUi } = useUiLocale()

  const lessons = curriculum.sections.flatMap((section) => section.lessons)
  const initial = initialLessonId(lessons, initialProgress.last_lesson_id)
  const [selected, setSelected] = useState(initial)
  const [summary, setSummary] = useState(initialProgress)
  const [denied, setDenied] = useState(null)
  const active = useRef(true)
  const queue = useRef(Promise.resolve())
  const [mutate] = useSaveLessonProgressMutation()
  const lessonQuery = useStudentLessonQuery({ courseId, userId, lessonId: selected }, { skip: !selected })

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  // Serialize local writes so late heartbeat responses cannot replace a newer summary.
  const save = useCallback((lessonId, data) => {
    const task = queue.current.catch(() => {}).then(async () => {
      if (!active.current) throw new Error('Page is no longer active.')
      try {
        const result = await mutate({ courseId, lessonId, data }).unwrap()
        if (active.current) setSummary(result.data)
        return result.data
      } catch (failure) {
        if (active.current && [401, 403].includes(failure.status)) {
          setDenied(failure)
          active.current = false
        }
        throw failure
      }
    })
    queue.current = task
    return task
  }, [courseId, mutate])

  if (denied) return <Problem error={denied} />
  const currentIndex = lessons.findIndex((lesson) => lesson.id === selected)
  const lookup = new Map(summary.lessons.map((row) => [row.lesson_id, row]))
  return <>
    <header className="sl-heading"><div><h1 dir="auto">{curriculum.data.title}</h1><p>{trUi("مشغّل الدورة")}</p></div><Link className="sl-button" to={'/student/quizzes?course_id=' + courseId}>{trUi("اختبارات الدورة")}</Link></header>
    <PlayerProgress summary={summary} />
    <CourseCompletion courseId={courseId} userId={userId} />
    <div className="sl-columns sl-player sl-player-full">
      <aside className="sl-panel sl-player-sidebar">
        <h2><BookOpen size={20} />{trUi(" محتوى الدورة")}</h2>
        {curriculum.sections.map((section) => <section key={section.id}>
          <h3 dir="auto">{section.title}</h3>
          <div className="sl-lessons">{section.lessons.map((item) => {
            const completed = !!lookup.get(item.id)?.completed_at
            return <button key={item.id} aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>
              {completed ? <CheckCircle size={18} className="sl-player-done" /> : selected === item.id ? <Play size={18} /> : <Circle size={18} />}
              <span dir="auto">{item.title}</span>
              <small>{Math.ceil((item.duration_seconds || 0) / 60)}{trUi(" د")}</small>
              <span className="sl-sr-only">{completed ? trUi("مكتمل") : trUi("غير مكتمل")}</span>
            </button>
          })}</div>
        </section>)}
      </aside>
      {!selected ? <div className="sl-panel sl-empty">{trUi("لا توجد دروس متاحة.")}</div> :
        lessonQuery.isError ? <Problem error={lessonQuery.error} retry={lessonQuery.refetch} /> :
          (!lessonQuery.currentData || lessonQuery.isFetching) ? <div className="sl-panel sl-empty" role="status">{trUi("جارٍ تحميل الدرس…")}</div> :
            <div className="sl-stack sl-study-lesson">
              <LessonPanel key={selected} lesson={lessonQuery.currentData.data} row={lookup.get(selected)}
                save={save} previous={lessons[currentIndex - 1]?.id} next={lessons[currentIndex + 1]?.id} select={setSelected} />
              <StudyAssistant key={courseId + ':' + selected} userId={userId} courseId={courseId} lessonId={selected} />
            </div>}
    </div>
  </>
}

export default function CoursePlayer({ user }) {
  const { t: trUi } = useUiLocale()

  const { courseId } = useParams()
  const invalid = !/^\d+$/.test(courseId || '')
  const args = { courseId, userId: user.id }
  const curriculum = useStudentCurriculumQuery(args, { skip: invalid })
  const progress = useStudentProgressQuery(args, { skip: invalid })
  return <>
    <Link to="/student/courses">{trUi("← العودة إلى دوراتي")}</Link>
    {invalid ? <Problem error={{ message: 'معرّف الدورة غير صالح.' }} /> :
      curriculum.isError ? <Problem error={curriculum.error} retry={curriculum.refetch} /> :
        progress.isError ? <Problem error={progress.error} retry={progress.refetch} /> :
          !curriculum.currentData || !progress.currentData || curriculum.isFetching || progress.isFetching ?
            <div className="sl-panel sl-empty" role="status">{trUi("جارٍ تحميل الدورة…")}</div> :
            <PlayerContent key={courseId} courseId={courseId} userId={user.id}
              curriculum={curriculum.currentData} initialProgress={progress.currentData.data} />}
  </>
}
