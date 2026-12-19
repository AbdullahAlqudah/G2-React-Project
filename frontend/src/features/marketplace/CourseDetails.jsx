import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, ChevronDown, Clock, Layers, LockKeyhole, Star, UserRound } from 'lucide-react'
import { CourseCard, CourseCover } from './FeaturedCourses'
import { fetchCourseDetails } from './courseDetailsSlice'
import { WishlistAction } from './Wishlist'
import EnrollmentAction from '../enrollment/EnrollmentAction'
import StudentReview from '../reviews/StudentReview'
import './details.css'

const duration = (seconds) => {
  if (!seconds) return '0 min'
  const mins = Math.ceil(seconds / 60)
  const hours = Math.floor(mins / 60)
  const rest = mins % 60
  return hours ? hours + 'h' + (rest ? ' ' + rest + 'm' : '') : mins + ' min'
}

function Curriculum({ course }) {
  return (
    <section className="details-section" aria-labelledby="curriculum-heading">
      <h2 id="curriculum-heading">Course curriculum</h2>
      <p>{course.sections_count} sections · {course.lessons_count} lessons · {duration(course.duration_seconds)}</p>
      {!course.sections.length && <p className="cp-notice">Curriculum has not been added yet.</p>}
      <div className="details-curriculum">
        {course.sections.map((section, index) => (
          <details key={section.id} open={index === 0 ? true : undefined}>
            <summary><span><strong>{section.title}</strong><small>{section.lessons.length} lessons</small></span><ChevronDown size={20} /></summary>
            {section.lessons.length ? (
              <ul>{section.lessons.map(lesson => (
                <li key={lesson.id}><BookOpen size={16} /><span>{lesson.title}</span>
                  {lesson.is_preview ? <span className="details-preview">Preview</span> : <LockKeyhole size={15} aria-label="Locked" />}
                  <span className="details-duration">{duration(lesson.duration_seconds)}</span>
                </li>
              ))}</ul>
            ) : <p className="details-no-lessons">No lessons yet.</p>}
          </details>
        ))}
      </div>
    </section>
  )
}

function Reviews({ course }) {
  return (
    <section className="details-section" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading">Course reviews</h2>
      <StudentReview type="course" id={course.id} />
      <div className="details-rating"><Star size={24} fill="currentColor" />
        <strong>{course.rating === null ? 'Not rated yet' : course.rating + ' / 5'}</strong>
        <span>({course.reviews_count} {course.reviews_count === 1 ? 'review' : 'reviews'})</span>
      </div>
      {!course.reviews.length && <p className="cp-notice">No reviews yet.</p>}
      {course.reviews_count > course.reviews.length && <p>Showing the latest {course.reviews.length} reviews.</p>}
      <div className="details-reviews">{course.reviews.map(review => (
        <article key={review.id}>
          <div><span><Star size={16} fill="currentColor" /> {review.rating} / 5</span>
            {review.created_at && <time dateTime={review.created_at}>{review.created_at.slice(0, 10)}</time>}
          </div>
          {review.comment && <p>{review.comment}</p>}
        </article>
      ))}</div>
    </section>
  )
}

function CourseBody({ course }) {
  const isFree = Number(course.price) === 0
  return (
    <>
      <title>{course.title} | CareerPath AI</title>
      <div className="details-hero">
        <Link className="details-breadcrumb" to="/courses"><ArrowLeft size={16} /> All courses</Link>
        <p className="details-category">{course.category.name} · {course.level}</p>
        <h1>{course.title}</h1>
        <p>By <Link className="cp-instructor-link" to={'/instructors/' + course.instructor.id}>{course.instructor.name}</Link></p>
        <div className="details-meta">
          {course.rating !== null && <span><Star size={17} fill="currentColor" /> {course.rating} / 5 ({course.reviews_count})</span>}
          <span><Layers size={17} /> {course.sections_count} sections</span>
          <span><BookOpen size={17} /> {course.lessons_count} lessons</span>
          <span><Clock size={17} /> {duration(course.duration_seconds)}</span>
        </div>
      </div>
      <div className="details-layout">
        <div className="details-main">
          <section className="details-section"><h2>About this course</h2><p className="details-description">{course.description || 'No description yet.'}</p></section>
          <section className="details-section">
            <h2>Skills you will learn</h2>
            {course.skills.length ? <ul className="details-skills">{course.skills.map(skill => <li key={skill.id}>{skill.name}</li>)}</ul>
              : <p>No skills have been assigned yet.</p>}
          </section>
          <Curriculum course={course} />
          <section className="details-section">
            <h2>Your instructor</h2>
            <div className="details-person">
              {course.instructor.avatar_url ? <img src={course.instructor.avatar_url} alt="" /> : <span className="details-avatar"><UserRound size={30} /></span>}
              <div><h3><Link className="cp-instructor-link" to={'/instructors/' + course.instructor.id}>{course.instructor.name}</Link></h3>{course.instructor.bio && <p className="details-description">{course.instructor.bio}</p>}</div>
            </div>
          </section>
          <Reviews course={course} />
        </div>
        <aside className="details-side" aria-label="Course price and enrollment">
          <CourseCover key={course.id} course={course} />
          <div className="details-side-content">
            <strong className="details-price">{isFree ? 'Free' : '$' + course.price}</strong>
            <EnrollmentAction courseId={course.id} isFree={isFree} />
            <WishlistAction courseId={course.id} />
            <ul><li><Layers size={18} /> {course.sections_count} sections</li><li><BookOpen size={18} /> {course.lessons_count} lessons</li><li><Clock size={18} /> {duration(course.duration_seconds)} total duration</li></ul>
          </div>
        </aside>
      </div>
      <section className="cp-section" aria-labelledby="related-heading">
        <h2 id="related-heading">Related courses</h2>
        {course.related_courses.length ? <div className="cp-grid">{course.related_courses.map(item => <CourseCard key={item.id} course={item} />)}</div> :
          <p className="cp-notice">No related courses available yet. <Link to="/courses">Browse all courses</Link></p>}
      </section>
    </>
  )
}

export default function CourseDetails() {
  const { courseId } = useParams()
  const dispatch = useDispatch()
  const { id, data, status, error } = useSelector(state => state.courseDetails)
  useEffect(() => {
    window.scrollTo(0, 0)
    dispatch(fetchCourseDetails(courseId))
  }, [dispatch, courseId])

  return (
    <div className="market-landing details-page">
      <header className="cp-header">
        <Link className="cp-brand" to="/">CareerPath <b>AI</b></Link>
        <Link to="/courses"><ArrowLeft size={17} /> Browse courses</Link>
      </header>
      <main>
        {id !== courseId || status === 'idle' || status === 'loading' ? <p className="cp-notice" role="status">Loading course details…</p>
          : status === 'error' ? <div className="cp-notice" role="alert">{error}
            <button onClick={() => dispatch(fetchCourseDetails(courseId))}>Try again</button>
          </div> : <CourseBody key={courseId} course={data} />}
      </main>
      <footer><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link></footer>
    </div>
  )
}
