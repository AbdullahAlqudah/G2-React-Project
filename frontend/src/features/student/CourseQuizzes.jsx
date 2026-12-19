import { uiLocale } from '../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ClipboardList, Clock, CheckCircle, XCircle } from 'lucide-react'
import { useCourseQuizzesQuery, useCourseQuizHistoryQuery, useCourseQuizAttemptQuery,
  useStartCourseQuizMutation, useSaveCourseQuizAnswerMutation, useSubmitCourseQuizMutation } from './studentApi'
import { AttemptSession } from './Placement'
import { answerText } from './quizReviewRules'
import './course-quizzes.css'
import { AiGradingPanel, RevisionSkills, WrittenFeedback } from './AiGrading'

const statuses = { started: 'قيد الحل', submitted: 'بانتظار التصحيح', graded: 'مصحّح' }

function Problem({ error, retry }) {
  const { t: trUi } = useUiLocale()

  if (!error) return null
  return <div className="sl-panel sl-problem" role="alert">
    <p>{error.status === 403 ? trUi("لا تملك صلاحية الوصول إلى هذه الدورة أو الاختبار.") :
      error.status === 404 ? trUi("الاختبار غير متاح.") : error.message || trUi("تعذّر تنفيذ الطلب.")}</p>
    {Object.entries(error.errors ?? {}).map(([field, messages]) => <ul key={field}>{(Array.isArray(messages) ? messages : [messages]).map((message, index) => <li key={index}>{String(message)}</li>)}</ul>)}
    {retry && <button onClick={retry}>{trUi("إعادة المحاولة")}</button>}
  </div>
}

function Result({ query, children }) {
  const { t: trUi } = useUiLocale()

  if (query.isError) return <Problem error={query.error} retry={query.refetch} />
  if (!query.currentData || query.isFetching) return <div className="sl-panel sl-empty" role="status">{trUi("جارٍ التحميل…")}</div>
  return children(query.currentData)
}

function Pager({ meta, setPage }) {
  const { t: trUi } = useUiLocale()

  if (meta.last_page < 2) return null
  return <nav className="sl-pager" aria-label={trUi("صفحات النتائج")}>
    <button disabled={meta.current_page <= 1} onClick={() => setPage(meta.current_page - 1)}>{trUi("السابق")}</button>
    <span>{meta.current_page} / {meta.last_page}</span>
    <button disabled={meta.current_page >= meta.last_page} onClick={() => setPage(meta.current_page + 1)}>{trUi("التالي")}</button>
  </nav>
}

