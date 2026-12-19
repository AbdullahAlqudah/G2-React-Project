import { useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes, useParams } from 'react-router-dom'
import { BookOpen, ChartNoAxesColumnIncreasing, GraduationCap, LayoutDashboard, Play, Search } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource-variable/noto-kufi-arabic'
import { loginStudent, useStudentAccountQuery, useStudentCoursesQuery, useStudentCurriculumQuery, useStudentDashboardQuery, useStudentLessonQuery } from './studentApi'
import './student.css'

const statusLabels = { not_started: 'لم تبدأ', in_progress: 'قيد التعلّم', completed: 'مكتملة' }
const levelLabels = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }
const number = new Intl.NumberFormat('ar-JO')
function count(n) { return number.format(n ?? 0) }
function dateLabel(value) {
  return value ? new Date(value).toLocaleDateString('ar-JO') : '—'
}

function Problem({ error, retry }) {
  return <div className="sl-panel sl-problem" role="alert">
    <p>{error?.status === 401 ? 'سجّل الدخول للمتابعة.' :
      error?.status === 403 ? 'لا تملك صلاحية الوصول، أو أن الحساب غير مفعّل.' :
        error?.message || 'تعذّر تحميل البيانات.'}</p>
    {retry && <button onClick={retry}>إعادة المحاولة</button>}
  </div>
}

function Result({ query, children }) {
  if (query.isLoading || query.isFetching || (!query.currentData && !query.isError)) {
    return <div className="sl-panel sl-empty" role="status">جارٍ التحميل…</div>
  }
  if (query.isError) return <Problem error={query.error} retry={query.refetch} />
  return children(query.currentData)
}

function Progress({ value, label }) {
  const safe = Math.max(0, Math.min(100, Number(value) || 0))
  return <div className="sl-progress">
    <div><span>{label}</span><strong dir="ltr">{safe}%</strong></div>
    <progress aria-label={label} max={100} value={safe} />
  </div>
}

function CourseCard({ course }) {
  return <article className="sl-panel sl-course">
    <div className="sl-cover">
      {course.thumbnail_url ? <img src={course.thumbnail_url} alt="" loading="lazy" /> : <BookOpen aria-hidden="true" size={40} />}
    </div>
    <div className="sl-course-body">
      <span className={'sl-status sl-' + course.status}>{statusLabels[course.status]}</span>
      <h3 dir="auto">{course.title}</h3>
      <p dir="auto">{course.instructor_name || 'المدرّب غير متاح'} · {levelLabels[course.level] || '—'}</p>
      <Progress value={course.progress_percentage} label="تقدّم الدروس" />
      <small>{count(course.lessons_completed)} من {count(course.lessons_total)} دروس مكتملة</small>
      <Link className="sl-button sl-primary" to={'/student/courses/' + course.course_id}>
        <Play size={15} />{course.status === 'completed' ? 'مراجعة الدورة' : course.status === 'in_progress' ? 'متابعة التعلّم' : 'ابدأ الدورة'}
      </Link>
    </div>
  </article>
}

