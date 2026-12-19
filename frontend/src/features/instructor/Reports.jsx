import { formatUiNumber, formatUiMonth } from '../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { lazy, Suspense, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BarChart3, BookOpen, ChevronLeft, ClipboardList, CreditCard, ListVideo, Plus, Sparkles, Star, UserRound, Users, Wallet } from 'lucide-react'
import { useOptionsQuery, useReportsQuery } from './instructorApi'
import { Dialog, Empty, Field, Heading, Notice, Pager, Result, Status } from './ui'
import { dateLabel, money } from './presentation'

const DashboardCharts = lazy(() => import('./DashboardCharts'))
const EnrollmentChart = lazy(() => import('./DashboardCharts').then((module) => ({ default: module.EnrollmentChart })))

function CourseFilter({ value, change }) {
  const { t: trUi } = useUiLocale()

  const courses = useOptionsQuery('courses')
  return <Field label={trUi("الدورة")}><select value={value} onChange={(event) => change(event.target.value)}>
    <option value="">{trUi("كل الدورات")}</option>{courses.data?.data.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
  </select></Field>
}

function Recent({ title, rows, children, link, empty }) {
  const { t: trUi } = useUiLocale()

  return <section className="iw-panel iw-stack"><div className="iw-list-row"><h2>{trUi(title)}</h2><Link to={link}>{trUi("عرض الكل")}</Link></div>
    {rows.length ? rows.map(children) : <Empty>{trUi(empty)}</Empty>}
  </section>
}

function Metrics({ items }) {
  const { language, t: trUi } = useUiLocale()

  return <div className="iw-metrics">{items.map(([label, value, Icon]) =>
    <section className="iw-panel iw-stat" key={label}><p>{trUi(label)}</p><span><Icon size={19} /></span><strong><bdi>{typeof value === "number" ? formatUiNumber(value, language) : value}</bdi></strong></section>)}</div>
}

const quickLinks = [
  ['تعديل محتوى دورة', 'أضف درسًا أو ملفًا للتمرين', '/instructor/content', ListVideo],
  ['توليد اختبار', 'راجع المسودة قبل النشر', '/instructor/generate-quiz', Sparkles],
  ['أداء الطلاب', 'تابع التقدّم والنتائج', '/instructor/students', BarChart3],
]

export function Dashboard({ name }) {
  const { language, t: trUi } = useUiLocale()

  const dashboard = useReportsQuery({ name: 'dashboard' })
  const [currency, setCurrency] = useState('')
  const firstName = name?.trim().split(/\s+/)[0]
  return <>
    <Heading title={firstName ? trUi("أهلًا ") + firstName + trUi("، كيف تسير دوراتك؟") : trUi("نظرة عامة")}
      description={trUi("ملخّص دوراتك المنشورة ونشاط المتعلّمين فيها.")}>
      <Link className="iw-btn iw-primary" to="/instructor/courses/new"><Plus size={18} />{trUi(" دورة جديدة")}</Link>
    </Heading>
    <Result query={dashboard}>{({ data }) => {
      const earnings = data.total_earnings.map((item) => money(item.total, item.currency, language))
      const units = [...new Set(data.months.flatMap((item) => item.earnings.map((value) => value.currency)))]
      const displayCurrency = currency || units[0] || 'USD'
      const months = data.months.map((item) => ({
        month: formatUiMonth(item.month, language),
        earnings: Number(item.earnings.find((value) => value.currency === displayCurrency)?.total ?? 0),
        score: item.average_score === null ? null : Number(item.average_score),
        enrollments: Number(item.enrollments),
      }))
      const metrics = [
        ['الدورات المنشورة', data.published_courses, BookOpen],
        ['الطلاب', data.total_students, Users],
        ['متوسط التقييم', data.average_rating == null ? '—' : Number(data.average_rating).toFixed(1) + ' / 5', Star],
        ['إيراداتك', earnings.join(' / ') || money(0, undefined, language), Wallet],
      ]
      return <>
        <Metrics items={metrics} />
        <div className="iw-dashboard-main">
          <Suspense fallback={<Empty>{trUi("جارٍ تحميل الرسم…")}</Empty>}><EnrollmentChart months={months} /></Suspense>
          <aside className="iw-shortcuts iw-stack"><h2>{trUi("مهام سريعة")}</h2>
            {quickLinks.map(([label, hint, path, Icon]) => <Link key={path} className="iw-btn iw-quick" to={path}>
              <span><Icon size={20} /></span><div><strong>{trUi(label)}</strong><small>{trUi(hint)}</small></div><ChevronLeft size={16} />
            </Link>)}
          </aside>
        </div>
        <details className="iw-details iw-extra-reports">
          <summary>{trUi("تفاصيل الدورات ونشاط الطلاب")}</summary>
          <Metrics items={[
            ['كل الدورات', data.total_courses, BookOpen], ['المسودات', data.draft_courses, ListVideo],
            ['إجمالي التسجيلات', data.total_enrollments, Users],
          ]} />
          <Suspense fallback={<Empty>{trUi("جارٍ تحميل الرسوم…")}</Empty>}>
            <DashboardCharts {...{ months, units, displayCurrency, setCurrency }} />
          </Suspense>
          <div className="iw-columns">
          <Recent title={trUi("أحدث التسجيلات")} rows={data.recent_enrollments} link="/instructor/students" empty={trUi("لا توجد تسجيلات بعد.")}>
            {(row) => <div className="iw-list-row" key={row.id}>
              <div><Link to={'/instructor/students/' + row.id}><bdi>{row.user?.name ?? trUi("طالب")}</bdi></Link><small dir="auto">{row.course?.title}</small></div>
              <Status value={row.status} />
            </div>}
          </Recent>
          <Recent title={trUi("أحدث التقييمات")} rows={data.recent_reviews} link="/instructor/reviews" empty={trUi("لا توجد تقييمات منشورة.")}>
            {(row) => <div className="iw-list-row" key={row.id}>
              <div><strong><bdi>{row.user?.name ?? trUi("طالب")}</bdi></strong><small dir="auto">{row.comment || row.course?.title || trUi("تقييم المدرّب")}</small></div>
              <span className="iw-rating"><Star size={16} /> {row.rating}</span>
            </div>}
          </Recent>
          </div>
        </details>
      </>
    }}</Result>
  </>
}

export function Students() {
  const { t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const [course, setCourse] = useState('')
  const [search, setSearch] = useState('')
  const query = useReportsQuery({ name: 'students', params: { page, course_id: course, search } })
  return <>
    <Heading title={trUi("الطلاب")} description={trUi("تابع تقدّم الطلاب ونتائجهم في دوراتك.")} />
    <div className="iw-grid-card">
      <div className="iw-filters">
        <CourseFilter value={course} change={(value) => { setCourse(value); setPage(1) }} />
        <Field label={trUi("البحث")}><input value={search} placeholder={trUi("ابحث بالاسم")} onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></Field>
      </div>
      <Result query={query}>{(payload) => <>
        {payload.data.length === 0 ? <Empty>{trUi("لا توجد نتائج مطابقة.")}</Empty> : <div className="iw-table-wrap"><table>
          <thead><tr><th>{trUi("الطالب")}</th><th>{trUi("الدورة")}</th><th>{trUi("التقدّم")}</th><th>{trUi("آخر اختبار")}</th><th>{trUi("الحالة")}</th></tr></thead>
          <tbody>{payload.data.map((item) => <tr key={item.id}>
            <td><Link to={'/instructor/students/' + item.id}><bdi>{item.user?.name ?? trUi("طالب")}</bdi></Link></td>
            <td><bdi>{item.course.title}</bdi></td>
            <td><bdi>{item.total_lessons > 0 ? Math.round(100 * item.completed_lessons / item.total_lessons) + '%' : '—'}</bdi></td>
            <td><bdi>{item.last_quiz_score == null ? trUi("لم يقدّم") : Number(item.last_quiz_score) + '%'}</bdi></td>
            <td><Status value={item.status} /></td>
          </tr>)}</tbody>
        </table></div>}
        <Pager payload={payload} page={page} setPage={setPage} />
      </>}</Result>
    </div>
    <Notice icon={Users} title={trUi("متابعة التعلّم")}>{trUi("يمكنك مراجعة تقدّم الدروس ونتائج الاختبارات من صفحة الطالب.")}</Notice>
  </>
}

export function StudentDetail() {
  const { language, t: trUi } = useUiLocale()

  const { id } = useParams()
  const [page, setPage] = useState(1)
  const query = useReportsQuery({ name: 'students/' + id, params: { page } })
  return <Result query={query}>{({ data }) => <>
    <Link className="iw-back" to="/instructor/students"><ArrowLeft size={16} />{trUi(" الطلاب")}</Link>
    <Heading title={data.student?.name ?? trUi("طالب")} description={data.course.title}><Status value={data.enrollment.status} /></Heading>
    <section className="iw-panel iw-stack">
      <h2>{trUi("تقدّم الدروس")}</h2>
      <span>{trUi("تم إكمال ")}{data.completed_lessons}{trUi(" من ")}{data.total_lessons}</span>
      <progress value={data.completed_lessons} max={data.total_lessons || 1} aria-label={trUi("الدروس المكتملة")} />
      {data.enrollment.completed_at && <small>{trUi("اكتملت الدورة في ")}{dateLabel(data.enrollment.completed_at, language)}</small>}
      {data.lessons.map((lesson) => <div className="iw-list-row" key={lesson.id}>
        <strong dir="auto">{lesson.title}</strong><span>{lesson.completed_at ? trUi("مكتمل · ") + dateLabel(lesson.completed_at, language)
          : lesson.watched_seconds > 0 ? lesson.watched_seconds + trUi(" ثانية مشاهدة") : trUi("لم يبدأ")}</span>
      </div>)}
    </section>
    <section className="iw-panel iw-stack">
      <h2><ClipboardList size={19} />{trUi(" نتائج الاختبارات والمحاولات")}</h2>
      {!data.attempts.data.length ? <Empty>{trUi("لا توجد محاولات بعد.")}</Empty> : <div className="iw-table-wrap"><table>
        <thead><tr><th>{trUi("الاختبار")}</th><th>{trUi("الحالة")}</th><th>{trUi("الدرجة")}</th><th>{trUi("النتيجة")}</th><th>{trUi("تاريخ التسليم")}</th></tr></thead>
        <tbody>{data.attempts.data.map((attempt) => <tr key={attempt.id}>
          <td dir="auto">{attempt.quiz.title}</td><td><Status value={attempt.status} /></td>
          <td><bdi>{attempt.score == null ? '—' : Number(attempt.score) + ' / ' + Number(attempt.total_marks)}</bdi></td>
          <td>{attempt.passed == null ? '—' : attempt.passed ? trUi("ناجح") : trUi("لم يجتز")}</td><td>{dateLabel(attempt.submitted_at, language)}</td>
        </tr>)}</tbody>
      </table></div>}
      <Pager payload={data.attempts} page={page} setPage={setPage} />
    </section>
  </>}</Result>
}

export function Earnings() {
  const { language, t: trUi } = useUiLocale()

  const [params, setParams] = useState({ course_id: '', from: '', to: '', page: 1 })
  const query = useReportsQuery({ name: 'earnings', params })
  const update = (key, value) => setParams({ ...params, [key]: value, page: 1 })
  return <>
    <Heading title={trUi("الإيرادات")} description={trUi("ملخّص المدفوعات المؤكّدة لدوراتك.")} />
    <Result query={query}>{(payload) => {
      const totals = new Map()
      for (const row of payload.per_course) totals.set(row.currency, (totals.get(row.currency) ?? 0) + Number(row.total))
      return <>
        <Metrics items={[
          ['إجمالي المبيعات', [...totals].map(([code, total]) => money(total, code, language)).join(' / ') || '—', Wallet],
          ['عمليات مؤكدة', payload.data.total, CreditCard],
          ['الدورات المباعة', new Set(payload.per_course.map((item) => item.course_id)).size, BookOpen],
        ]} />
        <div className="iw-grid-card">
          <div className="iw-filters">
            <CourseFilter value={params.course_id} change={(value) => update('course_id', value)} />
            <Field label={trUi("من تاريخ")}><input type="date" value={params.from} max={params.to || undefined} onChange={(event) => update('from', event.target.value)} /></Field>
            <Field label={trUi("إلى تاريخ")}><input type="date" value={params.to} min={params.from || undefined} onChange={(event) => update('to', event.target.value)} /></Field>
          </div>
          {!payload.per_course.length ? <Empty>{trUi("لا توجد مدفوعات مؤكّدة مطابقة.")}</Empty> : <div className="iw-table-wrap"><table>
            <thead><tr><th>{trUi("الدورة")}</th><th>{trUi("عمليات الشراء")}</th><th>{trUi("السعر")}</th><th>{trUi("الإجمالي")}</th></tr></thead>
            <tbody>{payload.per_course.map((item) => <tr key={item.course_id + item.currency}><td><strong dir="auto">{item.title}</strong></td>
              <td>{item.sales_count}</td><td>{Number(item.min_price) === Number(item.max_price) ? money(item.min_price, item.currency, language) : trUi("أسعار مختلفة")}</td>
              <td>{money(item.total, item.currency, language)}</td></tr>)}</tbody>
          </table></div>}
        </div>
        {!!payload.data.data.length && <section className="iw-panel iw-stack">
          <h2>{trUi("سجلّ الإيرادات")}</h2>
          <div className="iw-table-wrap"><table>
            <thead><tr><th>{trUi("الدورة")}</th><th>{trUi("تاريخ الدفع")}</th><th>{trUi("المبلغ")}</th></tr></thead>
            <tbody>{payload.data.data.map((item) => <tr key={item.id}><td><bdi>{item.title}</bdi></td><td>{dateLabel(item.paid_at, language)}</td><td>{money(item.price, item.currency, language)}</td></tr>)}</tbody>
          </table></div>
          <Pager payload={payload.data} page={params.page} setPage={(page) => setParams({ ...params, page })} />
        </section>}
      </>
    }}</Result>
  </>
}

export function Reviews() {
  const { t: trUi } = useUiLocale()

  const [kind, setKind] = useState('course')
  const [course, setCourse] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const query = useReportsQuery({ name: 'reviews', params: { kind, course_id: kind === 'course' ? course : '', page } })
  return <>
    <Heading title={trUi("تقييمات الطلاب")} description={trUi("الآراء المنشورة على دوراتك وملفك.")}>
      <Link className="iw-btn iw-primary" to="/instructor/profile"><UserRound size={17} />{trUi(" ملفي")}</Link>
    </Heading>
    <section className="iw-grid-card">
      <div className="iw-filters">
        <Field label={trUi("نوع التقييم")}><select value={kind} onChange={(event) => { setKind(event.target.value); setPage(1) }}>
          <option value="course">{trUi("تقييمات الدورات")}</option><option value="instructor">{trUi("تقييمات المدرّب")}</option>
        </select></Field>
        {kind === 'course' && <CourseFilter value={course} change={(value) => { setCourse(value); setPage(1) }} />}
      </div>
      <Result query={query}>{({ data, average_rating }) => <>
        {!data.data.length ? <Empty>{trUi("لا توجد تقييمات منشورة مطابقة.")}</Empty> : <div className="iw-table-wrap"><table>
          <thead><tr><th>{trUi("الطالب")}</th><th>{trUi("الدورة")}</th><th>{trUi("التقييم")}</th><th>{trUi("الإجراء")}</th></tr></thead>
          <tbody>{data.data.map((review) => <tr key={review.id}>
            <td><strong dir="auto">{review.user?.name ?? trUi("طالب")}</strong></td><td><bdi>{review.course?.title ?? trUi("تقييم المدرّب")}</bdi></td>
            <td><bdi>{review.rating} / 5</bdi></td><td><button className="iw-text-button" onClick={() => setSelected(review)}>{trUi("قراءة التقييم")}</button></td>
          </tr>)}</tbody>
        </table></div>}
        <div className="iw-list-row" style={{ padding: '14px 18px' }}>
          <span className="iw-rating"><Star size={18} />{trUi(" متوسط التقييم ")}<bdi>{average_rating == null ? '—' : Number(average_rating).toFixed(1) + ' / 5'}</bdi></span>
          <Pager payload={data} page={page} setPage={setPage} />
        </div>
      </>}</Result>
    </section>
    {selected && <Dialog title={trUi("قراءة التقييم")} onClose={() => setSelected(null)}><div className="iw-stack">
      <strong dir="auto">{selected.user?.name ?? trUi("طالب")} · <bdi>{selected.rating} / 5</bdi></strong>
      <p dir="auto" className="iw-preline">{selected.comment || trUi("لا يوجد تعليق مكتوب.")}</p>
    </div></Dialog>}
  </>
}
