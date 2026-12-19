import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { canEditCourse } from '../../components/common/courseModeration.js'
import { ArrowDown, ArrowUp, Eye, FileText, Plus, Trash2, Upload } from 'lucide-react'
import { useActionMutation, useCurriculumQuery } from './instructorApi'
import { Confirm, Dialog, Empty, Field, LoadingButton, Problem, Result } from './ui'

const tags = ['Curriculum', 'Courses', 'Reports']

function Materials({ lesson, url }) {
  const { t: trUi } = useUiLocale()

  const [action, state] = useActionMutation()
  const [error, setError] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const change = (kind, asset, file) => {
    const data = new FormData()
    if (file) data.append('file', file)
    return action({ method: file ? 'POST' : 'DELETE',
      url: url + '/materials/' + kind + (asset ? '/' + asset : ''), data, tags }).unwrap()
  }

  function input(label, kind, asset, accept) {
    return <label className="iw-btn iw-file"><Upload size={15} />{trUi(label)}<input type="file" accept={accept} disabled={state.isLoading}
      onChange={async (event) => {
        const file = event.target.files[0]
        event.target.value = ''
        if (!file) return
        setError(null)
        try {
          await change(kind, asset, file)
        } catch (failure) {
          setError(failure)
        }
      }} /></label>
  }

  return <section className="iw-stack">
    <h3>{trUi("ملفات الدرس")}</h3>
    <Problem error={error} />
    {lesson.video_url && <video controls preload="metadata" src={lesson.video_url} />}
    <div className="iw-actions">
      {input(lesson.video_url ? 'استبدال الفيديو' : 'رفع فيديو', 'video', null, 'video/mp4,video/webm')}
      {lesson.video_url && <button type="button" onClick={() => setConfirm({ kind: 'video' })}>{trUi("حذف الفيديو")}</button>}
      {input('رفع PDF', 'pdf', null, '.pdf')}
      {input('إضافة مرفق', 'resource', null, '.pdf,.txt,.zip,.docx,.pptx,.xlsx,.csv,.png,.jpg,.jpeg')}
    </div>
    {state.isLoading && <span role="status">{trUi("جارٍ تعديل المرفقات…")}</span>}
    {lesson.materials?.map((item) => <div key={item.id} className="iw-list-row">
      <span>{item.url ? <a href={item.url} target="_blank" rel="noreferrer">{item.name}</a> : item.name}</span>
      <div className="iw-actions">
        {input(item.kind === 'pdf' ? 'استبدال PDF' : 'استبدال المرفق', item.kind, item.id, item.kind === 'pdf' ? '.pdf' : undefined)}
        <button type="button" aria-label={trUi("حذف ") + item.name} onClick={() => setConfirm({ kind: item.kind, id: item.id })}><Trash2 size={16} /></button>
      </div>
    </div>)}
    {confirm && <Confirm title={trUi("إزالة المرفق؟")} detail="سيُزال الملف من الدرس." danger
      onClose={() => setConfirm(null)} onConfirm={() => change(confirm.kind, confirm.id)} />}
  </section>
}

function EditContent({ mode, sections, base, onClose }) {
  const { t: trUi } = useUiLocale()

  const [action, state] = useActionMutation()
  const [error, setError] = useState(null)
  const { section, lesson, kind } = mode
  const savedLesson = sections.flatMap((item) => item.lessons).find((item) => item.id === lesson?.id)
  const lessonUrl = section ? base + '/' + section.id + '/lessons' : ''
  const url = kind === 'section' ? base + (section ? '/' + section.id : '') : lessonUrl + (lesson ? '/' + lesson.id : '')

  async function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    if (kind === 'lesson') data.is_preview = data.is_preview === 'on'
    setError(null)
    try {
      await action({ method: (kind === 'section' ? section : lesson) ? 'PUT' : 'POST', url, data, tags }).unwrap()
      onClose()
    } catch (failure) {
      setError(failure)
    }
  }

  if (kind === 'materials' && savedLesson) return <Dialog title={savedLesson.title} onClose={onClose}><Materials lesson={savedLesson} url={url} /></Dialog>

  const title = kind === 'section' ? (section ? 'تحرير القسم' : 'إضافة قسم') : lesson ? 'تحرير الدرس' : 'إضافة درس'
  return <Dialog title={trUi(title)} onClose={onClose}>
    <form className="iw-stack" onSubmit={submit}>
      <Field label={trUi("العنوان")}><input name="title" defaultValue={lesson?.title ?? (kind === 'section' ? section?.title : '')} maxLength={255} required /></Field>
      {kind === 'lesson' && <>
        {lesson && <Field label={trUi("القسم")}><select name="section_id" defaultValue={section.id}>{sections.map((item) =>
          <option key={item.id} value={item.id}>{item.title}</option>)}</select></Field>}
        <Field label={trUi("المدة بالثواني")}><input type="number" name="duration_seconds" min={0} max={604800} defaultValue={lesson?.duration_seconds ?? 0} required /></Field>
        <Field label={trUi("نص الدرس")}><textarea name="content" defaultValue={lesson?.content ?? ''} rows={7} /></Field>
        <label><input type="checkbox" name="is_preview" defaultChecked={lesson?.is_preview} />{trUi(" إتاحة الدرس للمعاينة")}</label>
      </>}
      <Problem error={error} />
      <footer className="iw-actions"><button type="button" onClick={onClose}>{trUi("إلغاء")}</button><LoadingButton pending={state.isLoading} className="iw-primary">{trUi("حفظ")}</LoadingButton></footer>
    </form>
  </Dialog>
}

