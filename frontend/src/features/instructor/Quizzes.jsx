import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Eye, Files, LockKeyhole, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useActionMutation, useBankQuery, useCurriculumQuery, useOptionsQuery, useQuizQuery, useQuizzesQuery } from './instructorApi'
import { QuestionForm, QuestionPreview } from './QuestionForm'
import { Confirm, Dialog, Empty, Field, Heading, LoadingButton, Notice, Pager, Problem, Result, Status } from './ui'
import { questionTypes } from './presentation'

const quizUrl = '/instructor/quizzes'
const bankUrl = '/instructor/question-bank'

export function QuizList() {
  const { t: trUi } = useUiLocale()

  const [params, setParams] = useSearchParams()
  const [page, setPage] = useState(1)
  const type = params.get('type') ?? ''
  const quizzes = useQuizzesQuery({ page, type })
  return <>
    <Heading title={type === 'placement' ? trUi("بنك أسئلة تحديد المستوى") : trUi("الاختبارات")} description={trUi("حدّد درجة النجاح ومحتوى كل اختبار قبل نشره.")}>
      <Link className="iw-btn iw-primary" to={quizUrl + '/new' + (type ? '?type=' + type : '')}><Plus size={17} />{trUi(" إنشاء اختبار")}</Link>
    </Heading>
    <div className="iw-grid-card">
      <div className="iw-filters"><Field label={trUi("نوع الاختبار")}><select value={type} onChange={(event) => {
        setPage(1)
        setParams(event.target.value ? { type: event.target.value } : {})
      }}>
        <option value="">{trUi("كل الاختبارات")}</option><option value="course">{trUi("اختبارات الدورات")}</option><option value="placement">{trUi("اختبارات تحديد المستوى")}</option>
      </select></Field></div>
      <Result query={quizzes}>{(payload) => <>
        {!payload.data.length && <Empty>{trUi("لا توجد اختبارات بعد.")}</Empty>}
        {payload.data.length > 0 && <div className="iw-table-wrap"><table>
          <thead><tr><th>{trUi("الاختبار")}</th><th>{trUi("الأسئلة")}</th><th>{trUi("الحالة")}</th><th>{trUi("الإجراء")}</th></tr></thead>
          <tbody>{payload.data.map((quiz) => <tr key={quiz.id}>
            <td><strong dir="auto">{quiz.title}</strong></td><td>{quiz.questions_count}</td>
            <td><Status value={quiz.is_published} /></td>
            <td><Link to={quizUrl + '/' + quiz.id}>{quiz.is_published ? trUi("عرض") : trUi("مراجعة")}</Link></td>
          </tr>)}</tbody>
        </table></div>}
        <Pager payload={payload} page={page} setPage={setPage} />
      </>}</Result>
    </div>
    <div className="iw-form-grid">
      <Link className="iw-btn iw-primary" to="/instructor/generate-quiz"><Sparkles size={17} />{trUi(" توليد اختبار بالذكاء الاصطناعي")}</Link>
      <Link className="iw-btn" to={bankUrl}><Files size={17} />{trUi(" فتح بنك الأسئلة")}</Link>
    </div>
  </>
}

export function CourseLessonFields({ courses, courseId, setCourse, lessonId, setLesson }) {
  const { t: trUi } = useUiLocale()

  const curriculum = useCurriculumQuery(courseId, { skip: !courseId })
  return <>
    <Field label={trUi("الدورة")}><select value={courseId} onChange={(event) => { setCourse(event.target.value); setLesson('') }} required>
      <option value="">{trUi("اختر دورة")}</option>{courses.data?.data.map((course) => <option value={course.id} key={course.id}>{course.title}</option>)}
    </select></Field>
    <Field label={trUi("الدرس")}><select value={lessonId} onChange={(event) => setLesson(event.target.value)} disabled={!courseId || curriculum.isLoading}>
      <option value="">{trUi("الدورة كاملة")}</option>{curriculum.data?.data.map((section) => <optgroup key={section.id} label={section.title}>
        {section.lessons.map((lesson) => <option value={lesson.id} key={lesson.id}>{lesson.title}</option>)}
      </optgroup>)}
    </select></Field>
    <div className="iw-wide"><Problem error={courses.error ?? curriculum.error} /></div>
  </>
}

