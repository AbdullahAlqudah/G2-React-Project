import { formatUiDate } from '../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ClipboardList, Clock, ChevronLeft, ChevronRight, CheckCircle, Save } from 'lucide-react'
import { usePlacementOverviewQuery, usePlacementHistoryQuery, usePlacementAttemptQuery,
  useStartPlacementMutation, useSavePlacementAnswerMutation, useSubmitPlacementMutation } from './studentApi'
import { savedAnswer, normalizeDraft, serverOffset, remainingSeconds, formatRemaining } from './assessmentRules'
import './placement.css'
import { AiGradingPanel, RevisionSkills } from './AiGrading'

const levels = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدّم' }
const statusLabels = { started: 'قيد الحل', submitted: 'بانتظار التصحيح', graded: 'مصحّح' }
const evidenceLabels = { assessed: 'تم التقييم', pending_grading: 'بانتظار التصحيح', unverified: 'غير مقيّمة' }

function Problem({ error, retry }) {
  const { t: trUi } = useUiLocale()

  if (!error) return null
  return <div className="sl-panel sl-problem" role="alert"><p>{error.status === 403 ? trUi("لا يمكن الوصول إلى هذا التقييم.") : error.status === 404 ? trUi("التقييم غير متاح.") : error.message || trUi("تعذّر تنفيذ الطلب.")}</p>
    {Object.entries(error.errors ?? {}).map(([field, messages]) => <ul key={field}>{Array.isArray(messages) ? messages.map((message, index) => <li key={index}>{trUi(message)}</li>) : <li>{String(messages)}</li>}</ul>)}
    {retry && <button onClick={retry}>{trUi("إعادة المحاولة")}</button>}
  </div>
}

function Result({ query, children }) {
  const { t: trUi } = useUiLocale()

  if (query.isError) return <Problem error={query.error} retry={query.refetch} />
  if (!query.currentData || query.isFetching) return <div className="sl-panel sl-empty" role="status">{trUi("جارٍ التحميل…")}</div>
  return children(query.currentData)
}

const dateLabel = formatUiDate

function History({ userId }) {
  const { language, t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const query = usePlacementHistoryQuery({ userId, page })
  return <section className="sl-panel sl-assessment-history"><h2>{trUi("سجل المحاولات")}</h2>
    <Result query={query}>{({ data, meta }) => <>
      {data.length ? <ul className="sl-list">{data.map((item) => <li key={item.id}>
        <div><strong dir="auto">{item.title || trUi("اختبار تحديد المستوى")}</strong><small>{item.career_path_title || ''} · {dateLabel(item.started_at, language)}</small></div>
        <div><span className="sl-status">{trUi(statusLabels[item.status] || item.status)}</span><small>{item.percentage === null ? '—' : item.percentage + '%'}</small></div>
        <Link className="sl-button" to={'/student/placement/attempts/' + item.id}>{item.status === 'started' ? trUi("متابعة") : trUi("النتيجة")}</Link>
      </li>)}</ul> : <p className="sl-empty">{trUi("لا توجد محاولات سابقة.")}</p>}
      {meta.last_page > 1 && <nav className="sl-pager" aria-label={trUi("صفحات المحاولات")}><button disabled={page <= 1} onClick={() => setPage(page - 1)}>{trUi("السابق")}</button>
        <span>{meta.current_page} / {meta.last_page}</span><button disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}>{trUi("التالي")}</button></nav>}
    </>}</Result>
  </section>
}

