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
  if (!error) return null
  return <div className="sl-panel sl-problem" role="alert">
    <p>{error.status === 403 ? 'لا تملك صلاحية الوصول إلى هذه الدورة أو الاختبار.' :
      error.status === 404 ? 'الاختبار غير متاح.' : error.message || 'تعذّر تنفيذ الطلب.'}</p>
    {Object.entries(error.errors ?? {}).map(([field, messages]) => <ul key={field}>{(Array.isArray(messages) ? messages : [messages]).map((message, index) => <li key={index}>{String(message)}</li>)}</ul>)}
    {retry && <button onClick={retry}>إعادة المحاولة</button>}
  </div>
}

function Result({ query, children }) {
  if (query.isError) return <Problem error={query.error} retry={query.refetch} />
  if (!query.currentData || query.isFetching) return <div className="sl-panel sl-empty" role="status">جارٍ التحميل…</div>
  return children(query.currentData)
}

function Pager({ meta, setPage }) {
  if (meta.last_page < 2) return null
  return <nav className="sl-pager" aria-label="صفحات النتائج">
    <button disabled={meta.current_page <= 1} onClick={() => setPage(meta.current_page - 1)}>السابق</button>
    <span>{meta.current_page} / {meta.last_page}</span>
    <button disabled={meta.current_page >= meta.last_page} onClick={() => setPage(meta.current_page + 1)}>التالي</button>
  </nav>
}

function QuizHistory({ userId, courseId }) {
  const [page, setPage] = useState(1)
  const query = useCourseQuizHistoryQuery({ userId, courseId, page })
  return <section className="sl-panel sl-assessment-history"><h2>سجل محاولات الاختبارات</h2>
    <Result query={query}>{({ data, meta }) => <>
      {data.length ? <ul className="sl-list">{data.map((item) => <li key={item.id}>
        <div><strong dir="auto">{item.title || 'اختبار دورة'}</strong><small>{item.course_title || ''} · {item.started_at ? new Date(item.started_at).toLocaleDateString('ar-JO') : '—'}</small></div>
        <div><span className={'sl-status' + (item.passed === true ? ' sl-completed' : '')}>{item.passed === true ? 'ناجح' : item.passed === false ? 'لم يجتز' : statuses[item.status]}</span>
          <small>{item.percentage !== null ? item.percentage + '%' : '—'}</small></div>
        <Link className="sl-button" to={'/student/quizzes/attempts/' + item.id}>{item.status === 'started' ? 'متابعة' : 'النتيجة'}</Link>
      </li>)}</ul> : <p className="sl-empty">لا توجد محاولات سابقة للدورات المتاحة لك.</p>}
      <Pager meta={meta} setPage={setPage} />
    </>}</Result>
  </section>
}