function Dashboard({ user }) {
  const query = useStudentDashboardQuery(user.id)
  return <><header className="sl-heading"><div><h1>أهلاً، <bdi>{user.name}</bdi></h1><p>تابع تعلّمك وتقدّمك من مكان واحد.</p></div>
    <Link className="sl-button sl-primary" to="/student/courses">دوراتي</Link></header>
    <Result query={query}>{({ data }) => {
      const stats = data.statistics
      const metrics = [
        ['دوراتي المتاحة', stats.enrolled_courses, BookOpen],
        ['الدورات المكتملة', stats.completed_courses, GraduationCap],
        ['قيد التعلّم', stats.in_progress_courses, ChartNoAxesColumnIncreasing],
        ['لم تبدأ', stats.not_started_courses, Play],
      ]
      const max = Math.max(1, ...data.chart.map((day) => day.completed_lessons))
      return <div className="sl-stack">
        <div className="sl-metrics">{metrics.map(([label, value, Icon]) => <article className="sl-panel sl-stat" key={label}><span className="sl-icon"><Icon size={21} /></span><small>{label}</small><strong>{count(value)}</strong></article>)}</div>
        <div className="sl-columns">
          <section className="sl-panel"><h2>نشاط التعلّم</h2><p className="sl-muted">الدروس المكتملة خلال آخر 7 أيام</p>
            <div className="sl-chart" aria-label="الدروس المكتملة يومياً">
              {data.chart.map((day) => <div className="sl-bar-column" key={day.date}><strong>{count(day.completed_lessons)}</strong><div className="sl-bar-track"><span style={{height: (day.completed_lessons / max * 100) + '%'}} /></div><small>{new Date(day.date + 'T12:00:00').toLocaleDateString('ar-JO', { weekday: 'short' })}</small></div>)}
            </div>
          </section>
          <section className="sl-panel"><h2>إحصائيات التعلّم</h2><dl className="sl-dl">
            <div><dt>الدروس المكتملة</dt><dd>{count(stats.completed_lessons)}</dd></div>
            <div><dt>وقت التعلّم المسجّل</dt><dd>{count(Math.floor(stats.watched_seconds / 60))} دقيقة</dd></div>
            <div><dt>الاختبارات المصحّحة</dt><dd>{count(stats.graded_quizzes)}</dd></div>
            <div><dt>متوسط درجات الاختبارات</dt><dd>{stats.average_quiz_score === null ? 'لا نتائج بعد' : stats.average_quiz_score + '%'}</dd></div>
          </dl></section>
        </div>
        <section><div className="sl-heading"><h2>تابع التعلّم</h2><Link to="/student/courses">عرض الكل</Link></div>
          {data.continue_learning.length ? <div className="sl-course-grid">{data.continue_learning.map((course) => <CourseCard key={course.id} course={course} />)}</div> : <div className="sl-panel sl-empty">لا توجد دورات قيد التعلّم.</div>}
        </section>
        <div className="sl-columns">
          <section className="sl-panel"><h2>آخر الأنشطة</h2>{data.recent_activities.length ? <ul className="sl-list">{data.recent_activities.map((item) => <li key={item.id}><div><strong dir="auto">{item.title || 'نشاط تعليمي'}</strong><small>{item.type === 'lesson_completed' ? 'درس مكتمل' : 'اختبار مصحّح'}</small></div><time dateTime={item.at}>{dateLabel(item.at)}</time></li>)}</ul> : <p className="sl-empty">لا توجد أنشطة مسجّلة.</p>}</section>
          <section className="sl-panel"><h2>آخر نتائج الاختبارات</h2>{data.recent_quiz_results.length ? <ul className="sl-list">{data.recent_quiz_results.map((item) => <li key={item.id}><div><strong dir="auto">{item.title || 'اختبار'}</strong><small>{item.passed === true ? 'اجتاز' : item.passed === false ? 'لم يجتز' : 'غير محدد'}</small></div><strong dir="ltr">{item.percentage}%</strong></li>)}</ul> : <p className="sl-empty">لا توجد نتائج اختبارات بعد.</p>}</section>
        </div>
        <div className="sl-columns">
          <section className="sl-panel"><h2>تقدّم المسار المهني</h2><p className="sl-muted">قيد الربط مع المسار المهني الخاص بك.</p></section>
          <section className="sl-panel"><h2>الجاهزية المهنية</h2><p className="sl-muted">غير متاحة حتى اكتمال التقييمات واعتماد آلية الحساب.</p></section>
        </div>
      </div>
    }}</Result>
  </>
}

function MyCourses({ user }) {
  const [draft, setDraft] = useState('')
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 })
  const query = useStudentCoursesQuery({ ...filters, userId: user.id })
  return <><header className="sl-heading"><div><h1>دوراتي</h1><p>اعرض دوراتك المسجّل فيها وتابع تقدمك.</p></div></header>
    <form className="sl-panel sl-filters" onSubmit={(event) => { event.preventDefault(); setFilters((prev) => ({ ...prev, search: draft.trim(), page: 1 })) }}>
      <label className="sl-search"><span>البحث باسم الدورة</span><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="ابحث عن دورة…" maxLength={120} /></label>
      <label><span>حالة التعلّم</span><select value={filters.status} onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value, page: 1 }))}><option value="">كل الدورات</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <button type="submit" className="sl-primary"><Search size={17} />بحث</button>
      <button type="button" onClick={() => { setDraft(''); setFilters({ search: '', status: '', page: 1 }) }}>إعادة ضبط</button>
    </form>
    <Result query={query}>{({ data, meta }) => <>
      <p className="sl-muted">{count(meta.total)} دورة</p>
      {data.length ? <div className="sl-course-grid">{data.map((course) => <CourseCard key={course.id} course={course} />)}</div> : <div className="sl-panel sl-empty">لا توجد دورات مطابقة.</div>}
      {meta.last_page > 1 && <nav className="sl-pager" aria-label="صفحات الدورات"><button disabled={filters.page <= 1} onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}>السابق</button><span>صفحة {count(meta.current_page)} من {count(meta.last_page)}</span><button disabled={filters.page >= meta.last_page} onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}>التالي</button></nav>}
    </>}</Result>
  </>
}

// MEGA 01 read-only bridge to DEV 3's protected curriculum and lesson APIs.
// Full player, media, resume writes and completion arrive in MEGA 02.
function CoursePreview({ user }) {
  const { courseId } = useParams()
  const query = useStudentCurriculumQuery({ userId: user.id, courseId })
  return <><Link to="/student/courses">← العودة إلى دوراتي</Link><Result query={query}>{(payload) => <CourseContent key={courseId} payload={payload} userId={user.id} courseId={courseId} />}</Result></>
}

