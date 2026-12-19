import { SiteFooter } from '../../components/common/SiteShell'
import { formatUiDate, formatUiNumber } from '../../components/common/displayFormats'
import WorkspaceSidebar, { WorkspaceMenuButton } from '../../components/common/WorkspaceSidebar'
import { useWorkspaceMenu } from '../../components/common/useWorkspaceMenu'
import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link, NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { BookOpen, ChartNoAxesColumnIncreasing, GraduationCap, LayoutDashboard, Play, Search, ClipboardList, Home, UserRound, LogOut, Route as RouteIcon, Sparkles, Mic, Compass, Map, Receipt } from 'lucide-react'
import '@fontsource-variable/inter'
import '@fontsource-variable/noto-sans-arabic'
import '@fontsource-variable/noto-kufi-arabic'
import {
  useStudentCoursesQuery,
  useStudentDashboardQuery,
} from './studentApi'
import CoursePlayer from './CoursePlayer'
import { PlacementHome, PlacementAttempt } from './Placement'
import { CourseQuizzes, CourseQuizAttempt } from './CourseQuizzes'
import { CareerProgress, Certificates, CertificateView } from './StudentProgress'
import './student.css'
import { useDispatch, useSelector } from 'react-redux'
import {
  logout,
  selectCurrentUser,
  selectAuthLoading,
} from '../auth/authSlice'

const statusLabels = { not_started: 'لم تبدأ', in_progress: 'قيد التعلّم', completed: 'مكتملة' }
const levelLabels = { beginner: 'مبتدئ', intermediate: 'متوسط', advanced: 'متقدم' }
const count = formatUiNumber
const dateLabel = formatUiDate

function Problem({ error, retry }) {
  const { t: trUi } = useUiLocale()

  return <div className="sl-panel sl-problem" role="alert">
    <p>{error?.status === 401 ? trUi("سجّل الدخول للمتابعة.") :
      error?.status === 403 ? trUi("لا تملك صلاحية الوصول، أو أن الحساب غير مفعّل.") :
        error?.message || trUi("تعذّر تحميل البيانات.")}</p>
    {retry && <button onClick={retry}>{trUi("إعادة المحاولة")}</button>}
  </div>
}

function Result({ query, children }) {
  const { t: trUi } = useUiLocale()

  if (query.isLoading || query.isFetching || (!query.currentData && !query.isError)) {
    return <div className="sl-panel sl-empty" role="status">{trUi("جارٍ التحميل…")}</div>
  }
  if (query.isError) return <Problem error={query.error} retry={query.refetch} />
  return children(query.currentData)
}

function Progress({ value, label }) {
  const { t: trUi } = useUiLocale()

  const safe = Math.max(0, Math.min(100, Number(value) || 0))
  return <div className="sl-progress">
    <div><span>{trUi(label)}</span><strong dir="ltr">{safe}%</strong></div>
    <progress aria-label={trUi(label)} max={100} value={safe} />
  </div>
}

function CourseCard({ course }) {
  const { language, t: trUi } = useUiLocale()

  return <article className="sl-panel sl-course">
    <div className="sl-cover">
      {course.thumbnail_url ? <img src={course.thumbnail_url} alt="" loading="lazy" /> : <BookOpen aria-hidden="true" size={40} />}
    </div>
    <div className="sl-course-body">
      <span className={'sl-status sl-' + course.status}>{trUi(statusLabels[course.status])}</span>
      <h3 dir="auto">{course.title}</h3>
      <p dir="auto">{course.instructor_name || trUi("المدرّب غير متاح")} · {trUi(levelLabels[course.level] || '—')}</p>
      <Progress value={course.progress_percentage} label={trUi("تقدّم الدروس")} />
      <small>{count(course.lessons_completed, language)}{trUi(" من ")}{count(course.lessons_total, language)}{trUi(" دروس مكتملة")}</small>
      <Link className="sl-button sl-primary" to={'/student/courses/' + course.course_id}>
        <Play size={15} />{course.status === 'completed' ? trUi("مراجعة الدورة") : course.status === 'in_progress' ? trUi("متابعة التعلّم") : trUi("ابدأ الدورة")}
      </Link>
    </div>
  </article>
}