export function PlacementHome({ user }) {
  const { t: trUi } = useUiLocale()

  const [pathId, setPathId] = useState(null)
  const [error, setError] = useState(null)
  const [start, { isLoading }] = useStartPlacementMutation()
  const overview = usePlacementOverviewQuery({ userId: user.id, pathId })
  const navigate = useNavigate()
  async function begin(quizId) {
    setError(null)
    try {
      const response = await start({ quizId }).unwrap()
      navigate('/student/placement/attempts/' + response.data.id)
    } catch (failure) { setError(failure) }
  }

  return <>
    <header className="sl-heading"><div><h1>{trUi("اختبار تحديد المستوى")}</h1><p>{trUi("قيّم مهاراتك المرتبطة بمسارك المهني وتعرّف على نقاط القوة والتطوير.")}</p></div></header>
    <Problem error={error} />
    <Result query={overview}>{({ data }) => <div className="sl-stack">
      <section className="sl-panel">
        <label>{trUi("المسار المهني للتقييم")}<select value={pathId ?? data.selected_path?.id ?? ''} onChange={(event) => setPathId(event.target.value || null)}>
          <option value="" disabled>{trUi("اختر المسار")}</option>{data.paths.map((path) => <option key={path.id} value={path.id}>{path.title}</option>)}
        </select></label>
        <small>{trUi("يستخدم هذا الاختيار للتقييم فقط، ولا يغيّر هدفك المهني المحفوظ.")}</small>
        {data.selected_path && <>
          <h2 className="sl-assessment-subtitle">{trUi("المهارات المطلوبة")}</h2>
          <div className="sl-skill-grid">{data.selected_path.skills.length ? data.selected_path.skills.map((skill) => <div className="sl-skill-chip" key={skill.skill_id}><strong dir="auto">{skill.name}</strong><small>{levels[skill.required_level] || skill.required_level}</small></div>) :
            <p className="sl-muted">{trUi("لم تُحدد مهارات للمسار بعد.")}</p>}</div>
        </>}
      </section>
      <section><h2>{trUi("الاختبارات المتاحة")}</h2>
        {data.quizzes.length ? <div className="sl-assessment-grid">{data.quizzes.map((quiz) => <article className="sl-panel sl-assessment-card" key={quiz.id}>
          <ClipboardList size={27} className="sl-placement-icon" /><h3 dir="auto">{quiz.title}</h3>
          {quiz.instructions && <p className="sl-quiz-instructions" dir="auto">{quiz.instructions}</p>}
          <div className="sl-assessment-details"><span>{quiz.questions_count}{trUi(" سؤال")}</span><span><Clock size={16} />{quiz.duration_minutes ? quiz.duration_minutes + trUi(" دقيقة") : trUi("بدون وقت محدد")}</span></div>
          <button className="sl-primary" disabled={isLoading || !quiz.questions_count} onClick={() => begin(quiz.id)}>{isLoading ? trUi("جارٍ التحميل…") : trUi("ابدأ أو تابع الاختبار")}</button>
        </article>)}</div> : <div className="sl-panel sl-empty">{data.selected_path ? trUi("لا توجد اختبارات منشورة لهذا المسار.") : trUi("اختر مساراً لعرض الاختبارات.")}</div>}
      </section>
    </div>}</Result>
    <History userId={user.id} />
  </>
}