function QuizSettings({ quiz, placement, onSave }) {
  const { t: trUi } = useUiLocale()

  const [action, state] = useActionMutation()
  const courses = useOptionsQuery('courses')
  const careers = useOptionsQuery('career-paths')
  const [courseId, setCourse] = useState(String(quiz?.course_id ?? ''))
  const [lessonId, setLesson] = useState(String(quiz?.lesson_id ?? ''))
  const [type, setType] = useState(quiz?.type ?? (placement ? 'placement' : 'course'))
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    const data = type === 'course' ? { ...fields, type, course_id: courseId, lesson_id: lessonId || null } : { ...fields, type }
    setError(null)
    setSaved(false)
    try {
      const result = await action({
        url: quiz ? quizUrl + '/' + quiz.id : quizUrl, method: quiz ? 'PUT' : 'POST', data, tags: ['Quizzes', 'Reports'],
      }).unwrap()
      setSaved(true)
      onSave?.(result.data)
    } catch (failure) {
      setError(failure)
    }
  }

  return <form className="iw-panel iw-stack iw-editor-panel" onSubmit={submit}>
    <h2>{trUi("إعدادات الاختبار")}</h2>
    <div className="iw-form-grid">
      <Field label={trUi("عنوان الاختبار")} wide><input name="title" defaultValue={quiz?.title} maxLength={255} required disabled={quiz?.is_published} /></Field>
      <Field label={trUi("التعليمات")} wide><textarea name="instructions" defaultValue={quiz?.instructions} rows={4} disabled={quiz?.is_published} /></Field>
      <Field label={trUi("المدة بالدقائق")}><input type="number" name="duration_minutes" min="1" max="1440" defaultValue={quiz?.duration_minutes ?? ''} disabled={quiz?.is_published} /></Field>
      <Field label={trUi("علامة النجاح (%)")}><input type="number" name="passing_grade" min="0" max="100" step="0.01" defaultValue={quiz?.passing_grade ?? 60} required disabled={quiz?.is_published} /></Field>
      <Field label={trUi("نوع الاختبار")}><select value={type} onChange={(event) => setType(event.target.value)} disabled={quiz?.is_published}>
        <option value="course">{trUi("اختبار دورة")}</option><option value="placement">{trUi("اختبار تحديد المستوى")}</option>
      </select></Field>
      {type === 'course' ? <CourseLessonFields {...{ courses, courseId, setCourse, lessonId, setLesson }} /> :
        <Field label={trUi("المسار المهني")}><select name="career_path_id" defaultValue={quiz?.career_path_id ?? ''} required key={careers.data ? 'ready' : 'loading'} disabled={quiz?.is_published}>
          <option value="">{trUi("اختر مسارًا")}</option>{careers.data?.data.map((path) => <option value={path.id} key={path.id}>{path.title}</option>)}
        </select></Field>}
    </div>
    <Problem error={error ?? (type === 'placement' ? careers.error : null)} />
    <div className="iw-form-actions"><LoadingButton className="iw-primary" pending={state.isLoading} type="submit" disabled={quiz?.is_published}>
      {quiz ? trUi("حفظ التعديلات") : trUi("حفظ ومراجعة الأسئلة")}
    </LoadingButton><Link className="iw-btn" to={quizUrl}>{trUi("إلغاء")}</Link></div>
    {saved && <span className="iw-success" role="status">{trUi("تم حفظ الإعدادات.")}</span>}
  </form>
}