function Dashboard({ user }) {
  const { language, t: trUi } = useUiLocale()

  const query = useStudentDashboardQuery(user.id)
  return <><header className="sl-heading"><div><h1>{trUi("أهلاً، ")}<bdi>{user.name}</bdi></h1><p>{trUi("تابع تعلّمك وتقدّمك من مكان واحد.")}</p></div>
    <Link className="sl-button sl-primary" to="/student/courses">{trUi("دوراتي")}</Link></header>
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
        <div className="sl-metrics">{metrics.map(([label, value, Icon]) => <article className="sl-panel sl-stat" key={label}><span className="sl-icon"><Icon size={21} /></span><small>{trUi(label)}</small><strong>{count(value, language)}</strong></article>)}</div>
        <div className="sl-columns">
          <section className="sl-panel"><h2>{trUi("نشاط التعلّم")}</h2><p className="sl-muted">{trUi("الدروس المكتملة خلال آخر 7 أيام")}</p>
            <div className="sl-chart" aria-label={trUi("الدروس المكتملة يومياً")}>
              {data.chart.map((day) => <div className="sl-bar-column" key={day.date}><strong>{count(day.completed_lessons, language)}</strong><div className="sl-bar-track"><span style={{height: (day.completed_lessons / max * 100) + '%'}} /></div><small>{formatUiDate(day.date + 'T12:00:00', language, { weekday: 'short' })}</small></div>)}
            </div>
          </section>
          <section className="sl-panel"><h2>{trUi("إحصائيات التعلّم")}</h2><dl className="sl-dl">
            <div><dt>{trUi("الدروس المكتملة")}</dt><dd>{count(stats.completed_lessons, language)}</dd></div>
            <div><dt>{trUi("وقت التعلّم المسجّل")}</dt><dd>{count(Math.floor(stats.watched_seconds / 60), language)}{trUi(" دقيقة")}</dd></div>
            <div><dt>{trUi("الاختبارات المصحّحة")}</dt><dd>{count(stats.graded_quizzes, language)}</dd></div>
            <div><dt>{trUi("متوسط درجات الاختبارات")}</dt><dd>{stats.average_quiz_score === null ? trUi("لا نتائج بعد") : stats.average_quiz_score + '%'}</dd></div>
          </dl></section>
        </div>
        <section><div className="sl-heading"><h2>{trUi("تابع التعلّم")}</h2><Link to="/student/courses">{trUi("عرض الكل")}</Link></div>
          {data.continue_learning.length ? <div className="sl-course-grid">{data.continue_learning.map((course) => <CourseCard key={course.id} course={course} />)}</div> : <div className="sl-panel sl-empty">{trUi("لا توجد دورات قيد التعلّم.")}</div>}
        </section>
        <div className="sl-columns">
          <section className="sl-panel"><h2>{trUi("آخر الأنشطة")}</h2>{data.recent_activities.length ? <ul className="sl-list">{data.recent_activities.map((item) => <li key={item.id}><div><strong dir="auto">{item.title || trUi("نشاط تعليمي")}</strong><small>{item.type === 'lesson_completed' ? trUi("درس مكتمل") : trUi("اختبار مصحّح")}</small></div><time dateTime={item.at}>{dateLabel(item.at, language)}</time></li>)}</ul> : <p className="sl-empty">{trUi("لا توجد أنشطة مسجّلة.")}</p>}</section>
          <section className="sl-panel"><h2>{trUi("آخر نتائج الاختبارات")}</h2>{data.recent_quiz_results.length ? <ul className="sl-list">{data.recent_quiz_results.map((item) => <li key={item.id}><div><strong dir="auto">{item.title || trUi("اختبار")}</strong><small>{item.passed === true ? trUi("اجتاز") : item.passed === false ? trUi("لم يجتز") : trUi("غير محدد")}</small></div><strong dir="ltr">{item.percentage}%</strong></li>)}</ul> : <p className="sl-empty">{trUi("لا توجد نتائج اختبارات بعد.")}</p>}</section>
        </div>
        <div className="sl-columns">
          <section className="sl-panel"><h2>{trUi("تقدّم المسار المهني")}</h2>{data.roadmap_progress === null ? <p className="sl-muted">{trUi("لا توجد خطة متاحة للحساب.")}</p> : <Progress value={data.roadmap_progress} label={trUi("الخطوات المكتملة")} />}<Link to="/student/progress">{trUi("عرض المسار")}</Link></section>
          <section className="sl-panel"><h2>{trUi("الجاهزية المهنية")}</h2>{data.career_readiness_score === null ? <p className="sl-muted">{trUi("لا توجد أدلة تقييم كافية.")}</p> : <><Progress value={data.career_readiness_score} label={trUi("تقدير مبدئي غير معتمد")} /><p className="sl-muted">{trUi("المهارات المقاسة: ")}{data.career_readiness.assessed_skills}{trUi(" من ")}{data.career_readiness.required_skills}</p></>}<Link to="/student/progress">{trUi("تفاصيل الجاهزية")}</Link></section>
        </div>
      </div>
    }}</Result>
  </>
}