function CourseContent({ payload, userId, courseId }) {
  const lessons = payload.sections.flatMap((section) => section.lessons)
  const initial = lessons.find((lesson) => lesson.id === payload.enrollment.last_lesson_id)?.id ?? lessons[0]?.id
  const [selected, setSelected] = useState(initial)
  const lesson = useStudentLessonQuery({ userId, courseId, lessonId: selected }, { skip: !selected })
  return <><header className="sl-heading"><h1 dir="auto">{payload.data.title}</h1></header><div className="sl-columns sl-player">
    <aside className="sl-panel"><h2>محتوى الدورة</h2>{payload.sections.map((section) => <section key={section.id}><h3 dir="auto">{section.title}</h3><div className="sl-lessons">{section.lessons.map((item) => <button key={item.id} type="button" aria-pressed={selected === item.id} onClick={() => setSelected(item.id)}>{item.title}</button>)}</div></section>)}</aside>
    <section className="sl-panel">{!selected ? <p className="sl-empty">لا توجد دروس متاحة.</p> : <Result query={lesson}>{({ data }) => <><h2 dir="auto">{data.title}</h2><p className="sl-lesson-text" dir="auto">{data.content || 'لا يوجد نص لهذا الدرس.'}</p><p className="sl-muted">قراءة فقط حالياً. تشغيل الوسائط وحفظ التقدّم في الدفعة التالية.</p></>}</Result>}</section>
  </div></>
}

function Login({ onLogin }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function submit(event) {
    event.preventDefault()
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setError(null)
    try {
      await loginStudent(fields)
      await onLogin()
    } catch (failure) { setError(failure) }
    finally { setBusy(false) }
  }
  return <main className="sl-panel sl-login"><h1>تسجيل دخول الطالب</h1><p>CareerPath AI</p><form onSubmit={submit}>
    <label>البريد الإلكتروني<input dir="ltr" name="email" type="email" autoComplete="username" required /></label>
    <label>كلمة المرور<input dir="ltr" name="password" type="password" autoComplete="current-password" required /></label>
    {error && <Problem error={error} />}
    <button className="sl-primary" disabled={busy}>{busy ? 'جارٍ تسجيل الدخول…' : 'تسجيل الدخول'}</button>
  </form><Link to="/">الرئيسية</Link></main>
}

export default function StudentWorkspace() {
  const account = useStudentAccountQuery()
  if (account.isLoading || account.isFetching) return <div className="sl-root sl-center" dir="rtl" lang="ar"><p role="status">جارٍ التحقق من الحساب…</p></div>
  if (account.error?.status === 401) return <div className="sl-root sl-center" dir="rtl" lang="ar"><Login onLogin={account.refetch} /></div>
  if (account.isError) return <div className="sl-root sl-center" dir="rtl" lang="ar"><Problem error={account.error} retry={account.refetch} /><Link to="/">الرئيسية</Link></div>
  const user = account.currentData?.data
  if (!user || user.role !== 'student' || user.status !== 'active' || !user.email_verified) {
    return <div className="sl-root sl-center" dir="rtl" lang="ar"><div className="sl-panel"><h1>الدخول غير متاح</h1><p>يلزم حساب طالب نشط وبريد إلكتروني مؤكّد.</p><Link to="/">الرئيسية</Link></div></div>
  }
  return <div className="sl-root" dir="rtl" lang="ar" key={user.id}>
    <div className="sl-layout">
      <aside className="sl-sidebar">
        <Link className="sl-brand" to="/student"><GraduationCap size={28} /><bdi>CareerPath<strong>AI</strong></bdi></Link>
        <nav aria-label="مساحة الطالب">
          <NavLink end to="/student"><LayoutDashboard size={19} />نظرة عامة</NavLink>
          <NavLink to="/student/courses"><BookOpen size={19} />دوراتي</NavLink>
        </nav>
        <Link className="sl-home" to="/">الصفحة الرئيسية</Link>
      </aside>
      <div className="sl-stage">
        <header className="sl-top"><span>مساحة الطالب</span><div className="sl-user"><bdi>{user.name}</bdi><span>{Array.from(user.name || 'S')[0]}</span></div></header>
        <main className="sl-main">
          <Routes>
            <Route index element={<Dashboard user={user} />} />
            <Route path="courses" element={<MyCourses user={user} />} />
            <Route path="courses/:courseId" element={<CoursePreview user={user} />} />
            <Route path="*" element={<Navigate to="/student" replace />} />
          </Routes>
        </main>
      </div>
    </div>
    <footer className="sl-footer">CareerPath AI · مساحة الطالب</footer>
  </div>
}
