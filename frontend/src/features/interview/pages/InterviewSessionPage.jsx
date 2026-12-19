import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import StudentGate from '../../career/components/StudentGate'
import { AiPage, ConsentField, ErrorNotice, Loading, Status } from '../../career/components/AiUi'
import { errorMessage, interviewTypeNames, levelNames, percentage } from '../../career/aiHelpers'
import InterviewEvaluation from '../components/InterviewEvaluation'
import { getInterview, submitAnswer, finishInterview } from '../interviewApi'

function SessionContent({ id }) {
  const { t: trUi } = useUiLocale()

  const [session, setSession] = useState(null)
  const [answer, setAnswer] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState('load')
  const [error, setError] = useState('')
  const [now, setNow] = useState(0)

useEffect(() => {
  const timer = setInterval(() => {
    setNow(Date.now())
  }, 1000)

  return () => clearInterval(timer)
}, [])

  useEffect(() => {
    let active = true
    getInterview(id)
      .then((data) => { if (active) setSession(data) })
      .catch((failure) => { if (active) setError(errorMessage(failure)) })
      .finally(() => { if (active) setBusy('') })
    return () => { active = false }
  }, [id])

  async function refresh() {
    if (busy) return
    setError('')
    setBusy('load')
    try {
      const latest = await getInterview(id)
      if (session?.current_question?.id !== latest.current_question?.id) setAnswer('')
      setSession(latest)
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy('')
    }
  }

  async function handleAnswer(event) {
    event.preventDefault()
    if (busy || !session?.current_question || !answer.trim() || answer.length > 5000) return
    setBusy('answer')
    setError('')
    try {
      const updated = await submitAnswer(session.id, session.current_question.id, answer.trim())
      setSession(updated)
      setAnswer('')
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setBusy('')
    }
  }

  async function handleFinish(event) {
    event.preventDefault()
    if (busy || !consent || !canFinish) return
    setBusy('finish')
    setError('')
    try {
      const updated = await finishInterview(session.id, consent)
      setSession(updated)
      setConsent(false)
    } catch (failure) {
      setError(errorMessage(failure))
      // Fetch the server's latest status in case evaluation completed after a timeout.
      try { setSession(await getInterview(session.id)) } catch { /* Keep the original error. */ }
    } finally {
      setBusy('')
    }
  }

  if (!session) return busy ? <Loading /> : <ErrorNotice message={error} onRetry={refresh} />
  if (session.status === 'completed') return <InterviewEvaluation session={session} />

  const progress = percentage(session.progress) ?? 0
  const retryablePending = session.status === 'pending' && session.questions_count > 0 &&
    session.answered_count === session.questions_count &&
   now - new Date(session.updated_at).getTime() >= 10 * 60 * 1000
  const canFinish = session.ready_to_finish || retryablePending

  return (
    <div className="cpai-stack">
      <section className="cpai-card cpai-stack">
        <div className="cpai-card-top">
          <div><h2 dir="auto">{session.career_path || 'Mock Interview'}</h2><p dir="ltr">{trUi(levelNames[session.level])} · {trUi(interviewTypeNames[session.interview_type])}</p></div>
          <Status value={session.status} />
        </div>
        <div className="cpai-card-top"><strong>{trUi("الأسئلة المُجابة")}</strong><span dir="ltr">{session.answered_count} / {session.questions_count}</span></div>
        <progress className="cpai-progress" value={progress} max={100} aria-label={trUi("تقدم المقابلة")} />
      </section>
      <ErrorNotice message={error} />
      {busy === 'load' && <Loading />}
      {session.status === 'in_progress' && session.current_question && !session.ready_to_finish && (
        <form className="cpai-card cpai-stack" onSubmit={handleAnswer}>
          <div className="cpai-card-top">
            <h2>{trUi("السؤال ")}{session.current_question_number}{trUi(" من ")}{session.questions_count}</h2>
            <span className="cpai-score-chip" dir="auto">{session.current_question.category}</span>
          </div>
          <p className="cpai-question" dir="auto">{session.current_question.question}</p>
          <div className="cpai-field">
            <label htmlFor="interview-answer">{trUi("إجابتك")}</label>
            <textarea id="interview-answer" rows={7} dir="auto" value={answer} onChange={(event) => setAnswer(event.target.value)} placeholder={trUi("اكتب إجابتك هنا...")} maxLength={5000} required disabled={!!busy} />
            <span className="cpai-muted">{answer.length}{trUi(" / 5000 حرف")}</span>
          </div>
          <button type="submit" className="cpai-button" disabled={!!busy || !answer.trim()}>{busy === 'answer' ? trUi("جاري حفظ الإجابة...") : trUi("حفظ الإجابة والمتابعة")}</button>
        </form>
      )}
      {canFinish && (
        <form className="cpai-card cpai-stack" onSubmit={handleFinish}>
          <h2>{trUi("جاهز للتقييم")}</h2>
          <p>{trUi("أجبت عن جميع الأسئلة. اطلب تقييم إجاباتك من Gemini.")}</p>
          <ConsentField checked={consent} onChange={setConsent} disabled={!!busy}>{trUi("أوافق على إرسال أسئلتي وإجاباتي وإعدادات المقابلة إلى Google Gemini للتقييم. تجنب إدخال معلومات شخصية غير ضرورية.")}</ConsentField>
          {busy === 'finish' && <Loading>{trUi("جاري تقييم المقابلة...")}</Loading>}
          <button type="submit" className="cpai-button" disabled={!!busy || !consent}>{busy === 'finish' ? trUi("جاري التقييم...") : trUi("إنهاء المقابلة وعرض النتيجة")}</button>
        </form>
      )}
      {session.status === 'pending' && !canFinish && (
        <div className="cpai-notice">{trUi("المقابلة قيد المعالجة. حدّث الحالة لاحقاً. يمكن إعادة طلب التقييم بعد 10 دقائق إذا بقي معلقاً بعد الإجابة عن كل الأسئلة.")}</div>
      )}
      {session.status === 'failed' && <div className="cpai-card cpai-stack"><p>{trUi("تعذر إنشاء المقابلة. يمكنك بدء مقابلة جديدة.")}</p><Link className="cpai-button" to="/mock-interviews">{trUi("مقابلة جديدة")}</Link></div>}
      <button className="cpai-button cpai-secondary" type="button" onClick={refresh} disabled={!!busy}>{trUi("تحديث حالة المقابلة")}</button>
    </div>
  )
}

export default function InterviewSessionPage() {
  const { t: trUi } = useUiLocale()

  const { id } = useParams()
  return (
    <AiPage title={trUi("المقابلة التدريبية")} action={<Link className="cpai-button cpai-secondary" to="/mock-interviews/history">{trUi("سجل المقابلات")}</Link>}>
      <StudentGate>{(profile) => <SessionContent key={profile.id + ':' + id} id={id} />}</StudentGate>
    </AiPage>
  )
}
