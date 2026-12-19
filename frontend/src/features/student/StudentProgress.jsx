import { formatUiDate } from '../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Award, CheckCircle, Download } from 'lucide-react'
import {
  useCourseCompletionQuery, useCompleteCourseMutation, useIssueCertificateMutation,
  useStudentCertificatesQuery, useStudentCertificateQuery, useCareerProgressQuery,
  useStudentRoadmapsQuery, useUpdateRoadmapStepMutation,
} from './studentApi'
import { downloadCertificate } from './certificatePdf'
import './student-progress.css'

const statuses = { pending: 'لم تبدأ', in_progress: 'قيد التنفيذ', completed: 'مكتملة' }
const date = (value, language) => formatUiDate(value, language, { timeZone: 'UTC' })
const errorText = (error) => error?.status === 409 ? 'تغيّرت البيانات. حدّث الصفحة وحاول مرة أخرى.' :
  error?.status === 403 ? 'لا تملك صلاحية الوصول.' :
    Object.values(error?.errors || {}).flat()[0] || error?.message || 'تعذّر الاتصال بالخادم.'

function ErrorBox({ error, retry }) {
  const { t: trUi } = useUiLocale()

  return <div className="sl-panel sl-problem" role="alert"><p>{errorText(error)}</p>{retry && <button onClick={retry}>{trUi("إعادة المحاولة")}</button>}</div>
}

function Loading() {
  const { t: trUi } = useUiLocale()

  return <div className="sl-panel sl-empty" role="status">{trUi("جارٍ التحميل…")}</div>
}

function Meter({ value, label }) {
  const { t: trUi } = useUiLocale()

  return value === null ? <p className="sl-muted">{trUi(label)}{trUi(": لا بيانات كافية")}</p> : <div className="sl-progress">
    <div><span>{trUi(label)}</span><strong dir="ltr">{value}%</strong></div>
    <progress value={value} max="100" aria-label={trUi(label)} />
  </div>
}

function Pager({ meta, change }) {
  const { t: trUi } = useUiLocale()

  return meta.last_page > 1 ? <nav className="sl-pager" aria-label={trUi("الصفحات")}>
    <button disabled={meta.current_page <= 1} onClick={() => change(meta.current_page - 1)}>{trUi("السابق")}</button>
    <span>{meta.current_page} / {meta.last_page}</span>
    <button disabled={meta.current_page >= meta.last_page} onClick={() => change(meta.current_page + 1)}>{trUi("التالي")}</button>
  </nav> : null
}

export function CourseCompletion({ courseId, userId }) {
  const { language, t: trUi } = useUiLocale()

  const query = useCourseCompletionQuery({ courseId, userId })
  const [complete, completing] = useCompleteCourseMutation()
  const [issue, issuing] = useIssueCertificateMutation()
  const [notice, setNotice] = useState(null)
  const [failure, setFailure] = useState(null)
  async function act(kind) {
    setFailure(null); setNotice(null)
    try {
      await (kind === 'complete' ? complete({ courseId }) : issue({ courseId })).unwrap()
      setNotice(kind === 'complete' ? 'تم إكمال الدورة بنجاح.' : 'تم إصدار الشهادة بنجاح.')
    } catch (error) { setFailure(error) }
  }
  if (query.isError) return <ErrorBox error={query.error} retry={query.refetch} />
  const data = query.currentData?.data
  if (!data) return <Loading />
  const busy = query.isFetching || completing.isLoading || issuing.isLoading
  return <section className="sl-panel sl-completion">
    <div><h2><CheckCircle size={19} />{trUi(" متطلبات إتمام الدورة")}</h2>
      <p>{data.lessons_completed} / {data.lessons_total}{trUi(" دروس مكتملة · ")}{data.passed_quizzes} / {data.required_quizzes}{trUi(" اختبارات مجتازة")}</p>
      {data.completed_at ? <p className="sl-status sl-completed">{trUi("مكتملة منذ ")}{date(data.completed_at, language)}</p> :
        <p className="sl-muted">{trUi("أكمل جميع الدروس واجتز الاختبارات المطلوبة.")}</p>}
    </div>
    <div className="sl-completion-actions">
      {data.certificate_code ? <Link className="sl-button sl-primary" to={'/student/certificates/' + encodeURIComponent(data.certificate_code)}>{trUi("عرض الشهادة")}</Link> :
        data.can_issue_certificate ? <button className="sl-primary" disabled={busy} onClick={() => act('issue')}><Award size={17} />{trUi(" إصدار الشهادة")}</button> :
          <button className="sl-primary" disabled={!data.can_complete || busy} onClick={() => act('complete')}>{trUi("إكمال الدورة")}</button>}
      {!data.completed_at && data.passed_quizzes < data.required_quizzes && <Link to={'/student/quizzes?course_id=' + courseId}>{trUi("الاختبارات المطلوبة")}</Link>}
    </div>
    {notice && <p role="status" className="sl-progress-notice">{notice}</p>}
    {failure && <ErrorBox error={failure} retry={query.refetch} />}
  </section>
}