function QuizList({ user, courseId }) {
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
    <header className="sl-heading"><div><h1>اختبارات الدورات</h1><p>اختبر فهمك للدروس والدورات التي تملك صلاحية التعلّم فيها.</p></div>
      {courseId && <div className="sl-player-actions"><Link className="sl-button" to={'/student/courses/' + courseId}>مشغّل الدورة</Link><Link className="sl-button" to="/student/quizzes">جميع الاختبارات</Link></div>}
    </header>
    <Problem error={error} />
    <Result query={query}>{({ data, meta }) => <>
      {data.length ? <section className="sl-assessment-grid">{data.map((quiz) => <article className="sl-panel sl-assessment-card" key={quiz.id}>
        <ClipboardList size={27} className="sl-placement-icon" /><h3 dir="auto">{quiz.title}</h3>
        <small dir="auto">{quiz.course_title}{quiz.lesson_title ? ' · ' + quiz.lesson_title : ''}</small>
        {quiz.instructions && <p className="sl-quiz-instructions" dir="auto">{quiz.instructions}</p>}
        <div className="sl-assessment-details"><span>{quiz.questions_count} سؤال</span><span><Clock size={16} />{quiz.duration_minutes ? quiz.duration_minutes + ' دقيقة' : 'بدون وقت محدد'}</span><span>علامة النجاح: {quiz.passing_grade}%</span></div>
        <button className="sl-primary" disabled={isLoading || !quiz.questions_count} onClick={() => begin(quiz.id)}>{isLoading ? 'جارٍ التحميل…' : 'ابدأ أو تابع الاختبار'}</button>
      </article>)}</section> : <div className="sl-panel sl-empty">لا توجد اختبارات منشورة للدورات المتاحة حالياً.</div>}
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
    <header className="sl-heading"><div><h1 dir="auto">{attempt.title || 'نتيجة الاختبار'}</h1><p dir="auto">{attempt.course_title || ''}{attempt.lesson_title ? ' · ' + attempt.lesson_title : ''}</p></div>
      <Link className="sl-button" to={listPath}>جميع الاختبارات</Link></header>
    <Problem error={error} />
    <section className="sl-panel sl-assessment-result">
      <div>
        <span className={'sl-status' + (attempt.passed === true ? ' sl-completed' : '')}>{pending ? 'بانتظار التصحيح' : attempt.passed === true ? 'ناجح' : attempt.passed === false ? 'لم يجتز' : 'النتيجة'}</span>
        <h2>{pending ? 'تم تسليم الاختبار' : attempt.passed === true ? 'أحسنت، اجتزت الاختبار' : attempt.passed === false ? 'يمكنك المحاولة مجدداً' : 'نتيجة المحاولة'}</h2>
        <p>{pending ? 'تم حفظ الإجابات الكتابية بانتظار التقييم. لا توجد نتيجة نهائية أو مفاتيح إجابة بعد.' :
          attempt.passing_grade !== null ? 'علامة النجاح المطلوبة: ' + attempt.passing_grade + '%' : 'نتيجة إجمالية محفوظة.'}</p>
      </div>
      <div className="sl-result-score"><strong dir="ltr">{attempt.percentage === null ? '—' : attempt.percentage + '%'}</strong>
        <small>{attempt.score === null ? 'قيد التقييم' : attempt.score + ' / ' + attempt.total_marks}</small></div>
    </section>
    <AiGradingPanel attempt={attempt} onUpdate={onUpdate} onRefresh={onRefresh} />
    <RevisionSkills attempt={attempt} />
    {!attempt.managed && <div className="sl-panel"><p>هذه محاولة قديمة؛ تفاصيل الأسئلة غير محفوظة بالتنسيق الحالي.</p></div>}
    {attempt.status === 'graded' && attempt.review?.length > 0 && <section className="sl-panel"><h2>مراجعة الإجابات</h2>
      <div className="sl-quiz-review">{attempt.review.map((item, index) => <article key={item.question_id} className="sl-review-item">
        <div className="sl-heading"><h3>{index + 1}. <bdi>{item.question}</bdi></h3>
          <span className={'sl-status' + (item.is_correct === true ? ' sl-completed' : item.is_correct === false ? ' sl-review-wrong' : '')}>
            {item.is_correct === true ? <><CheckCircle size={15} />صحيحة</> : item.is_correct === false ? <><XCircle size={15} />غير صحيحة</> : 'إجابة كتابية'}
          </span></div>
        <div className="sl-review-answers"><div><small>إجابتك</small><strong dir="auto">{answerText(item.student_answer)}</strong></div>
          {item.type !== 'written' && <div><small>الإجابة الصحيحة</small><strong dir="auto">{answerText(item.correct_answer)}</strong></div>}</div>
        <p><small>العلامة: {item.earned_marks === null ? '—' : item.earned_marks} / {item.total_marks}</small></p>
        {item.ai_feedback && <WrittenFeedback feedback={item.ai_feedback} />}
        {item.explanation && <div className="sl-review-explanation"><strong>التوضيح</strong><p dir="auto">{item.explanation}</p></div>}
      </article>)}</div>
    </section>}
    <div className="sl-player-actions"><button className="sl-primary" disabled={isLoading || attempt.status === 'started'} onClick={retake}>{isLoading ? 'جارٍ البدء…' : 'إعادة الاختبار'}</button>
      <Link className="sl-button" to={listPath}>سجل المحاولات</Link>
      {attempt.course_id && <Link className="sl-button" to={'/student/courses/' + attempt.course_id}>متابعة الدورة</Link>}</div>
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