function AssessmentResult({ attempt, onUpdate, onRefresh }) {
  const { t: trUi } = useUiLocale()

  const [start, { isLoading }] = useStartPlacementMutation()
  const [error, setError] = useState(null)
  const navigate = useNavigate()
  async function retake() {
    setError(null)
    try {
      const response = await start({ quizId: attempt.quiz_id }).unwrap()
      navigate('/student/placement/attempts/' + response.data.id)
    } catch (failure) { setError(failure) }
  }

  return <div className="sl-stack">
    <header className="sl-heading"><div><h1 dir="auto">{attempt.title || trUi("نتيجة التقييم")}</h1><p>{attempt.career_path_title || trUi("اختبار تحديد المستوى")}</p></div><Link to="/student/placement" className="sl-button">{trUi("جميع الاختبارات")}</Link></header>
    {!attempt.managed && <div className="sl-panel"><p>{trUi("هذه محاولة قديمة، تظهر نتيجتها الإجمالية فقط.")}</p></div>}
    <Problem error={error} />
    <section className="sl-panel sl-assessment-result">
      <div><span className="sl-status">{trUi(statusLabels[attempt.status])}</span><h2>{attempt.status === 'submitted' ? trUi("تم تسليم الاختبار") : trUi("نتيجتك")}</h2>
        <p>{attempt.status === 'submitted' ? trUi("بانتظار تقييم الإجابات الكتابية. لا توجد درجة نهائية بعد.") : trUi("يعكس التقييم نتائج الإجابات المحفوظة عند التسليم.")}</p></div>
      <div className="sl-result-score"><strong dir="ltr">{attempt.percentage === null ? '—' : attempt.percentage + '%'}</strong><small>{attempt.score === null ? trUi("قيد التقييم") : attempt.score + ' / ' + attempt.total_marks}</small></div>
    </section>
    <AiGradingPanel attempt={attempt} onUpdate={onUpdate} onRefresh={onRefresh} />
    <RevisionSkills attempt={attempt} />
    {attempt.skill_scores?.length > 0 && <section className="sl-panel"><h2>{trUi("النتيجة حسب المهارة")}</h2><div className="sl-skill-results">
      {attempt.skill_scores.map((skill) => <article className="sl-skill-result" key={skill.skill_id}>
        <div><h3 dir="auto">{skill.name || trUi("مهارة ") + skill.skill_id}</h3><small>{levels[skill.required_level] || ''} · {skill.answered_count}{trUi(" من ")}{skill.question_count}{trUi(" إجابات")}</small></div>
        <strong dir="ltr">{skill.percentage === null ? '—' : skill.percentage + '%'}</strong>
        {skill.percentage !== null && <progress aria-label={skill.name || trUi("نتيجة المهارة")} value={skill.percentage} max={100} />}
        <span className="sl-status">{evidenceLabels[skill.evidence_status] || skill.evidence_status}</span>
      </article>)}
    </div></section>}
    <div className="sl-player-actions">
      <button className="sl-primary" onClick={retake} disabled={isLoading || attempt.status === 'started'}>{isLoading ? trUi("جارٍ البدء…") : trUi("إعادة الاختبار")}</button>
      <Link className="sl-button" to="/student/placement">{trUi("سجل المحاولات")}</Link>
    </div>
  </div>
}

function ConfirmSubmit({ onClose, onConfirm, unanswered }) {
  const { t: trUi } = useUiLocale()

  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog.showModal()
    dialog.querySelector("[data-dialog-cancel]").focus()
    return () => {
      dialog.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])
  return <dialog ref={ref} className="sl-submit-dialog" aria-labelledby="placement-confirm" onKeyDown={(event) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    }
  }} onCancel={(event) => { event.preventDefault(); onClose() }}>
    <h2 id="placement-confirm">{trUi("تسليم الاختبار؟")}</h2>
    <p>{unanswered > 0 ? trUi("يوجد لديك ") + unanswered + trUi(" سؤال دون إجابة. لن تتمكن من تعديل هذه المحاولة بعد التسليم.") : trUi("لن تتمكن من تعديل الإجابات بعد التسليم.")}</p>
    <div className="sl-player-actions"><button className="sl-primary" onClick={onConfirm}>{trUi("تأكيد التسليم")}</button><button type="button" data-dialog-cancel onClick={onClose}>{trUi("متابعة الحل")}</button></div>
  </dialog>
}