function RoadmapCard({ roadmap, busy, update }) {
  const { t: trUi } = useUiLocale()

  return <article className="sl-panel sl-roadmap">
    <h2 dir="auto">{roadmap.title}</h2>
    {!roadmap.supported ? <p className="sl-muted">{trUi("صيغة خطوات المسار غير مدعومة حالياً. يلزم التنسيق مع مطوّر المسارات.")}</p> : <>
      <Meter value={roadmap.percentage} label={trUi("تقدّم المسار")} />
      <p className="sl-muted">{roadmap.steps_completed}{trUi(" من ")}{roadmap.steps_total}{trUi(" خطوات مكتملة")}</p>
      {roadmap.steps.length === 0 ? <p className="sl-empty">{trUi("لا توجد خطوات في المسار.")}</p> :
        <ol className="sl-roadmap-steps">{roadmap.steps.map((step) => <li key={step.index + ':' + step.key}>
          <div><strong dir="auto">{step.title}</strong>{step.description && <p dir="auto">{step.description}</p>}
            {step.course_id && <small>{step.can_open_course ? <Link to={'/student/courses/' + step.course_id}>{trUi("افتح الدورة")}</Link> : trUi("لم تسجّل في الدورة بعد")}</small>}
          </div>
          {step.can_update ? <select aria-label={trUi("حالة ") + step.title} disabled={busy} value={step.status}
            onChange={(event) => update(roadmap, step, event.target.value)}>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{trUi(label)}</option>)}
          </select> : <span className={'sl-status sl-' + (step.status === 'completed' ? 'completed' : 'in_progress')}>{trUi(statuses[step.status])}</span>}
        </li>)}</ol>}
    </>}
  </article>
}

