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
  [/data|tableau|intelligence/i, ChartNoAxesCombined, 'sky'],
  [/backend|api/i, Terminal, 'grape'],
]

export function CourseCover({ course }) {
  const [failed, setFailed] = useState(false)
  if (course.thumbnail_url && !failed) {
    return <img className="cp-cover" src={course.thumbnail_url} alt="" onError={() => setFailed(true)} />
  }
  const [, Icon, tone] = subjects.find(([pattern]) => pattern.test(course.title)) || [null, CodeXml, 'sky']
  return (
    <div className={'cp-cover ' + tone} aria-hidden="true">
      <span><Icon size={58} strokeWidth={1.55} /></span>
    </div>
  )
}

export function CourseCard({ course, showInstructorLink = true }) {
  return (
    <article className="cp-card">
      <CourseCover course={course} />
      <div className="cp-card-info">
        <div className="cp-meta">
          <span>{course.level}</span>
          {course.rating !== null && <span><Star size={14} fill="currentColor" /> {course.rating} / 5</span>}
        </div>
        <h3>
          <Link to={'/courses/' + course.id}>
            {course.title}<ArrowUpRight size={20} />
          </Link>
        </h3>
        <div className="cp-byline">{showInstructorLink ? <Link className="cp-instructor-link" to={'/instructors/' + course.instructor.id}>{course.instructor.name}</Link> : <span>{course.instructor.name}</span>}<strong>{price(course.price)}</strong></div>
      </div>
    </article>
  )
}

export default function FeaturedCourses() {
  const { data, categoryId, status, error } = useSelector((state) => state.landing)
  const dispatch = useDispatch()
  const loading = status === 'idle' || status === 'loading'

  return (
    <section id="courses" className="cp-section" aria-labelledby="courses-title">
      <div className="cp-section-head">
        <h2 id="courses-title">Featured courses</h2>
        {data && (data.categories.length > 0 || categoryId) && (
          <label className="cp-filter">
            <LayoutGrid size={17} />
            <select aria-label="Popular categories" disabled={loading} value={categoryId}
              onChange={(event) => dispatch(fetchLanding(event.target.value))}>
              <option value="">All categories</option>
              <optgroup label="Popular categories">
                {data.categories.map((item) => (
                  <option key={item.id} value={item.id}>{item.name} ({item.courses_count})</option>
                ))}
              </optgroup>
            </select>
            <ChevronDown size={16} />
          </label>
        )}
      </div>
      {loading && <p className="cp-notice" role="status">Loading courses…</p>}
      {error && (
        <div className="cp-notice" role="alert">
          {error} <button onClick={() => dispatch(fetchLanding(categoryId))}>Try again</button>
        </div>
      )}
      {status === 'success' && (data.featured_courses.length ? (
        <div className="cp-grid">
          {data.featured_courses.map((course) => <CourseCard key={course.id} course={course} />)}
        </div>
      ) : (
        <p className="cp-notice" role="status">
          {categoryId ? 'No featured courses in this category.' : 'No courses have been published yet.'}
          {categoryId && <button onClick={() => dispatch(fetchLanding())}>Clear filter</button>}
        </p>
      ))}
    </section>
  )
}
