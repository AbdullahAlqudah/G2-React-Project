import { lazy, Suspense, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BarChart3, BookOpen, ChevronLeft, ClipboardList, CreditCard, ListVideo, Plus, Sparkles, Star, UserRound, Users, Wallet } from 'lucide-react'
import { useOptionsQuery, useReportsQuery } from './instructorApi'
import { Dialog, Empty, Field, Heading, Notice, Pager, Result, Status } from './ui'
import { dateLabel, money } from './presentation'

const DashboardCharts = lazy(() => import('./DashboardCharts'))
const EnrollmentChart = lazy(() => import('./DashboardCharts').then((module) => ({ default: module.EnrollmentChart })))

function CourseFilter({ value, change }) {
  const courses = useOptionsQuery('courses')
  return <Field label="الدورة"><select value={value} onChange={(event) => change(event.target.value)}>
    <option value="">كل الدورات</option>{courses.data?.data.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
  </select></Field>
}

function Recent({ title, rows, children, link, empty }) {
  return <section className="iw-panel iw-stack"><div className="iw-list-row"><h2>{title}</h2><Link to={link}>عرض الكل</Link></div>
    {rows.length ? rows.map(children) : <Empty>{empty}</Empty>}
  </section>
}

function Metrics({ items }) {
  return <div className="iw-metrics">{items.map(([label, value, Icon]) =>
    <section className="iw-panel iw-stat" key={label}><p>{label}</p><span><Icon size={19} /></span><strong><bdi>{value}</bdi></strong></section>)}</div>
}

const quickLinks = [
  ['تعديل محتوى دورة', 'أضف درسًا أو ملفًا للتمرين', '/instructor/content', ListVideo],
  ['توليد اختبار', 'راجع المسودة قبل النشر', '/instructor/generate-quiz', Sparkles],
  ['أداء الطلاب', 'تابع التقدّم والنتائج', '/instructor/students', BarChart3],
]

export function Dashboard({ name }) {
  const dashboard = useReportsQuery({ name: 'dashboard' })
  const [currency, setCurrency] = useState('')
  const firstName = name?.trim().split(/\s+/)[0]
  return <>
    <Heading title={firstName ? 'أهلًا ' + firstName + '، كيف تسير دوراتك؟' : 'نظرة عامة'}
      description="ملخّص دوراتك المنشورة ونشاط المتعلّمين فيها.">
      <Link className="iw-btn iw-primary" to="/instructor/courses/new"><Plus size={18} /> دورة جديدة</Link>
    </Heading>
    <Result query={dashboard}>{({ data }) => {
      const earnings = data.total_earnings.map((item) => money(item.total, item.currency))
      const units = [...new Set(data.months.flatMap((item) => item.earnings.map((value) => value.currency)))]
      const displayCurrency = currency || units[0] || 'USD'
      const months = data.months.map((item) => ({
        month: new Date(item.month + '-15T00:00:00').toLocaleDateString('ar-JO', { month: 'short' }),
        earnings: Number(item.earnings.find((value) => value.currency === displayCurrency)?.total ?? 0),
        score: item.average_score === null ? null : Number(item.average_score),
        enrollments: Number(item.enrollments),
      }))
      const metrics = [
        ['الدورات المنشورة', data.published_courses, BookOpen],
        ['الطلاب', data.total_students, Users],
        ['متوسط التقييم', data.average_rating == null ? '—' : Number(data.average_rating).toFixed(1) + ' / 5', Star],
        ['إيراداتك', earnings.join(' / ') || money(0), Wallet],
      ]
      return <>
        <Metrics items={metrics} />
        <div className="iw-dashboard-main">
          <Suspense fallback={<Empty>جارٍ تحميل الرسم…</Empty>}><EnrollmentChart months={months} /></Suspense>
          <aside className="iw-shortcuts iw-stack"><h2>مهام سريعة</h2>
            {quickLinks.map(([label, hint, path, Icon]) => <Link key={path} className="iw-btn iw-quick" to={path}>
              <span><Icon size={20} /></span><div><strong>{label}</strong><small>{hint}</small></div><ChevronLeft size={16} />
            </Link>)}
          </aside>
        </div>
        <details className="iw-details iw-extra-reports">
          <summary>تفاصيل الدورات ونشاط الطلاب</summary>
          <Metrics items={[
            ['كل الدورات', data.total_courses, BookOpen], ['المسودات', data.draft_courses, ListVideo],
            ['إجمالي التسجيلات', data.total_enrollments, Users],
          ]} />
          <Suspense fallback={<Empty>جارٍ تحميل الرسوم…</Empty>}>
            <DashboardCharts {...{ months, units, displayCurrency, setCurrency }} />
          </Suspense>
          <div className="iw-columns">
          <Recent title="أحدث التسجيلات" rows={data.recent_enrollments} link="/instructor/students" empty="لا توجد تسجيلات بعد.">
            {(row) => <div className="iw-list-row" key={row.id}>
              <div><Link to={'/instructor/students/' + row.id}><bdi>{row.user?.name ?? 'طالب'}</bdi></Link><small dir="auto">{row.course?.title}</small></div>
              <Status value={row.status} />
            </div>}
          </Recent>
          <Recent title="أحدث التقييمات" rows={data.recent_reviews} link="/instructor/reviews" empty="لا توجد تقييمات منشورة.">
            {(row) => <div className="iw-list-row" key={row.id}>
              <div><strong><bdi>{row.user?.name ?? 'طالب'}</bdi></strong><small dir="auto">{row.comment || row.course?.title || 'تقييم المدرّب'}</small></div>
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
  const [page, setPage] = useState(1)
  const [course, setCourse] = useState('')
  const [search, setSearch] = useState('')
  const query = useReportsQuery({ name: 'students', params: { page, course_id: course, search } })
  return <>
    <Heading title="الطلاب" description="تابع تقدّم الطلاب ونتائجهم في دوراتك." />
    <div className="iw-grid-card">
      <div className="iw-filters">
        <CourseFilter value={course} change={(value) => { setCourse(value); setPage(1) }} />
        <Field label="البحث"><input value={search} placeholder="ابحث بالاسم" onChange={(event) => { setSearch(event.target.value); setPage(1) }} /></Field>
      </div>
      <Result query={query}>{(payload) => <>
        {payload.data.length === 0 ? <Empty>لا توجد نتائج مطابقة.</Empty> : <div className="iw-table-wrap"><table>
          <thead><tr><th>الطالب</th><th>الدورة</th><th>التقدّم</th><th>آخر اختبار</th><th>الحالة</th></tr></thead>
          <tbody>{payload.data.map((item) => <tr key={item.id}>
            <td><Link to={'/instructor/students/' + item.id}><bdi>{item.user?.name ?? 'طالب'}</bdi></Link></td>
            <td><bdi>{item.course.title}</bdi></td>
            <td><bdi>{item.total_lessons > 0 ? Math.round(100 * item.completed_lessons / item.total_lessons) + '%' : '—'}</bdi></td>
            <td><bdi>{item.last_quiz_score == null ? 'لم يقدّم' : Number(item.last_quiz_score) + '%'}</bdi></td>
            <td><Status value={item.status} /></td>
          </tr>)}</tbody>
        </table></div>}
        <Pager payload={payload} page={page} setPage={setPage} />
      </>}</Result>
    </div>
    <Notice icon={Users} title="متابعة التعلّم">يمكنك مراجعة تقدّم الدروس ونتائج الاختبارات من صفحة الطالب.</Notice>
  </>
}

export function StudentDetail() {
  const { id } = useParams()
  const [page, setPage] = useState(1)
  const query = useReportsQuery({ name: 'students/' + id, params: { page } })
  return <Result query={query}>{({ data }) => <>
    <Link className="iw-back" to="/instructor/students"><ArrowLeft size={16} /> الطلاب</Link>
    <Heading title={data.student?.name ?? 'طالب'} description={data.course.title}><Status value={data.enrollment.status} /></Heading>
    <section className="iw-panel iw-stack">
      <h2>تقدّم الدروس</h2>
      <span>تم إكمال {data.completed_lessons} من {data.total_lessons}</span>
      <progress value={data.completed_lessons} max={data.total_lessons || 1} aria-label="الدروس المكتملة" />
      {data.enrollment.completed_at && <small>اكتملت الدورة في {dateLabel(data.enrollment.completed_at)}</small>}
      {data.lessons.map((lesson) => <div className="iw-list-row" key={lesson.id}>
        <strong dir="auto">{lesson.title}</strong><span>{lesson.completed_at ? 'مكتمل · ' + dateLabel(lesson.completed_at)
          : lesson.watched_seconds > 0 ? lesson.watched_seconds + ' ثانية مشاهدة' : 'لم يبدأ'}</span>
      </div>)}
    </section>
    <section className="iw-panel iw-stack">
      <h2><ClipboardList size={19} /> نتائج الاختبارات والمحاولات</h2>
      {!data.attempts.data.length ? <Empty>لا توجد محاولات بعد.</Empty> : <div className="iw-table-wrap"><table>
        <thead><tr><th>الاختبار</th><th>الحالة</th><th>الدرجة</th><th>النتيجة</th><th>تاريخ التسليم</th></tr></thead>
        <tbody>{data.attempts.data.map((attempt) => <tr key={attempt.id}>
          <td dir="auto">{attempt.quiz.title}</td><td><Status value={attempt.status} /></td>
          <td><bdi>{attempt.score == null ? '—' : Number(attempt.score) + ' / ' + Number(attempt.total_marks)}</bdi></td>
          <td>{attempt.passed == null ? '—' : attempt.passed ? 'ناجح' : 'لم يجتز'}</td><td>{dateLabel(attempt.submitted_at)}</td>
        </tr>)}</tbody>
      </table></div>}
      <Pager payload={data.attempts} page={page} setPage={setPage} />
    </section>
  </>}</Result>
}

export function Earnings() {
  const [params, setParams] = useState({ course_id: '', from: '', to: '', page: 1 })
  const query = useReportsQuery({ name: 'earnings', params })
  const update = (key, value) => setParams({ ...params, [key]: value, page: 1 })
  return <>
    <Heading title="الإيرادات" description="ملخّص المدفوعات المؤكّدة لدوراتك." />
    <Result query={query}>{(payload) => {
      const totals = new Map()
      for (const row of payload.per_course) totals.set(row.currency, (totals.get(row.currency) ?? 0) + Number(row.total))
      return <>
        <Metrics items={[
          ['إجمالي المبيعات', [...totals].map(([code, total]) => money(total, code)).join(' / ') || '—', Wallet],
          ['عمليات مؤكدة', payload.data.total, CreditCard],
          ['الدورات المباعة', new Set(payload.per_course.map((item) => item.course_id)).size, BookOpen],
        ]} />
        <div className="iw-grid-card">
          <div className="iw-filters">
            <CourseFilter value={params.course_id} change={(value) => update('course_id', value)} />
            <Field label="من تاريخ"><input type="date" value={params.from} max={params.to || undefined} onChange={(event) => update('from', event.target.value)} /></Field>
            <Field label="إلى تاريخ"><input type="date" value={params.to} min={params.from || undefined} onChange={(event) => update('to', event.target.value)} /></Field>
          </div>
          {!payload.per_course.length ? <Empty>لا توجد مدفوعات مؤكّدة مطابقة.</Empty> : <div className="iw-table-wrap"><table>
            <thead><tr><th>الدورة</th><th>عمليات الشراء</th><th>السعر</th><th>الإجمالي</th></tr></thead>
            <tbody>{payload.per_course.map((item) => <tr key={item.course_id + item.currency}><td><strong dir="auto">{item.title}</strong></td>
              <td>{item.sales_count}</td><td>{Number(item.min_price) === Number(item.max_price) ? money(item.min_price, item.currency) : 'أسعار مختلفة'}</td>
              <td>{money(item.total, item.currency)}</td></tr>)}</tbody>
          </table></div>}
        </div>
        {!!payload.data.data.length && <section className="iw-panel iw-stack">
          <h2>سجلّ الإيرادات</h2>
          <div className="iw-table-wrap"><table>
            <thead><tr><th>الدورة</th><th>تاريخ الدفع</th><th>المبلغ</th></tr></thead>
            <tbody>{payload.data.data.map((item) => <tr key={item.id}><td><bdi>{item.title}</bdi></td><td>{dateLabel(item.paid_at)}</td><td>{money(item.price, item.currency)}</td></tr>)}</tbody>
          </table></div>
          <Pager payload={payload.data} page={params.page} setPage={(page) => setParams({ ...params, page })} />
        </section>}
      </>
    }}</Result>
  </>
}

export function Reviews() {
  const [kind, setKind] = useState('course')
  const [course, setCourse] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState(null)
  const query = useReportsQuery({ name: 'reviews', params: { kind, course_id: kind === 'course' ? course : '', page } })
  return <>
    <Heading title="تقييمات الطلاب" description="الآراء المنشورة على دوراتك وملفك.">
      <Link className="iw-btn iw-primary" to="/instructor/profile"><UserRound size={17} /> ملفي</Link>
    </Heading>
    <section className="iw-grid-card">
      <div className="iw-filters">
        <Field label="نوع التقييم"><select value={kind} onChange={(event) => { setKind(event.target.value); setPage(1) }}>
          <option value="course">تقييمات الدورات</option><option value="instructor">تقييمات المدرّب</option>
        </select></Field>
        {kind === 'course' && <CourseFilter value={course} change={(value) => { setCourse(value); setPage(1) }} />}
      </div>
      <Result query={query}>{({ data, average_rating }) => <>
        {!data.data.length ? <Empty>لا توجد تقييمات منشورة مطابقة.</Empty> : <div className="iw-table-wrap"><table>
          <thead><tr><th>الطالب</th><th>الدورة</th><th>التقييم</th><th>الإجراء</th></tr></thead>
          <tbody>{data.data.map((review) => <tr key={review.id}>
            <td><strong dir="auto">{review.user?.name ?? 'طالب'}</strong></td><td><bdi>{review.course?.title ?? 'تقييم المدرّب'}</bdi></td>
            <td><bdi>{review.rating} / 5</bdi></td><td><button className="iw-text-button" onClick={() => setSelected(review)}>قراءة التقييم</button></td>
          </tr>)}</tbody>
        </table></div>}
        <div className="iw-list-row" style={{ padding: '14px 18px' }}>
          <span className="iw-rating"><Star size={18} /> متوسط التقييم <bdi>{average_rating == null ? '—' : Number(average_rating).toFixed(1) + ' / 5'}</bdi></span>
          <Pager payload={data} page={page} setPage={setPage} />
        </div>
      </>}</Result>
    </section>
    {selected && <Dialog title="قراءة التقييم" onClose={() => setSelected(null)}><div className="iw-stack">
      <strong dir="auto">{selected.user?.name ?? 'طالب'} · <bdi>{selected.rating} / 5</bdi></strong>
      <p dir="auto" className="iw-preline">{selected.comment || 'لا يوجد تعليق مكتوب.'}</p>
    </div></Dialog>}
  </>
}