export function CareerProgress({ user }) {
  const { language, t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const readiness = useCareerProgressQuery(user.id)
  const roadmaps = useStudentRoadmapsQuery({ userId: user.id, page })
  const [mutate, updateState] = useUpdateRoadmapStepMutation()
  const [notice, setNotice] = useState(null)
  const [failure, setFailure] = useState(null)
  async function update(roadmap, step, status) {
    setNotice(null); setFailure(null)
    try {
      await mutate({ id: roadmap.id, index: step.index, data: { step_key: step.key, status, expected_status: step.status } }).unwrap()
      setNotice('تم تحديث الخطوة.')
    } catch (error) { setFailure(error); if (error.status === 409) roadmaps.refetch() }
  }
  const data = readiness.currentData?.data
  const collection = roadmaps.currentData
  return <div className="sl-stack"><header className="sl-heading"><div><h1>{trUi("تقدّمي المهني")}</h1><p>{trUi("تابع المهارات التي تم تقييمها والخطوات التي أكملتها.")}</p></div><Link to="/student/placement" className="sl-button">{trUi("اختبار المستوى")}</Link></header>
    {readiness.isError ? <ErrorBox error={readiness.error} retry={readiness.refetch} /> : !data ? <Loading /> :
      <section className="sl-panel"><h2>{trUi("الجاهزية المهنية")}</h2>
        <p dir="auto">{data.career_path_title || trUi("لم يتم تحديد هدف مهني.")}</p>
        <div className="sl-progress-metrics">
          <Meter value={data.score} label={trUi("تقدير مبدئي غير معتمد")} />
          <Meter value={data.coverage_percentage} label={trUi("تغطية المهارات المطلوبة")} />
          <Meter value={data.assessment_score} label={trUi("متوسط المهارات المقاسة")} />
          <Meter value={data.roadmap_progress} label={trUi("تقدّم المسار الحالي")} />
          <Meter
  value={data.interview_score}
  label={trUi("نتيجة المقابلة الذكية")}
/>
        </div>
        <p className="sl-muted">{trUi("تم تقييم ")}{data.assessed_skills}{trUi(" من ")}{data.required_skills}{trUi(" مهارات. يعتمد تقدير الجاهزية على نتائج اختبار المستوى وتقدم الخطة التعليمية والمقابلة الذكية. لا تُحتسب النتائج غير المتوفرة كصفر. التقدير ليس ضماناً للتوظيف.")}</p>

<Link to="/mock-interviews" className="sl-button">{trUi("المقابلات الذكية")}</Link>
        {data.skills.length > 0 && <ul className="sl-list">{data.skills.map((skill) => <li key={skill.skill_id}><div><strong dir="auto">{skill.name}</strong><small>{skill.evidence_status === 'assessed' ? date(skill.assessed_at, language) : trUi("غير مقاسة")}</small></div><strong dir="ltr">{skill.percentage === null ? '—' : skill.percentage + '%'}</strong></li>)}</ul>}
      </section>}
    <h2>{trUi("مسارات التعلّم")}</h2>
    {notice && <p role="status" className="sl-progress-notice">{notice}</p>}
    {failure && <ErrorBox error={failure} retry={roadmaps.refetch} />}
    {roadmaps.isError ? <ErrorBox error={roadmaps.error} retry={roadmaps.refetch} /> : !collection ? <Loading /> :
      <>{collection.data.length === 0 ? <section className="sl-panel sl-empty">{trUi("ليست لديك مسارات محفوظة.")}</section> :
        collection.data.map((roadmap) => <RoadmapCard key={roadmap.id} roadmap={roadmap} busy={updateState.isLoading || roadmaps.isFetching} update={update} />)}
        <Pager meta={collection.meta} change={setPage} /></>}
  </div>
}

export function Certificates({ user }) {
  const { language, t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const query = useStudentCertificatesQuery({ userId: user.id, page })
  const collection = query.currentData
  return <div className="sl-stack"><header className="sl-heading"><div><h1>{trUi("شهاداتي")}</h1><p>{trUi("عرض الشهادات الصادرة للدورات المكتملة وتنزيلها.")}</p></div><Link to="/student/courses" className="sl-button">{trUi("دوراتي")}</Link></header>
    {query.isError ? <ErrorBox error={query.error} retry={query.refetch} /> : !collection ? <Loading /> : <>
      {collection.data.length === 0 ? <div className="sl-panel sl-empty">{trUi("لا توجد شهادات صادرة. أكمل دورة ثم أصدر شهادتها من مشغّل الدورة.")}</div> :
        <div className="sl-course-grid">{collection.data.map((item) => <article className="sl-panel sl-certificate-card" key={item.code}>
          <Award size={35} /><h2 dir="auto">{item.course_title}</h2><p>{trUi("تاريخ الإصدار: ")}{date(item.issued_at, language)}</p>
          <Link className="sl-button sl-primary" to={'/student/certificates/' + encodeURIComponent(item.code)}>{trUi("عرض الشهادة")}</Link>
        </article>)}</div>}
      <Pager meta={collection.meta} change={setPage} />
    </>}
  </div>
}

export function CertificateView({ user }) {
  const { language, t: trUi } = useUiLocale()

  const { code } = useParams()
  const invalid = !/^[A-Za-z0-9-]{1,100}$/.test(code || '')
  const query = useStudentCertificateQuery({ code, userId: user.id }, { skip: invalid })
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)
  const certificate = query.currentData?.data
  async function download() {
    setBusy(true); setFailure(null)
    try {
      // Recheck ownership/entitlement on the server before generating the PDF.
      const response = await query.refetch().unwrap()
      await downloadCertificate(response.data)
    } catch (error) { setFailure(error) }
    finally { setBusy(false) }
  }
  return <div className="sl-stack"><header className="sl-heading"><h1>{trUi("شهادة إتمام الدورة")}</h1><Link to="/student/certificates">{trUi("العودة إلى شهاداتي")}</Link></header>
    {invalid ? <ErrorBox error={{ message: 'رمز شهادة غير صالح.' }} /> : query.isError ? <ErrorBox error={query.error} retry={query.refetch} /> : !certificate ? <Loading /> : <>
      <article className="sl-certificate-preview"><Award size={54} /><p className="sl-certificate-brand" dir="ltr">CareerPath AI</p>
        <h2>{trUi("شهادة إتمام الدورة")}</h2><p>{trUi("تشهد المنصة بأن")}</p><h3 dir="auto">{certificate.student_name}</h3>
        <p>{trUi("قد أتم متطلبات الدورة التعليمية")}</p><h3 dir="auto">{certificate.course_title}</h3>
        <p>{trUi("الإتمام: ")}{date(certificate.completed_at, language)}{trUi(" · الإصدار: ")}{date(certificate.issued_at, language)}</p>
        <p className="sl-certificate-id" dir="ltr">{certificate.code}</p>
      </article>
      <div className="sl-completion-actions"><button className="sl-primary" disabled={busy || query.isFetching} onClick={download}><Download size={18} />{busy ? trUi("جارٍ تجهيز الملف…") : trUi("تنزيل PDF")}</button></div>
      {failure && <ErrorBox error={failure} />}
    </>}
  </div>
}