function QuizHistory({ userId, courseId }) {
  const { language, t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const query = useCourseQuizHistoryQuery({ userId, courseId, page })
  return <section className="sl-panel sl-assessment-history"><h2>{trUi("سجل محاولات الاختبارات")}</h2>
    <Result query={query}>{({ data, meta }) => <>
      {data.length ? <ul className="sl-list">{data.map((item) => <li key={item.id}>
        <div><strong dir="auto">{item.title || trUi("اختبار دورة")}</strong><small>{item.course_title || ''} · {item.started_at ? new Date(item.started_at).toLocaleDateString(uiLocale(language)) : '—'}</small></div>
        <div><span className={'sl-status' + (item.passed === true ? ' sl-completed' : '')}>{item.passed === true ? trUi("ناجح") : item.passed === false ? trUi("لم يجتز") : statuses[item.status]}</span>
          <small>{item.percentage !== null ? item.percentage + '%' : '—'}</small></div>
        <Link className="sl-button" to={'/student/quizzes/attempts/' + item.id}>{item.status === 'started' ? trUi("متابعة") : trUi("النتيجة")}</Link>
      </li>)}</ul> : <p className="sl-empty">{trUi("لا توجد محاولات سابقة للدورات المتاحة لك.")}</p>}
      <Pager meta={meta} setPage={setPage} />
    </>}</Result>
  </section>
}

function QuizList({ user, courseId }) {
  const { t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const [error, setError] = useState(null)
  const [start, { isLoading }] = useStartCourseQuizMutation()
  const query = useCourseQuizzesQuery({ userId: user.id, courseId, page })
  const navigate = useNavigate()

  async function begin(quizId) {
    setError(null)
    try {
      const result = await start({ quizId }).unwrap()
      navigate('/student/quizzes/attempts/' + result.data.id)
    } catch (failure) { setError(failure) }
  }

  return <>
    <header className="sl-heading"><div><h1>{trUi("اختبارات الدورات")}</h1><p>{trUi("اختبر فهمك للدروس والدورات التي تملك صلاحية التعلّم فيها.")}</p></div>
      {courseId && <div className="sl-player-actions"><Link className="sl-button" to={'/student/courses/' + courseId}>{trUi("مشغّل الدورة")}</Link><Link className="sl-button" to="/student/quizzes">{trUi("جميع الاختبارات")}</Link></div>}
    </header>
    <Problem error={error} />
    <Result query={query}>{({ data, meta }) => <>
      {data.length ? <section className="sl-assessment-grid">{data.map((quiz) => <article className="sl-panel sl-assessment-card" key={quiz.id}>
        <ClipboardList size={27} className="sl-placement-icon" /><h3 dir="auto">{quiz.title}</h3>
        <small dir="auto">{quiz.course_title}{quiz.lesson_title ? ' · ' + quiz.lesson_title : ''}</small>
        {quiz.instructions && <p className="sl-quiz-instructions" dir="auto">{quiz.instructions}</p>}
        <div className="sl-assessment-details"><span>{quiz.questions_count}{trUi(" سؤال")}</span><span><Clock size={16} />{quiz.duration_minutes ? quiz.duration_minutes + trUi(" دقيقة") : trUi("بدون وقت محدد")}</span><span>{trUi("علامة النجاح: ")}{quiz.passing_grade}%</span></div>
        <button className="sl-primary" disabled={isLoading || !quiz.questions_count} onClick={() => begin(quiz.id)}>{isLoading ? trUi("جارٍ التحميل…") : trUi("ابدأ أو تابع الاختبار")}</button>
      </article>)}</section> : <div className="sl-panel sl-empty">{trUi("لا توجد اختبارات منشورة للدورات المتاحة حالياً.")}</div>}
      <Pager meta={meta} setPage={setPage} />
    </>}</Result>
    <QuizHistory userId={user.id} courseId={courseId} />
  </>
}

export function CourseQuizzes({ user }) {
  const [params] = useSearchParams()
  const courseId = params.get('course_id')
  if (courseId && !/^\d+$/.test(courseId)) return <Problem error={{ message: 'معرّف الدورة غير صالح.' }} />
  return <QuizList key={courseId || 'all'} user={user} courseId={courseId} />
}

function CourseQuizResult({ attempt, onUpdate, onRefresh }) {
  const { t: trUi } = useUiLocale()

  const [start, { isLoading }] = useStartCourseQuizMutation()
  const [error, setError] = useState(null)
  const navigate = useNavigate()
  const listPath = attempt.course_id ? '/student/quizzes?course_id=' + attempt.course_id : '/student/quizzes'

  async function retake() {
    setError(null)
    try {
      const result = await start({ quizId: attempt.quiz_id }).unwrap()
      navigate('/student/quizzes/attempts/' + result.data.id)
    } catch (failure) { setError(failure) }
  }

  const pending = attempt.status === 'submitted'
  return <div className="sl-stack">
    <header className="sl-heading"><div><h1 dir="auto">{attempt.title || trUi("نتيجة الاختبار")}</h1><p dir="auto">{attempt.course_title || ''}{attempt.lesson_title ? ' · ' + attempt.lesson_title : ''}</p></div>
      <Link className="sl-button" to={listPath}>{trUi("جميع الاختبارات")}</Link></header>
    <Problem error={error} />
    <section className="sl-panel sl-assessment-result">
      <div>
        <span className={'sl-status' + (attempt.passed === true ? ' sl-completed' : '')}>{pending ? trUi("بانتظار التصحيح") : attempt.passed === true ? trUi("ناجح") : attempt.passed === false ? trUi("لم يجتز") : trUi("النتيجة")}</span>
        <h2>{pending ? trUi("تم تسليم الاختبار") : attempt.passed === true ? trUi("أحسنت، اجتزت الاختبار") : attempt.passed === false ? trUi("يمكنك المحاولة مجدداً") : trUi("نتيجة المحاولة")}</h2>
        <p>{pending ? trUi("تم حفظ الإجابات الكتابية بانتظار التقييم. لا توجد نتيجة نهائية أو مفاتيح إجابة بعد.") :
          attempt.passing_grade !== null ? trUi("علامة النجاح المطلوبة: ") + attempt.passing_grade + '%' : trUi("نتيجة إجمالية محفوظة.")}</p>
      </div>
      <div className="sl-result-score"><strong dir="ltr">{attempt.percentage === null ? '—' : attempt.percentage + '%'}</strong>
        <small>{attempt.score === null ? trUi("قيد التقييم") : attempt.score + ' / ' + attempt.total_marks}</small></div>
    </section>
    <AiGradingPanel attempt={attempt} onUpdate={onUpdate} onRefresh={onRefresh} />
    <RevisionSkills attempt={attempt} />
    {!attempt.managed && <div className="sl-panel"><p>{trUi("هذه محاولة قديمة؛ تفاصيل الأسئلة غير محفوظة بالتنسيق الحالي.")}</p></div>}
    {attempt.status === 'graded' && attempt.review?.length > 0 && <section className="sl-panel"><h2>{trUi("مراجعة الإجابات")}</h2>
      <div className="sl-quiz-review">{attempt.review.map((item, index) => <article key={item.question_id} className="sl-review-item">
        <div className="sl-heading"><h3>{index + 1}. <bdi>{item.question}</bdi></h3>
          <span className={'sl-status' + (item.is_correct === true ? ' sl-completed' : item.is_correct === false ? ' sl-review-wrong' : '')}>
            {item.is_correct === true ? <><CheckCircle size={15} />{trUi("صحيحة")}</> : item.is_correct === false ? <><XCircle size={15} />{trUi("غير صحيحة")}</> : trUi("إجابة كتابية")}
          </span></div>
        <div className="sl-review-answers"><div><small>{trUi("إجابتك")}</small><strong dir="auto">{answerText(item.student_answer)}</strong></div>
          {item.type !== 'written' && <div><small>{trUi("الإجابة الصحيحة")}</small><strong dir="auto">{answerText(item.correct_answer)}</strong></div>}</div>
        <p><small>{trUi("العلامة: ")}{item.earned_marks === null ? '—' : item.earned_marks} / {item.total_marks}</small></p>
        {item.ai_feedback && <WrittenFeedback feedback={item.ai_feedback} />}
        {item.explanation && <div className="sl-review-explanation"><strong>{trUi("التوضيح")}</strong><p dir="auto">{item.explanation}</p></div>}
      </article>)}</div>
    </section>}
    <div className="sl-player-actions"><button className="sl-primary" disabled={isLoading || attempt.status === 'started'} onClick={retake}>{isLoading ? trUi("جارٍ البدء…") : trUi("إعادة الاختبار")}</button>
      <Link className="sl-button" to={listPath}>{trUi("سجل المحاولات")}</Link>
      {attempt.course_id && <Link className="sl-button" to={'/student/courses/' + attempt.course_id}>{trUi("متابعة الدورة")}</Link>}</div>
  </div>
}

export function CourseQuizAttempt({ user }) {
  const { attemptId } = useParams()
  const invalid = !/^\d+$/.test(attemptId || '')
  const query = useCourseQuizAttemptQuery({ userId: user.id, attemptId }, { skip: invalid })
  const [saveAnswer] = useSaveCourseQuizAnswerMutation()
  const [submitAnswer] = useSubmitCourseQuizMutation()
  if (invalid) return <Problem error={{ message: 'معرّف المحاولة غير صالح.' }} />
  return <Result query={query}>{({ data }) => <AttemptSession key={data.id} initial={data} saveAnswer={saveAnswer} submitAnswer={submitAnswer}
    ResultComponent={CourseQuizResult} refreshAttempt={query.refetch} backTo={data.course_id ? '/student/quizzes?course_id=' + data.course_id : '/student/quizzes'} backLabel="العودة إلى اختبارات الدورات" />}</Result>
}