export function AttemptSession({ initial, saveAnswer, submitAnswer, ResultComponent, backTo, backLabel, refreshAttempt }) {
  const { t: trUi } = useUiLocale()

  const [attempt, setAttempt] = useState(initial)
  const firstMissing = initial.questions.findIndex((question) => savedAnswer(initial, question.id) === null)
  const [index, setIndex] = useState(firstMissing < 0 ? 0 : firstMissing)
  const [draft, setDraft] = useState(() => savedAnswer(initial, initial.questions[firstMissing < 0 ? 0 : firstMissing]?.id))
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [clock, setClock] = useState(Date.now)
  const [offset, setOffset] = useState(() => serverOffset(initial.server_now))
  const autoSent = useRef(false)

  const apply = useCallback((data) => {
    setOffset(serverOffset(data.server_now))
    setAttempt(data)
  }, [])
  const remaining = remainingSeconds(attempt.deadline, offset, clock)
  const expired = attempt.expired || remaining === 0
  const question = attempt.questions[index]
  const dirty = question && normalizeDraft(draft) !== savedAnswer(attempt, question.id)

  useEffect(() => {
    if (attempt.status !== 'started') return undefined
    const timer = window.setInterval(() => setClock(Date.now()), 500)
    return () => window.clearInterval(timer)
  }, [attempt.status])

  const submitDirect = useCallback(async () => {
    setBusy(true)
    setError(null)
    try {
      const result = await submitAnswer({ attemptId: attempt.id }).unwrap()
      apply(result.data)
    } catch (failure) { setError(failure) }
    finally { setBusy(false) }
  }, [attempt.id, submitAnswer, apply])

  useEffect(() => {
    if (attempt.status === 'started' && expired && !busy && !autoSent.current) {
      autoSent.current = true
      setConfirm(false)
      void submitDirect()
    }
  }, [attempt.status, expired, busy, submitDirect])

  if (attempt.status !== 'started' || !attempt.managed) return <ResultComponent key={attempt.id} attempt={attempt} onUpdate={apply} onRefresh={refreshAttempt} />
  if (!question) return <Problem error={{ message: 'لا توجد أسئلة متاحة لهذه المحاولة.' }} />

  async function persist() {
    if (!dirty) return attempt
    const result = await saveAnswer({ attemptId: attempt.id, questionId: question.id, answer: normalizeDraft(draft) }).unwrap()
    apply(result.data)
    if (result.data.status === 'started') setDraft(savedAnswer(result.data, question.id))
    return result.data
  }

  async function saveOrNavigate(target) {
    setBusy(true)
    setError(null)
    try {
      const updated = await persist()
      if (updated.status === 'started' && target !== undefined) {
        setIndex(target)
        setDraft(savedAnswer(updated, updated.questions[target].id))
      }
    } catch (failure) { setError(failure) }
    finally { setBusy(false) }
  }

  async function confirmSubmission() {
    setConfirm(false)
    if (expired) { await submitDirect(); return }
    setBusy(true)
    setError(null)
    try {
      const updated = await persist()
      if (updated.status === 'started') {
        const result = await submitAnswer({ attemptId: updated.id }).unwrap()
        apply(result.data)
      }
    } catch (failure) { setError(failure) }
    finally { setBusy(false) }
  }

  const answered = attempt.answers.length
  const skill = attempt.required_skills.find((item) => String(item.skill_id) === String(question.skill_id))
  const types = { mcq: 'اختيار من متعدد', true_false: 'صح أو خطأ', written: 'إجابة كتابية' }
  const options = question.type === 'true_false' ? [true, false] : question.options || []
  return <div className="sl-stack">
    <Link to={backTo}>← {backLabel}</Link>
    <header className="sl-heading"><div><h1 dir="auto">{attempt.title}</h1><p>{trUi("السؤال ")}{index + 1}{trUi(" من ")}{attempt.questions.length}</p></div>
      {remaining !== null && <span className={'sl-assessment-clock' + (remaining <= 60 ? ' sl-clock-warning' : '')}><Clock size={20} /> <bdi>{formatRemaining(remaining)}</bdi></span>}
    </header>
    {attempt.instructions && <div className="sl-panel sl-quiz-instructions" dir="auto">{attempt.instructions}</div>}
    <section className="sl-panel sl-progress"><div><span>{trUi("الإجابات المحفوظة")}</span><strong>{answered} / {attempt.questions.length}</strong></div>
      <progress aria-label={trUi("الإجابات المحفوظة")} max={attempt.questions.length} value={answered} />
    </section>
    <Problem error={error} />
    {expired && <div className="sl-panel" role="status"><strong>{trUi("انتهى الوقت. يتم تسليم الإجابات المحفوظة فقط.")}</strong></div>}
    <div className="sl-assessment-session">
      <aside className="sl-panel"><h2>{trUi("الأسئلة")}</h2><div className="sl-question-nav">
        {attempt.questions.map((item, position) => <button key={item.id} disabled={busy || expired} aria-label={trUi("السؤال ") + (position + 1)}
          aria-pressed={position === index} className={savedAnswer(attempt, item.id) !== null ? 'sl-answered' : ''} onClick={() => saveOrNavigate(position)}>{position + 1}</button>)}
      </div></aside>
      <article className="sl-panel sl-question-card">
        <div className="sl-heading"><span className="sl-status">{types[question.type]}</span><small>{skill?.name || ''} · {question.marks}{trUi(" علامة")}</small></div>
        <h2 dir="auto">{question.question}</h2>
        {question.type === 'written' ? <label>{trUi("إجابتك")}<textarea rows={6} maxLength={5000} value={draft ?? ''} disabled={busy || expired} onChange={(event) => setDraft(event.target.value)} placeholder={trUi("اكتب إجابتك هنا…")} /></label> :
          <fieldset className="sl-options" disabled={busy || expired}><legend className="sl-sr-only">{trUi("اختر الإجابة")}</legend>
            {options.map((option, position) => <label className={draft === option ? 'sl-option-selected' : ''} key={position}>
              <input type="radio" name={'question-' + question.id} checked={draft === option} onChange={() => setDraft(option)} />
              <span dir="auto">{option === true ? trUi("صح") : option === false ? trUi("خطأ") : option}</span></label>)}
          </fieldset>}
        <div className="sl-player-actions"><button onClick={() => setDraft(null)} disabled={busy || expired}>{trUi("مسح الإجابة")}</button>
          <button onClick={() => saveOrNavigate()} disabled={busy || expired || !dirty}><Save size={16} />{trUi("حفظ الإجابة")}</button>
          <small role="status">{dirty ? trUi("إجابة غير محفوظة") : trUi("الإجابات محفوظة")}</small></div>
        <div className="sl-lesson-actions">
          <button disabled={busy || expired || index === 0} onClick={() => saveOrNavigate(index - 1)}><ChevronRight size={18} />{trUi("السابق")}</button>
          <button className="sl-primary" disabled={busy} onClick={() => expired ? submitDirect() : setConfirm(true)}><CheckCircle size={17} />{busy ? trUi("جارٍ الحفظ…") : trUi("تسليم الاختبار")}</button>
          <button disabled={busy || expired || index >= attempt.questions.length - 1} onClick={() => saveOrNavigate(index + 1)}>{trUi("التالي")}<ChevronLeft size={18} /></button>
        </div>
      </article>
    </div>
    {confirm && <ConfirmSubmit unanswered={attempt.questions.filter((item) => (item.id === question.id ? normalizeDraft(draft) : savedAnswer(attempt, item.id)) === null).length} onClose={() => setConfirm(false)} onConfirm={confirmSubmission} />}
  </div>
}

export function PlacementAttempt({ user }) {
  const { attemptId } = useParams()
  const invalid = !/^\d+$/.test(attemptId || '')
  const query = usePlacementAttemptQuery({ userId: user.id, attemptId }, { skip: invalid })
  const [saveAnswer] = useSavePlacementAnswerMutation()
  const [submitAnswer] = useSubmitPlacementMutation()
  if (invalid) return <Problem error={{ message: 'معرّف المحاولة غير صالح.' }} />
  return <Result query={query}>{({ data }) => <AttemptSession key={data.id} initial={data} saveAnswer={saveAnswer} submitAnswer={submitAnswer}
    ResultComponent={AssessmentResult} refreshAttempt={query.refetch} backTo="/student/placement" backLabel="العودة إلى اختبارات تحديد المستوى" />}</Result>
}
