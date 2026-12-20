import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, Eye, FileText, Image, Info, ListVideo, Plus, Search, Send, Trash2 } from 'lucide-react'
import { useActionMutation, useCourseQuery, useCoursesQuery, useOptionsQuery } from './instructorApi'
import { Confirm, Dialog, Empty, Field, Heading, LoadingButton, Notice, Pager, Problem, Result, Status } from './ui'
import { instructorCourseAction, canEditCourse } from '../../components/common/courseModeration.js'
import { levelLabels, money, dateLabel } from './presentation'
import { Curriculum } from './Curriculum'

const coursesUrl = '/instructor/courses'

export function CourseList() {
  const { language, t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({ search: '', category: '', status: '', level: '' })
  const categories = useOptionsQuery('categories')
  const courses = useCoursesQuery({ ...filters, page }, { refetchOnMountOrArgChange: true })

  function filter(event) {
    setFilters({ ...filters, [event.target.name]: event.target.value })
    setPage(1)
  }

  return <>
    <Heading title={trUi("إدارة الدورات")} description={trUi("حرّر بيانات الدورة أو انتقل إلى محتواها.")}>
      <Link className="iw-btn iw-primary" to={coursesUrl + '/new'}><Plus size={17} />{trUi(" دورة جديدة")}</Link>
    </Heading>
    <div className="iw-grid-card">
      <div className="iw-filters">
        <label className="iw-search"><Search size={17} /><input aria-label={trUi("البحث عن دورة")} name="search" placeholder={trUi("ابحث عن دورة")} value={filters.search} onChange={filter} /></label>
        <select aria-label={trUi("التصنيف")} name="category" value={filters.category} onChange={filter}>
          <option value="">{trUi("كل التصنيفات")}</option>
          {categories.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <select aria-label={trUi("المستوى")} name="level" value={filters.level} onChange={filter}>
          <option value="">{trUi("كل المستويات")}</option>{Object.entries(levelLabels).map(([id, label]) => <option key={id} value={id}>{trUi(label)}</option>)}
        </select>
        <select aria-label={trUi("الحالة")} name="status" value={filters.status} onChange={filter}>
          <option value="">{trUi("كل الحالات")}</option><option value="draft">{trUi("مسودة")}</option><option value="published">{trUi("منشورة")}</option><option value="suspended">{trUi("موقوفة")}</option><option value="pending_approval">{trUi("Pending approval")}</option>
        </select>
      </div>
      <Result query={courses}>{(payload) => <>
        {payload.data.length === 0 ? <Empty>{trUi("لا توجد دورات مطابقة.")}</Empty> : <div className="iw-table-wrap"><table>
          <thead><tr><th>{trUi("الدورة")}</th><th>{trUi("السعر")}</th><th>{trUi("الطلاب")}</th><th>{trUi("الحالة")}</th><th>{trUi("الإجراء")}</th></tr></thead>
          <tbody>{payload.data.map((item) => <tr key={item.id}>
            <td><strong dir="auto">{item.title}</strong></td>
            <td>{item.is_free ? trUi("مجانية") : money(item.price, undefined, language)}</td>
            <td>{item.enrollments_count}</td>
            <td><Status value={item.status} /></td>
            <td><Link to={coursesUrl + '/' + item.id}>{item.status === 'draft' ? trUi("إكمال") : trUi("إدارة")}</Link></td>
          </tr>)}</tbody>
        </table></div>}
        <Pager payload={payload} page={page} setPage={setPage} />
      </>}</Result>
    </div>
    <Notice icon={Info} title={trUi("بعد التعديل")}>{trUi("تظلّ المسودة خاصة بك إلى أن تنشرها.")}</Notice>
  </>
}

function CourseForm({ course, descriptionOpen, setDescriptionOpen }) {
  const { t: trUi } = useUiLocale()

  const categories = useOptionsQuery('categories')
  const skills = useOptionsQuery('skills')
  const [action, state] = useActionMutation()
  const navigate = useNavigate()
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  const [cover, setCover] = useState(null)
  const [description, setDescription] = useState(course?.description ?? '')
  const [isFree, setIsFree] = useState(course?.is_free ?? true)
  const [selected, setSelected] = useState(() => (course?.skills ?? []).map(({ id }) => id))

  async function submit(event) {
    event.preventDefault()
    if (!description.trim()) {
      setDescriptionOpen(true)
      return
    }
    const fields = { ...Object.fromEntries(new FormData(event.currentTarget)), description }
    let data = { ...fields, price: isFree ? 0 : fields.price, is_free: isFree, skill_ids: selected }
    if (cover && !course) {
      data = new FormData()
      Object.entries({ ...fields, price: isFree ? 0 : fields.price, is_free: Number(isFree) }).forEach(([key, value]) => data.append(key, value))
      selected.forEach((id) => data.append('skill_ids[]', id))
      data.append('thumbnail', cover)
    }
    setError(null)
    setSaved(false)
    try {
      const result = await action({
        url: course ? coursesUrl + '/' + course.id : coursesUrl, method: course ? 'PUT' : 'POST', data, tags: ['Courses', 'Reports'],
      }).unwrap()
      if (!course) navigate(coursesUrl + '/' + result.data.id, { replace: true })
      setSaved(true)
    } catch (failure) {
      setError(failure)
    }
  }

  return <form className="iw-panel iw-stack iw-editor-panel" onSubmit={submit}>
    <Problem error={categories.error ?? skills.error ?? error} />
    {(categories.isError || skills.isError) && <button type="button" onClick={() => { categories.refetch(); skills.refetch() }}>{trUi("إعادة تحميل الخيارات")}</button>}
    <Field label={trUi("اسم الدورة")}><input name="title" dir="auto" defaultValue={course?.title} maxLength={255} required /></Field>
    <div className="iw-form-grid">
      <Field label={trUi("التصنيف")}><select name="category_id" defaultValue={course?.category_id ?? ''} key={categories.data ? 'ready' : 'loading'} required>
        <option value="">{trUi("اختر التصنيف")}</option>{categories.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Field>
      <Field label={trUi("المستوى")}><select name="level" defaultValue={course?.level ?? 'beginner'}>
        {Object.entries(levelLabels).map(([id, label]) => <option key={id} value={id}>{trUi(label)}</option>)}
      </select></Field>
      <Field label={trUi("سعر الدورة")} wide={isFree}><select value={isFree ? 'free' : 'paid'} onChange={(event) => setIsFree(event.target.value === 'free')}>
        <option value="free">{trUi("مجانية")}</option><option value="paid">{trUi("مدفوعة")}</option>
      </select></Field>
      {!isFree && <Field label={trUi("السعر بالدولار")}><input name="price" type="number" min="0.01" max="99999999.99" step="0.01" defaultValue={Number(course?.price) || ''} required /></Field>}
    </div>
    {course ? <Thumbnail course={course} /> :
      <label className="iw-field"><span>{trUi("صورة الغلاف")}</span>
        <span className="iw-form-file"><bdi>{cover?.name ?? trUi("اختر صورة الغلاف")}</bdi><Image size={18} />
          <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setCover(event.target.files[0] ?? null)} />
        </span>
      </label>}
    <details className="iw-details" open={selected.length > 0 || undefined}><summary>{trUi("مهارات الدورة ")}{selected.length > 0 && '(' + selected.length + ')'}</summary>
      <div className="iw-checks" role="group" aria-label={trUi("مهارات الدورة")}>
        {skills.data?.data.length === 0 && <p>{trUi("لا توجد مهارات متاحة.")}</p>}
        {skills.data?.data.map((item) => <label key={item.id}>
          <input type="checkbox" checked={selected.includes(item.id)} onChange={(event) =>
            setSelected(event.target.checked ? [...selected, item.id] : selected.filter((id) => id !== item.id))
          } /><bdi>{item.name}</bdi>
        </label>)}
      </div>
    </details>
    <div className="iw-form-actions">
      <LoadingButton pending={state.isLoading} disabled={!categories.data || !skills.data} className="iw-primary" type="submit">
        {course ? trUi("حفظ التعديلات") : trUi("حفظ ومتابعة")}
      </LoadingButton>
      <Link className="iw-btn" to={coursesUrl}>{trUi("إلغاء")}</Link>
    </div>
    {saved && <span role="status" className="iw-success">{trUi("تم حفظ التعديلات.")}</span>}
    {descriptionOpen && <Dialog title={trUi("وصف الدورة")} onClose={() => setDescriptionOpen(false)}>
      <Field label={trUi("وصف الدورة")}><textarea dir="auto" value={description} onChange={(event) => setDescription(event.target.value)} rows={5} maxLength={20000} /></Field>
      <div className="iw-form-actions"><button type="button" className="iw-primary" onClick={() => setDescriptionOpen(false)} disabled={!description.trim()}>{trUi("متابعة")}</button>
        <button type="button" onClick={() => setDescriptionOpen(false)}>{trUi("إغلاق")}</button></div>
    </Dialog>}
  </form>
}

function Thumbnail({ course }) {
  const { t: trUi } = useUiLocale()

  const [action, state] = useActionMutation()
  const [error, setError] = useState(null)

  async function upload(file) {
    if (!file || state.isLoading) return
    const data = new FormData()
    data.append('thumbnail', file)
    setError(null)
    try {
      await action({ url: coursesUrl + '/' + course.id + '/thumbnail', method: 'POST', data, tags: ['Courses'] }).unwrap()
    } catch (failure) {
      setError(failure)
    }
  }

  return <div className="iw-stack">
    <label className="iw-field" onDragOver={(event) => event.preventDefault()} onDrop={(event) => {
      event.preventDefault()
      upload(event.dataTransfer.files[0])
    }}><span>{trUi("صورة الغلاف")}</span>
      <span className="iw-form-file">
        {state.isLoading ? trUi("جارٍ رفع الصورة…") : course.thumbnail_url ? trUi("استبدال صورة الغلاف") : trUi("رفع صورة الغلاف")}
        <Image size={18} /><input type="file" accept="image/jpeg,image/png,image/webp" disabled={state.isLoading}
          onChange={(event) => { upload(event.target.files[0]); event.target.value = '' }} />
      </span>
    </label>
    <Problem error={error} />
  </div>
}

export function CourseContentIndex() {
  const { t: trUi } = useUiLocale()

  const courses = useOptionsQuery('courses')
  return <>
    <Heading title={trUi("محتوى الدورة")} description={trUi("اختر دورة لإدارة الأقسام والدروس والملفات.")} />
    <section className="iw-grid-card"><Result query={courses}>{({ data }) => data.length === 0
      ? <Empty>{trUi("ما في دورات. ")}<Link to={coursesUrl + '/new'}>{trUi("أنشئ دورة")}</Link></Empty>
      : <div className="iw-table-wrap"><table><thead><tr><th>{trUi("الدورة")}</th><th>{trUi("الإجراء")}</th></tr></thead>
        <tbody>{data.map((item) => <tr key={item.id}><td dir="auto">{item.title}</td>
          <td><Link to={coursesUrl + '/' + item.id + '?view=curriculum'}>{trUi("إدارة المحتوى")}</Link></td></tr>)}</tbody></table></div>}
    </Result></section>
  </>
}

function CourseWorkspace({ course }) {
  const { language, t: trUi } = useUiLocale()

  const [params, setParams] = useSearchParams()
  const [confirm, setConfirm] = useState(null)
  const [descriptionOpen, setDescriptionOpen] = useState(false)
  const [action] = useActionMutation()
  const navigate = useNavigate()
  const url = coursesUrl + '/' + course.id
  const tab = params.get('view')
  const locked = !canEditCourse(course.status)
  const preview = tab === 'preview' || locked
  const curriculum = tab === 'curriculum'
  const statusAction = instructorCourseAction(course.status)

  async function changeStatus() {
    await action({ url: url + (confirm === 'delete' ? '' : '/' + confirm), method: confirm === 'delete' ? 'DELETE' : 'POST',
      tags: ['Courses', 'Reports'] }).unwrap()
    if (confirm === 'delete') navigate(coursesUrl)
  }

  return <>
    <Heading title={curriculum ? trUi("محتوى الدورة") : preview ? trUi("معاينة الدورة") : trUi("تعديل الدورة")}
      description={preview || curriculum ? course.title : trUi("راجع بيانات الدورة قبل الحفظ.")}>
      <Status value={course.status} />
    </Heading>
    {['suspended', 'pending_approval'].includes(course.status) && <section className="iw-panel iw-stack" aria-label={trUi("Course moderation")}>
      <Notice icon={Info} title={trUi(course.status === 'suspended' ? 'Course suspended' : 'Pending approval')}>
        {trUi(locked ? 'Editing is locked while the administrator reviews your course.' : 'Review the suspension reason, save your corrections, then request re-approval.')}
      </Notice>
      {course.suspension_reason && <Field label={trUi("Suspension reason")}><div className="iw-readonly iw-preline" dir="auto">{course.suspension_reason}</div></Field>}
      {course.approval_rejection_reason && <Field label={trUi("Rejection reason")}><div className="iw-readonly iw-preline" dir="auto">{course.approval_rejection_reason}</div></Field>}
      {course.approval_requested_at && <Field label={trUi("Approval requested on")}><div className="iw-readonly">{dateLabel(course.approval_requested_at,language)}</div></Field>}
      <Field label={trUi("Existing student access")}><div className="iw-readonly">{trUi(course.block_existing_students ? 'Blocked' : 'Allowed')}</div></Field>
      {statusAction === 'request-approval' && <div className="iw-actions"><button className="iw-primary" onClick={() => setConfirm(statusAction)}><Send size={17}/>{trUi("Request re-approval")}</button></div>}
    </section>}
    {curriculum ? <>
      <Curriculum course={course} />
      <div className="iw-actions"><Link className="iw-btn" to={url}>{trUi("بيانات الدورة")}</Link>
        <Link className="iw-btn" to="/instructor/quizzes">{trUi("اختبارات الدورة")}</Link></div>
    </> : <div className="iw-split">
      {preview ? <section className="iw-panel iw-editor-panel iw-stack">
        <Field label={trUi("العنوان")}><div className="iw-readonly" dir="auto">{course.title}</div></Field>
        <Field label={trUi("المستوى")}><div className="iw-readonly">{trUi(levelLabels[course.level])}</div></Field>
        <Field label={trUi("الوصف")}><div className="iw-readonly iw-preline" dir="auto">{course.description}</div></Field>
        <Field label={trUi("السعر")}><div className="iw-readonly">{course.is_free ? trUi("مجانية") : money(course.price, undefined, language)}</div></Field>
        {!locked && <div className="iw-form-actions"><button className="iw-primary" onClick={() => setParams({})}>{trUi("العودة إلى التحرير")}</button></div>}
      </section> : <CourseForm course={course} {...{ descriptionOpen, setDescriptionOpen }} />}
      <aside className="iw-options">
        <h2>{trUi("خيارات إضافية")}</h2>
        {!preview && <button onClick={() => setParams({ view: 'preview' })}><Eye size={17} />{trUi("معاينة الدورة")}</button>}
        {!preview && <button onClick={() => setDescriptionOpen(true)}><FileText size={17} />{trUi("وصف الدورة")}</button>}
        <button onClick={() => setParams({ view: 'curriculum' })}><ListVideo size={17} />{trUi("محتوى الدورة")}</button>
        {statusAction && statusAction !== 'request-approval' && <button onClick={() => setConfirm(statusAction)}><Send size={17} />{statusAction === 'publish' ? trUi("نشر الدورة") : trUi("إلغاء النشر")}</button>}
        {course.status === 'draft' && <button className="iw-danger" onClick={() => setConfirm('delete')}><Trash2 size={17} />{trUi("حذف الدورة")}</button>}
        <Notice icon={BookOpen} title={trUi("النشر")}>{trUi("تظهر الدورات المنشورة في المتجر.")}</Notice>
      </aside>
    </div>}
    {preview && !curriculum && <Curriculum course={course} preview />}
    {confirm && <Confirm title={confirm === 'publish' ? trUi("نشر الدورة؟") : confirm === 'unpublish' ? trUi("إلغاء نشر الدورة؟") : confirm === 'request-approval' ? trUi("Request re-approval?") : trUi("حذف مسودة الدورة؟")}
      detail={confirm === 'publish' ? 'ستظهر الدورة في المتجر.'
        : confirm === 'unpublish' ? 'تعود الدورة إلى المسودة، ويظل الطلاب المسجّلون قادرين على الوصول إليها.'
          : confirm === 'request-approval' ? 'Only saved changes will be submitted. Editing will be locked until review is complete.'
          : 'ستُزال الدورة من قائمة دوراتك.'}
      onClose={() => setConfirm(null)} onConfirm={changeStatus} danger={confirm === 'delete'} />}
  </>
}

export function CourseEditor() {
  const { t: trUi } = useUiLocale()

  const { id } = useParams()
  const [descriptionOpen, setDescriptionOpen] = useState(false)
  const query = useCourseQuery(id, { skip: !id, refetchOnMountOrArgChange: true })
  if (!id) return <>
    <Heading title={trUi("إنشاء دورة")} description={trUi("راجع البيانات قبل الحفظ. يمكنك الرجوع دون تسجيل أي تعديل.")} />
    <div className="iw-split">
      <CourseForm key="new" {...{ descriptionOpen, setDescriptionOpen }} />
      <aside className="iw-options"><h2>{trUi("خيارات إضافية")}</h2>
        <button onClick={() => setDescriptionOpen(true)}><FileText size={17} />{trUi("وصف الدورة")}</button>
        <Link className="iw-btn" to={coursesUrl}><BookOpen size={17} />{trUi("إدارة الدورات")}</Link>
        <Notice icon={BookOpen} title={trUi("النشر")}>{trUi("بعد حفظ المسودة، يمكنك إضافة المحتوى ومعاينة الدورة.")}</Notice>
      </aside>
    </div>
  </>
  return <Result query={query}>{({ data }) => <CourseWorkspace key={data.id} course={data} />}</Result>
}
