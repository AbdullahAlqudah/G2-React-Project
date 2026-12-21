import { useMarketplaceLocale } from './theme/languageContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import {
  ArrowUpRight, ChartNoAxesCombined, ChevronDown, Cloud, CodeXml, LayoutGrid,
  Fingerprint, ShieldCheck, Smartphone, Star, Terminal,
} from 'lucide-react'
import { fetchLanding } from './landingSlice'

const price = (amount) => Number(amount) === 0 ? 'Free' : '$' + amount
const subjects = [
  [/mobile|android|ios/i, Smartphone, 'grape'],
  [/linux/i, Terminal, 'sky'],
  [/hacking/i, Fingerprint, 'grape'],
  [/security/i, ShieldCheck, 'mint'],
  [/cloud|aws/i, Cloud, 'apricot'],
  [/data|tableau|intelligence|machine learning|tensor|python/i, ChartNoAxesCombined, 'sky'],
  [/backend|api|laravel|sql/i, Terminal, 'grape'],
  [/react|javascript|typescript/i, CodeXml, 'mint'],
]

export function CourseCover({ course }) {
  const [failed, setFailed] = useState(false)
  if (course.thumbnail_url && !failed) {
    return <img className="cp-cover" src={course.thumbnail_url} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
  }
  const [, Icon, tone] = subjects.find(([pattern]) => pattern.test(course.title)) || [null, CodeXml, 'sky']
  return (
    <div className={'cp-cover ' + tone} aria-hidden="true">
      <div className="cp-cover-label"><strong>{course.title.split(/\s+/).slice(0, 2).join(" ")}</strong><small>CareerPath AI</small></div><span><Icon size={45} strokeWidth={1.7} /></span>
    </div>
  )
}

export function CourseCard({ course, showInstructorLink = true }) {
  const { t } = useMarketplaceLocale()
  return (
    <article className="cp-card">
      <CourseCover course={course} />
      <div className="cp-card-info">
        <div className="cp-meta">
          <span>{t(course.level)}</span>
          {course.rating !== null && <span dir="ltr"><Star size={14} fill="currentColor" /> {course.rating} / 5</span>}
        </div>
        <h3>
          <Link to={'/courses/' + course.id}>
            {course.title}<ArrowUpRight size={20} />
          </Link>
        </h3>
        <div className="cp-byline">{showInstructorLink ? <Link className="cp-instructor-link" to={'/instructors/' + course.instructor.id}>{course.instructor.name}</Link> : <span>{course.instructor.name}</span>}<strong>{t(price(course.price))}</strong></div>
      </div>
    </article>
  )
}

export default function FeaturedCourses() {
  const { t } = useMarketplaceLocale()
  const { data, categoryId, status, error } = useSelector((state) => state.landing)
  const dispatch = useDispatch()
  const loading = status === 'idle' || status === 'loading'

  return (
    <section id="courses" className="cp-section" aria-labelledby="courses-title">
      <div className="cp-section-head">
        <h2 id="courses-title">{t("Featured courses")}</h2>
        {data && (data.categories.length > 0 || categoryId) && (
          <label className="cp-filter">
            <LayoutGrid size={17} />
            <select aria-label={t("Popular categories")} disabled={loading} value={categoryId}
              onChange={(event) => dispatch(fetchLanding(event.target.value))}>
              <option value="">{t("All categories")}</option>
              <optgroup label={t("Popular categories")}>
                {data.categories.map((item) => (
                  <option key={item.id} value={item.id}>{item.name} ({item.courses_count})</option>
                ))}
              </optgroup>
            </select>
            <ChevronDown size={16} />
          </label>
        )}
      </div>
      {loading && <p className="cp-notice" role="status">{t("Loading courses\u2026")}</p>}
      {error && (
        <div className="cp-notice" role="alert">
          {t(error)} <button onClick={() => dispatch(fetchLanding(categoryId))}>{t("Try again")}</button>
        </div>
      )}
      {status === 'success' && (data.featured_courses.length ? (
        <div className="cp-grid">
          {data.featured_courses.map((course) => <CourseCard key={course.id} course={course} />)}
        </div>
      ) : (
        <p className="cp-notice" role="status">
          {categoryId ? t('No featured courses in this category.') : t('No courses have been published yet.')}
          {categoryId && <button onClick={() => dispatch(fetchLanding())}>{t("Clear filter")}</button>}
        </p>
      ))}
    </section>
  )
}
