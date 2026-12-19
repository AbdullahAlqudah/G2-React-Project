import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Check, Files, Plus, RotateCw, Sparkles, Trash2 } from 'lucide-react'
import { useActionMutation, useOptionsQuery } from './instructorApi'
import { CourseLessonFields } from './Quizzes'
import { QuestionForm, QuestionPreview } from './QuestionForm'
import { Confirm, Dialog, Empty, Field, Heading, LoadingButton, Notice, Problem } from './ui'
import { levelLabels, questionTypes } from './presentation'

export function QuizGenerator() {
  const { t: trUi } = useUiLocale()

  const courses = useOptionsQuery('courses')
  const [action, state] = useActionMutation()
  const [courseId, setCourse] = useState('')
  const [lessonId, setLesson] = useState('')
  const [count, setCount] = useState(2)
  const [difficulty, setDifficulty] = useState('intermediate')
  const [types, setTypes] = useState(['mcq'])
  const [draft, setDraft] = useState(null)
  const [title, setTitle] = useState('')
  const [edit, setEdit] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [error, setError] = useState(null)
  const navigate = useNavigate()

  async function generate({ single } = {}) {
    setError(null)
    const course = single ? draft.courseId : courseId
    const lesson = single ? draft.lessonId : lessonId
    const data = {
      lesson_id: lesson || null, count: single ? 1 : count,
      types: single ? [single.type] : types, difficulty: single?.difficulty ?? difficulty,
    }
    try {
      const result = await action({ method: 'POST', url: '/instructor/courses/' + course + '/generate-quiz', data }).unwrap()
      if (single) {
        setDraft((current) => ({ ...current, questions: current.questions.map((item) => item.key === single.key
          ? { ...result.data[0], key: item.key } : item) }))
      } else {
        setDraft({ courseId: course, lessonId: lesson, questions: result.data.map((item) => ({ ...item, key: crypto.randomUUID() })) })
        if (!title.trim()) setTitle('اختبار · ' + (courses.data?.data.find((item) => String(item.id) === course)?.title ?? 'الدورة'))
      }
    } catch (failure) {
      setError(failure)
    }
  }

  async function save(publish = false) {
    setError(null)
    try {
      const result = await action({
        method: 'POST', url: '/instructor/quizzes/generated', tags: ['Quizzes'],
        data: { title, type: 'course', course_id: draft.courseId, lesson_id: draft.lessonId || null, passing_grade: 60,
          questions: draft.questions.map(({ key: _key, ...item }) => item) },
      }).unwrap()
      const path = '/instructor/quizzes/' + result.data.id
      if (publish) {
        try {
          await action({ method: 'POST', url: path + '/publish', tags: ['Quizzes', 'Reports'] }).unwrap()
        } catch (failure) {
          navigate(path, { state: { publishError: failure } })
          return
        }
      }
      navigate(path)
    } catch (failure) {
      setError(failure)
    }
  }

  function saveQuestion(data) {
    setDraft((current) => ({ ...current,
      questions: edit.key
        ? current.questions.map((item) => item.key === edit.key ? { ...data, key: item.key } : item)
        : [...current.questions, { ...data, key: crypto.randomUUID() }],
    }))
    setEdit(null)
  }

  return <>
    {draft ? <>
      <Heading title={trUi("مراجعة الأسئلة المولّدة")} description={trUi("راجع الصياغة والإجابة الصحيحة لكل سؤال قبل الاعتماد.")}>
        <LoadingButton className="iw-primary" pending={state.isLoading} disabled={!title.trim() || !draft.questions.length}
          onClick={() => setConfirm('publish')}><Check size={17} />{trUi(" اعتماد ونشر")}</LoadingButton>
      </Heading>
      <Problem error={error} />
      <section className="iw-grid-card">
        <div className="iw-filters"><Field label={trUi("عنوان الاختبار")}><input dir="auto" value={title} onChange={(event) => setTitle(event.target.value)} maxLength={255} /></Field></div>
        {!draft.questions.length ? <Empty>{trUi("لم تبقَ أسئلة في المسودة.")}</Empty> : <div className="iw-table-wrap"><table>
          <thead><tr><th>{trUi("السؤال")}</th><th>{trUi("النوع")}</th><th>{trUi("الدرجة")}</th><th>{trUi("الإجراء")}</th></tr></thead>
          <tbody>{draft.questions.map((item) => <tr key={item.key}>
            <td><strong dir="auto">{item.question}</strong></td><td>{trUi(questionTypes[item.type])}</td><td>{item.marks}</td>
            <td><div className="iw-actions">
              <button type="button" className="iw-text-button" disabled={state.isLoading} onClick={() => setEdit(item)}>
                {item.type === 'written' ? trUi("راجع المعايير") : trUi("راجع الإجابة")}
              </button>
              <button type="button" className="iw-text-button" disabled={state.isLoading} aria-label={trUi("إعادة توليد السؤال")}
                onClick={() => generate({ single: item })}><RotateCw size={16} /></button>
              <button type="button" className="iw-text-button" disabled={state.isLoading} aria-label={trUi("حذف السؤال")}
                onClick={() => setDraft({ ...draft, questions: draft.questions.filter((value) => value.key !== item.key) })}><Trash2 size={16} /></button>
            </div></td>
          </tr>)}</tbody>
        </table></div>}
      </section>
      <Notice icon={Sparkles} title={trUi("مسودة غير منشورة")}>{trUi("يصبح الاختبار متاحًا للطلاب بعد اعتماده ونشره.")}</Notice>
      <div className="iw-actions">
        <button type="button" onClick={() => setEdit({})} disabled={state.isLoading || draft.questions.length >= 20}><Plus size={17} />{trUi(" سؤال جديد")}</button>
        <LoadingButton pending={state.isLoading} onClick={() => setConfirm('regenerate')}><RotateCw size={17} />{trUi(" إعادة التوليد")}</LoadingButton>
        <LoadingButton pending={state.isLoading} disabled={!title.trim() || !draft.questions.length} onClick={() => save()}>{trUi("حفظ مسودة")}</LoadingButton>
      </div>
    </> : <>
      <Heading title={trUi("توليد اختبار بالذكاء الاصطناعي")} description={trUi("يبني المساعد مسودة من محتوى الدورة أو الدرس المحدّد.")} />
      <div className="iw-split">
        <form className="iw-panel iw-stack iw-editor-panel" onSubmit={(event) => { event.preventDefault(); generate() }}>
          <CourseLessonFields {...{ courses, courseId, setCourse, lessonId, setLesson }} />
          <Field label={trUi("المستوى")}><select value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
            {Object.entries(levelLabels).map(([value, label]) => <option key={value} value={value}>{trUi(label)}</option>)}
          </select></Field>
          <fieldset className="iw-checks"><legend>{trUi("أنواع الأسئلة")}</legend>
            {Object.entries(questionTypes).map(([value, label]) => <label key={value}>
              <input type="checkbox" checked={types.includes(value)} onChange={(event) => setTypes(event.target.checked
                ? [...types, value] : types.filter((type) => type !== value))} />{trUi(label)}
            </label>)}
          </fieldset>
          <Field label={trUi("عدد الأسئلة")}><input type="number" min={1} max={10} value={count} onChange={(event) => setCount(Number(event.target.value))} required /></Field>
          <Problem error={error} />
          <div className="iw-form-actions">
            <LoadingButton className="iw-primary" pending={state.isLoading} disabled={!courseId || !types.length} type="submit">
              <Sparkles size={17} />{trUi(" توليد مسودة")}</LoadingButton>
            <Link className="iw-btn" to="/instructor/quizzes">{trUi("إلغاء")}</Link>
          </div>
        </form>
        <aside className="iw-options"><h2>{trUi("خيارات إضافية")}</h2>
          <Link className="iw-btn" to="/instructor/quizzes/new"><Plus size={17} />{trUi(" إنشاء اختبار يدويًا")}</Link>
          <Link className="iw-btn" to="/instructor/question-bank"><Files size={17} />{trUi(" بنك الأسئلة")}</Link>
          <Notice icon={Sparkles} title={trUi("قبل النشر")}>{trUi("راجع الأسئلة ومفاتيح الإجابة.")}</Notice>
        </aside>
      </div>
    </>}
    {confirm && <Confirm title={confirm === 'publish' ? trUi("اعتماد الاختبار ونشره؟") : trUi("إعادة توليد الأسئلة؟")}
      detail={confirm === 'publish' ? 'سيتم حفظ الاختبار وإتاحته للطلاب المؤهّلين.' : 'يستبدل التوليد الناجح قائمة الأسئلة الحالية.'}
      onClose={() => setConfirm(null)} onConfirm={() => confirm === 'publish' ? save(true) : generate()} />}
    {edit && <Dialog title={edit.key ? trUi("مراجعة السؤال") : trUi("إضافة سؤال")} onClose={() => setEdit(null)}>
      {edit.key && <div className="iw-notice"><QuestionPreview question={edit} /></div>}
      <QuestionForm question={edit} onCancel={() => setEdit(null)} onSave={saveQuestion} />
    </Dialog>}
  </>
}