function MyCourses({ user }) {
  const { language, t: trUi } = useUiLocale()

  const [draft, setDraft] = useState('')
  const [filters, setFilters] = useState({ search: '', status: '', page: 1 })
  const query = useStudentCoursesQuery({ ...filters, userId: user.id })
  return <><header className="sl-heading"><div><h1>{trUi("دوراتي")}</h1><p>{trUi("اعرض دوراتك المسجّل فيها وتابع تقدمك.")}</p></div></header>
    <form className="sl-panel sl-filters" onSubmit={(event) => { event.preventDefault(); setFilters((prev) => ({ ...prev, search: draft.trim(), page: 1 })) }}>
      <label className="sl-search"><span>{trUi("البحث باسم الدورة")}</span><input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder={trUi("ابحث عن دورة…")} maxLength={120} /></label>
      <label><span>{trUi("حالة التعلّم")}</span><select value={filters.status} onChange={(event) => setFilters((prev) => ({ ...prev, status: event.target.value, page: 1 }))}><option value="">{trUi("كل الدورات")}</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{trUi(label)}</option>)}</select></label>
      <button type="submit" className="sl-primary"><Search size={17} />{trUi("بحث")}</button>
      <button type="button" onClick={() => { setDraft(''); setFilters({ search: '', status: '', page: 1 }) }}>{trUi("إعادة ضبط")}</button>
    </form>
    <Result query={query}>{({ data, meta }) => <>
      <p className="sl-muted">{count(meta.total, language)}{trUi(" دورة")}</p>
      {data.length ? <div className="sl-course-grid">{data.map((course) => <CourseCard key={course.id} course={course} />)}</div> : <div className="sl-panel sl-empty">{trUi("لا توجد دورات مطابقة.")}</div>}
      {meta.last_page > 1 && <nav className="sl-pager" aria-label={trUi("صفحات الدورات")}><button disabled={filters.page <= 1} onClick={() => setFilters((prev) => ({ ...prev, page: prev.page - 1 }))}>{trUi("السابق")}</button><span>{trUi("صفحة ")}{count(meta.current_page, language)}{trUi(" من ")}{count(meta.last_page, language)}</span><button disabled={filters.page >= meta.last_page} onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}>{trUi("التالي")}</button></nav>}
    </>}</Result>
  </>
}