function ImportQuestion({ quiz, onClose }) {
  const { t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const bank = useBankQuery({ page })
  const [action, state] = useActionMutation()
  const [error, setError] = useState(null)

  async function add(id) {
    setError(null)
    try {
      await action({ method: 'POST', url: quizUrl + '/' + quiz.id + '/questions/import',
        data: { question_id: id }, tags: ['Quizzes'] }).unwrap()
      onClose()
    } catch (failure) {
      setError(failure)
    }
  }

  return <Dialog title={trUi("اختيار من بنك الأسئلة")} onClose={onClose}>
    <Problem error={error} /><Result query={bank}>{(payload) => <>
      {payload.data.length === 0 && <Empty>{trUi("لا توجد أسئلة في البنك بعد.")}</Empty>}
      {payload.data.map((question) => <div className="iw-list-row" key={question.id}>
        <span>{question.question}</span><LoadingButton pending={state.isLoading} onClick={() => add(question.id)}>{trUi("إضافة")}</LoadingButton>
      </div>)}
      <Pager payload={payload} page={page} setPage={setPage} />
    </>}</Result>
  </Dialog>
}

function QuestionTable({ items, onEdit, onDelete, editable }) {
  const { t: trUi } = useUiLocale()

  const [preview, setPreview] = useState(null)
  return <>
    {!items.length ? <Empty>{trUi("لا توجد أسئلة بعد.")}</Empty> : <div className="iw-table-wrap"><table>
      <thead><tr><th>{trUi("السؤال")}</th><th>{trUi("النوع")}</th><th>{trUi("الدرجة")}</th><th>{trUi("الإجراء")}</th></tr></thead>
      <tbody>{items.map((question) => <tr key={question.id}>
        <td>{question.question}</td><td>{trUi(questionTypes[question.type])}</td><td>{Number(question.marks)}</td>
        <td><div className="iw-actions iw-compact">
          <button onClick={() => setPreview(question)} aria-label={trUi("معاينة ") + question.question}><Eye size={16} /></button>
          {editable && <><button onClick={() => onEdit(question)}>{trUi("تحرير")}</button>
            <button aria-label={trUi("حذف ") + question.question} onClick={() => onDelete(question)}><Trash2 size={16} /></button></>}
        </div></td>
      </tr>)}</tbody>
    </table></div>}
    {preview && <Dialog title={trUi("معاينة السؤال")} onClose={() => setPreview(null)}><QuestionPreview question={preview} /></Dialog>}
  </>
}

function QuestionEditor({ question, endpoint, tags, onClose, requireSkill }) {
  const { t: trUi } = useUiLocale()

  const [action, state] = useActionMutation()
  const [error, setError] = useState(null)
  async function save(data) {
    setError(null)
    try {
      await action({ method: question.id ? 'PUT' : 'POST', url: endpoint + (question.id ? '/' + question.id : ''), data, tags }).unwrap()
      onClose()
    } catch (failure) {
      setError(failure)
    }
  }

  return <Dialog title={question.id ? trUi("تحرير السؤال") : trUi("سؤال جديد")} onClose={onClose}>
    <QuestionForm question={question} onSave={save} onCancel={onClose} pending={state.isLoading} error={error} requireSkill={requireSkill} />
  </Dialog>
}

function QuizWorkspace({ quiz }) {
  const { t: trUi } = useUiLocale()

  const [action] = useActionMutation()
  const [editor, setEditor] = useState(null)
  const [remove, setRemove] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [isPreview, setPreview] = useState(false)
  const [importing, setImport] = useState(false)
  const navigate = useNavigate()
  const { state: navigationState } = useLocation()
  const url = quizUrl + '/' + quiz.id
  const questions = quiz.questions ?? []

  async function changeQuiz() {
    await action({ url: url + (confirm === 'delete' ? '' : '/' + confirm), method: confirm === 'delete' ? 'DELETE' : 'POST',
      tags: ['Quizzes', 'Reports'] }).unwrap()
    if (confirm === 'delete') navigate(quizUrl)
  }

  return <>
    <Link className="iw-back" to={quizUrl}><ArrowLeft size={16} />{trUi(" الاختبارات")}</Link>
    <Heading title={quiz.title}><Status value={quiz.is_published} />
      <button onClick={() => setPreview(true)}><Eye size={16} />{trUi(" معاينة الاختبار")}</button>
      <button className="iw-primary" onClick={() => setConfirm(quiz.is_published ? 'unpublish' : 'publish')}>
        {quiz.is_published ? trUi("إلغاء النشر") : trUi("نشر الاختبار")}
      </button>
    </Heading>
    {!quiz.is_published && navigationState?.publishError && <Problem error={navigationState.publishError} />}
    {!quiz.is_published && <QuizSettings quiz={quiz} />}
    <section className="iw-panel iw-stack">
      <div className="iw-list-row"><h2>{trUi("الأسئلة ")}<small>· {Number(quiz.total_marks ?? 0)}{trUi(" درجة")}</small></h2>
        {!quiz.is_published && <div className="iw-actions">
          <button onClick={() => setImport(true)}>{trUi("اختيار من بنك الأسئلة")}</button>
          <button className="iw-primary" onClick={() => setEditor({})}><Plus size={16} />{trUi(" إضافة سؤال")}</button>
        </div>}
      </div>
      <QuestionTable items={questions} onEdit={setEditor} onDelete={setRemove} editable={!quiz.is_published} />
    </section>
    {!quiz.is_published && <button className="iw-danger iw-self-start" onClick={() => setConfirm('delete')}>{trUi("حذف الاختبار")}</button>}
    {editor && <QuestionEditor question={editor} onClose={() => setEditor(null)} endpoint={url + '/questions'} tags={['Quizzes']} requireSkill={quiz.type === 'placement'} />}
    {importing && <ImportQuestion quiz={quiz} onClose={() => setImport(false)} />}
    {remove && <Confirm title={trUi("حذف السؤال؟")} detail={remove.question} danger onClose={() => setRemove(null)}
      onConfirm={() => action({ url: url + '/questions/' + remove.id, method: 'DELETE', tags: ['Quizzes'] }).unwrap()} />}
    {confirm && <Confirm title={confirm === 'delete' ? trUi("حذف الاختبار؟") : confirm === 'publish' ? trUi("نشر الاختبار؟") : trUi("إلغاء نشر الاختبار؟")}
      detail={confirm === 'publish' ? 'يمكن للطلاب المؤهّلين بدء هذا الاختبار.' : confirm === 'unpublish' ? 'لن يقبل الاختبار محاولات جديدة.' : 'ستُزال مسودة الاختبار وأسئلتها.'}
      danger={confirm === 'delete'} onClose={() => setConfirm(null)} onConfirm={changeQuiz} />}
    {isPreview && <Dialog title={trUi("معاينة الاختبار")} onClose={() => setPreview(false)}>
      <div className="iw-stack"><p>{quiz.instructions || quiz.title}</p><span>{trUi("علامة النجاح ")}{Number(quiz.passing_grade)}% · {Number(quiz.total_marks ?? 0)}{trUi(" درجة")}</span>
        {questions.map((question) => <article key={question.id} className="iw-section"><QuestionPreview question={question} showAnswer={false} /></article>)}
      </div>
    </Dialog>}
  </>
}

export function QuizEditor() {
  const { t: trUi } = useUiLocale()

  const { id } = useParams()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const query = useQuizQuery(id, { skip: !id })
  return id ? <Result query={query}>{({ data }) => <QuizWorkspace key={data.id} quiz={data} />}</Result> : <>
    <Heading title={trUi("اختبار جديد")} description={trUi("راجع البيانات قبل الحفظ، ثم راجع الأسئلة قبل النشر.")} />
    <div className="iw-split">
      <QuizSettings placement={params.get('type') === 'placement'} onSave={(quiz) => navigate(quizUrl + '/' + quiz.id, { replace: true })} />
      <aside className="iw-options"><h2>{trUi("خيارات إضافية")}</h2>
        <Link className="iw-btn" to={bankUrl}><Files size={17} />{trUi(" بنك الأسئلة")}</Link>
        <Link className="iw-btn" to="/instructor/generate-quiz"><Sparkles size={17} />{trUi(" توليد الأسئلة")}</Link>
      </aside>
    </div>
  </>
}

export function QuestionBank() {
  const { t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [skill, setSkill] = useState('')
  const [editor, setEditor] = useState(null)
  const [remove, setRemove] = useState(null)
  const bank = useBankQuery({ search, skill_id: skill, page })
  const skills = useOptionsQuery('skills')
  const [action] = useActionMutation()
  return <>
    <Heading title={trUi("بنك الأسئلة")} description={trUi("أسئلة اختبارات الدورات وتحديد المستوى، مصنّفة حسب المهارة.")}>
      <Link className="iw-btn" to={quizUrl + '?type=placement'}>{trUi("اختبارات تحديد المستوى")}</Link>
      <button className="iw-primary" onClick={() => setEditor({})}><Plus size={16} />{trUi(" إضافة سؤال")}</button>
    </Heading>
    <section className="iw-grid-card">
      <div className="iw-filters">
        <input aria-label={trUi("ابحث في الأسئلة")} placeholder={trUi("ابحث في الأسئلة")} value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
        <select aria-label={trUi("تصفية حسب المهارة")} value={skill} onChange={(event) => { setSkill(event.target.value); setPage(1) }}>
          <option value="">{trUi("كل المهارات")}</option>{skills.data?.data.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </div>
      <Result query={bank}>{(payload) => <>
        <QuestionTable items={payload.data} onEdit={setEditor} onDelete={setRemove} editable />
        <Pager payload={payload} page={page} setPage={setPage} />
      </>}</Result>
    </section>
    <Notice icon={LockKeyhole} title={trUi("مفاتيح الإجابات")}>{trUi("تُعرض للمدرّب وتُستخدم للتصحيح بعد التسليم.")}</Notice>
    {editor && <QuestionEditor question={editor} endpoint={bankUrl} tags={['QuestionBank']} onClose={() => setEditor(null)} />}
    {remove && <Confirm title={trUi("حذف السؤال من البنك؟")} detail={remove.question} danger onClose={() => setRemove(null)}
      onConfirm={() => action({ url: bankUrl + '/' + remove.id, method: 'DELETE', tags: ['QuestionBank'] }).unwrap()} />}
  </>
}