function MoveButtons({ items, index, move, label, pending }) {
  const { t: trUi } = useUiLocale()

  return <div className="iw-actions iw-compact">
    <button title={trUi("تحريك للأعلى")} aria-label={trUi("تحريك ") + label + trUi(" للأعلى")} disabled={pending || index === 0} onClick={() => move(items, index, -1)}><ArrowUp size={15} /></button>
    <button title={trUi("تحريك للأسفل")} aria-label={trUi("تحريك ") + label + trUi(" للأسفل")} disabled={pending || index === items.length - 1} onClick={() => move(items, index, 1)}><ArrowDown size={15} /></button>
  </div>
}

export function Curriculum({ course, preview }) {
  const { t: trUi } = useUiLocale()

  const query = useCurriculumQuery(course.id)
  const [action, state] = useActionMutation()
  const [editor, setEditor] = useState(null)
  const [read, setRead] = useState(null)
  const [confirm, setConfirm] = useState(null)
  const [error, setError] = useState(null)
  const base = '/instructor/courses/' + course.id + '/sections'
  const canEdit = !preview && canEditCourse(course.status)

  async function reorder(url, items, index, delta) {
    const ids = items.map(({ id }) => id)
    ;[ids[index], ids[index + delta]] = [ids[index + delta], ids[index]]
    setError(null)
    try {
      await action({ url: url + '/reorder', method: 'PUT', data: { ids }, tags }).unwrap()
    } catch (failure) {
      setError(failure)
    }
  }

  return <Result query={query}>{({ data: sections }) => <>
    <div className="iw-panel iw-stack">
      <div className="iw-list-row"><h2>{trUi("محتوى الدورة")}</h2>{canEdit && <button className="iw-primary" onClick={() => setEditor({ kind: 'section' })}><Plus size={16} />{trUi(" إضافة قسم")}</button>}</div>
      <Problem error={error} />
      {!sections.length && <Empty>{trUi("لا توجد أقسام بعد.")}</Empty>}
      {sections.map((section, index) => {
        const lessonsUrl = base + '/' + section.id + '/lessons'
        return <article key={section.id} className="iw-section">
          <header className="iw-list-row"><h3>{section.title}</h3>
            {canEdit && <div className="iw-actions">
              <MoveButtons items={sections} index={index} move={(...args) => reorder(base, ...args)} label={section.title} pending={state.isLoading} />
              <button onClick={() => setEditor({ kind: 'section', section })}>{trUi("تحرير")}</button>
              <button aria-label={trUi("حذف ") + section.title} onClick={() => setConfirm({ url: base + '/' + section.id, title: section.title })}><Trash2 size={16} /></button>
            </div>}
          </header>
          {!section.lessons.length && <Empty>{trUi("لا توجد دروس في هذا القسم.")}</Empty>}
          {section.lessons.length > 0 && <div className="iw-table-wrap"><table>
            <thead><tr><th>{trUi("الدرس")}</th><th>{trUi("المدة")}</th><th>{trUi("المرفقات")}</th><th>{trUi("الإجراء")}</th></tr></thead>
            <tbody>{section.lessons.map((lesson, lessonIndex) => <tr key={lesson.id}>
              <td><button className="iw-text-button" onClick={() => setRead(lesson)}><FileText size={17} /><bdi>{lesson.title}</bdi></button></td>
              <td>{Math.floor(lesson.duration_seconds / 60)}{trUi(" دقيقة")}{lesson.duration_seconds % 60 > 0 && trUi(" و") + (lesson.duration_seconds % 60) + trUi(" ثانية")}</td>
              <td>{lesson.materials.length + Number(Boolean(lesson.video_url))}</td>
              <td><div className="iw-actions">
                <button className="iw-text-button" aria-label={trUi("معاينة ") + lesson.title} onClick={() => setRead(lesson)}><Eye size={16} /></button>
                {canEdit && <>
                  <button className="iw-text-button" onClick={() => setEditor({ kind: 'lesson', section, lesson })}>{trUi("تحرير الدرس")}</button>
                  <button className="iw-text-button" onClick={() => setEditor({ kind: 'materials', section, lesson })}>{trUi("المرفقات")}</button>
                  <MoveButtons items={section.lessons} index={lessonIndex} move={(...args) => reorder(lessonsUrl, ...args)} label={lesson.title} pending={state.isLoading} />
                  <button className="iw-text-button" aria-label={trUi("حذف ") + lesson.title} onClick={() => setConfirm({ url: lessonsUrl + '/' + lesson.id, title: lesson.title })}><Trash2 size={16} /></button>
                </>}
              </div></td>
            </tr>)}</tbody>
          </table></div>}
          {canEdit && <button className="iw-text-button" onClick={() => setEditor({ kind: 'lesson', section })}><Plus size={16} />{trUi(" إضافة درس")}</button>}
        </article>
      })}
    </div>
    {canEdit && editor && <EditContent mode={editor} sections={sections} base={base} onClose={() => setEditor(null)} />}
    {read && <Dialog title={read.title} onClose={() => setRead(null)}>
      <div className="iw-stack"><p className="iw-preline">{read.content || trUi("لا يوجد نص لهذا الدرس.")}</p>
        {read.video_url && <video controls preload="metadata" src={read.video_url} />}
        {read.materials.filter((item) => item.url).map((item) => <a key={item.id} href={item.url} target="_blank" rel="noreferrer">{item.name}</a>)}
      </div>
    </Dialog>}
    {canEdit && confirm && <Confirm title={trUi("حذف ") + confirm.title + trUi("؟")} detail="سيُزال هذا العنصر من محتوى الدورة." danger
      onClose={() => setConfirm(null)} onConfirm={() => action({ url: confirm.url, method: 'DELETE', tags }).unwrap()} />}
  </>}</Result>
}