export default function StudentWorkspace() {
  const menu = useWorkspaceMenu()
  const { t: trUi } = useUiLocale()

  const user = useSelector(selectCurrentUser)
  const loading = useSelector(selectAuthLoading)
  const dispatch = useDispatch()
  const [logoutError, setLogoutError] = useState(null)

  async function signOut() {
    setLogoutError(null)
    try {
      await dispatch(logout()).unwrap()
    } catch (error) {
      setLogoutError(error)
    }
  }

  if (!user) return <Navigate to="/login/student" replace />

  return <div className="sl-root" key={user.id}>
    <div className="sl-layout">
      <WorkspaceSidebar menu={menu} title="مساحة الطالب" footer={<>
        <Link to="/"><Home size={19}/>{trUi("الصفحة الرئيسية")}</Link>
        <Link to="/profile"><UserRound size={19}/>{trUi("الملف الشخصي")}</Link>
        <button className="sl-button" onClick={signOut} disabled={loading}><LogOut size={19}/>{trUi("تسجيل الخروج")}</button>
        {logoutError && <Problem error={logoutError} />}
      </>}>
          <NavLink end to="/student"><LayoutDashboard size={19} />{trUi("نظرة عامة")}</NavLink>
          <NavLink to="/student/courses"><BookOpen size={19} />{trUi("دوراتي")}</NavLink>
          <NavLink to="/student/placement"><ClipboardList size={19} />{trUi("اختبار تحديد المستوى")}</NavLink>
          <NavLink to="/student/quizzes"><ClipboardList size={19} />{trUi("اختبارات الدورات")}</NavLink>
          <NavLink to="/student/progress"><ChartNoAxesColumnIncreasing size={19} />{trUi("تقدّمي المهني")}</NavLink>
          <NavLink to="/student/certificates"><GraduationCap size={19} />{trUi("شهاداتي")}</NavLink>
        <NavLink to="/career-paths"><RouteIcon size={19}/>{trUi("المسارات المهنية")}</NavLink>
          <NavLink to="/career-analysis"><Sparkles size={19}/>{trUi("تحليل المهارات")}</NavLink>
          <NavLink to="/mock-interviews"><Mic size={19}/>{trUi("المقابلات التدريبية")}</NavLink>
          <NavLink to="/recommendations"><Compass size={19}/>{trUi("توصيات الدورات")}</NavLink>
          <NavLink to="/roadmap"><Map size={19}/>{trUi("الخطة التعليمية")}</NavLink>
          <NavLink to="/purchase-history"><Receipt size={19}/>{trUi("سجل المشتريات")}</NavLink>
      </WorkspaceSidebar>
      <div className="sl-stage workspace-stage" tabIndex={0}>
        <header className="sl-top"><div className="workspace-header-start"><WorkspaceMenuButton menu={menu}/><span>{trUi("مساحة الطالب")}</span></div><div className="sl-user"><bdi>{user.name}</bdi><span>{Array.from(user.name || 'S')[0]}</span></div></header>
        <main className="sl-main">
          <Routes>
            <Route index element={<Dashboard user={user} />} />
            <Route path="courses" element={<MyCourses user={user} />} />
            <Route path="courses/:courseId" element={<CoursePlayer user={user} />} />
            <Route path="placement" element={<PlacementHome user={user} />} />
            <Route path="placement/attempts/:attemptId" element={<PlacementAttempt user={user} />} />
            <Route path="quizzes" element={<CourseQuizzes user={user} />} />
            <Route path="quizzes/attempts/:attemptId" element={<CourseQuizAttempt user={user} />} />
            <Route path="progress" element={<CareerProgress user={user} />} />
            <Route path="certificates" element={<Certificates user={user} />} />
            <Route path="certificates/:code" element={<CertificateView user={user} />} />
            <Route path="*" element={<Navigate to="/student" replace />} />
          </Routes>
        </main>
          <SiteFooter />
      </div>
    </div>
  </div>
}
