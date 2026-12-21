import { useMarketplaceLocale } from './theme/languageContext'
import { Fragment, useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, ChevronDown, Clock, Layers, LockKeyhole, Star, UserRound } from 'lucide-react'
import { CourseCard, CourseCover } from './FeaturedCourses'
import { fetchCourseDetails } from './courseDetailsSlice'
import { WishlistAction } from './Wishlist'
import EnrollmentAction from '../enrollment/EnrollmentAction'
import StudentReview from '../reviews/StudentReview'
import { api } from '../../services/api'
import './details.css'

const duration = (seconds, language) => {
  if (!seconds) return language === 'ar' ? '0 د' : '0 min'
  const mins = Math.ceil(seconds / 60)
  const hours = Math.floor(mins / 60)
  const rest = mins % 60
  if (language === 'ar') return hours ? hours + ' س' + (rest ? ' ' + rest + ' د' : '') : mins + ' د'
  return hours ? hours + 'h' + (rest ? ' ' + rest + 'm' : '') : mins + ' min'
}

function Curriculum({ course }) {
  const { t, language } = useMarketplaceLocale()
  const [previewId, setPreviewId] = useState(null)
  const [preview, setPreview] = useState(null)
  const [retry, setRetry] = useState(0)

  useEffect(() => {
    if (previewId === null) return
    const controller = new AbortController()
    api.get('/courses/' + course.id + '/preview/lessons/' + previewId, {
      signal: controller.signal,
      timeout: 10000,
    }).then(({ data }) => {
      if (!controller.signal.aborted) setPreview({ content: data.data.content })
    }).catch(() => {
      if (!controller.signal.aborted) setPreview({ failed: true })
    })
    return () => controller.abort()
  }, [course.id, previewId, retry])

  function togglePreview(id) {
    setPreview(null)
    setPreviewId(current => current === id ? null : id)
  }

  return (
    <section className="details-section" aria-labelledby="curriculum-heading">
      <h2 id="curriculum-heading">{t("Course curriculum")}</h2>
      <p>{course.sections_count} {t("sections")} · {course.lessons_count} {t("lessons")} · {duration(course.duration_seconds, language)}</p>
      {!course.sections.length && <p className="cp-notice">{t("Curriculum has not been added yet.")}</p>}
      <div className="details-curriculum">
        {course.sections.map((section, index) => (
          <details key={section.id} open={index === 0 ? true : undefined}>
            <summary><span><strong>{section.title}</strong><small>{section.lessons.length} {t("lessons")}</small></span><ChevronDown size={20} /></summary>
            {section.lessons.length ? (
              <ul>{section.lessons.map(lesson => (
                <Fragment key={lesson.id}><li><BookOpen size={16} /><span>{lesson.title}</span>
                  {lesson.is_preview ? <button type="button" className="details-preview" aria-expanded={previewId === lesson.id} onClick={() => togglePreview(lesson.id)}>{t("Preview")}</button> : <LockKeyhole size={15} aria-label={t("Locked")} />}
                  <span className="details-duration">{duration(lesson.duration_seconds, language)}</span>
                </li>
                {previewId === lesson.id && <li className="details-preview-panel">
                  {preview?.failed ? <>
                    <span role="alert">{t("Unable to load the lesson preview.")}</span>
                    <button type="button" onClick={() => { setPreview(null); setRetry(value => value + 1) }}>{t("Try again")}</button>
                  </> : preview ? <p dir="auto">{preview.content || t("No preview text is available.")}</p>
                    : <span role="status">{t("Loading preview…")}</span>}
                </li>}
                </Fragment>
              ))}</ul>
            ) : <p className="details-no-lessons">{t("No lessons yet.")}</p>}
          </details>
        ))}
      </div>
    </section>
  )
}

function Reviews({ course }) {
  const { t } = useMarketplaceLocale()
  return (
    <section className="details-section" aria-labelledby="reviews-heading">
      <h2 id="reviews-heading">{t("Course reviews")}</h2>
      <StudentReview type="course" id={course.id} />
      <div className="details-rating"><Star size={24} fill="currentColor" />
        <strong dir={course.rating === null ? 'auto' : 'ltr'}>{course.rating === null ? t('Not rated yet') : course.rating + ' / 5'}</strong>
        <span>({course.reviews_count} {course.reviews_count === 1 ? t('review') : t('reviews')})</span>
      </div>
      {!course.reviews.length && <p className="cp-notice">{t("No reviews yet.")}</p>}
      {course.reviews_count > course.reviews.length && <p>{t("Showing the latest")} {course.reviews.length} {t("reviews.")}</p>}
      <div className="details-reviews">{course.reviews.map(review => (
        <article key={review.id}>
          <div><span dir="ltr"><Star size={16} fill="currentColor" /> {review.rating} / 5</span>
            {review.created_at && <time dateTime={review.created_at}>{review.created_at.slice(0, 10)}</time>}
          </div>
          {review.comment && <p>{review.comment}</p>}
        </article>
      ))}</div>
    </section>
  )
}

function CourseBody({ course }) {
  const { t, language } = useMarketplaceLocale()
  const isFree = Number(course.price) === 0
  return (
    <>
      <title>{course.title} | CareerPath AI</title>
      <div className="details-hero">
        <Link className="details-breadcrumb" to="/courses"><ArrowLeft size={16} /> {t("All courses")}</Link>
        <p className="details-category">{course.category.name} · {t(course.level)}</p>
        <h1>{course.title}</h1>
        <p>{t("By")} <Link className="cp-instructor-link" to={'/instructors/' + course.instructor.id}>{course.instructor.name}</Link></p>
        <div className="details-meta">
          {course.rating !== null && <span dir="ltr"><Star size={17} fill="currentColor" /> {course.rating} / 5 ({course.reviews_count})</span>}
          <span><Layers size={17} /> {course.sections_count} {t("sections")}</span>
          <span><BookOpen size={17} /> {course.lessons_count} {t("lessons")}</span>
          <span><Clock size={17} /> {duration(course.duration_seconds, language)}</span>
        </div>
      </div>
      <div className="details-layout">
        <div className="details-main">
          <section className="details-section"><h2>{t("About this course")}</h2><p className="details-description">{course.description || t('No description yet.')}</p></section>
          <section className="details-section">
            <h2>{t("Skills you will learn")}</h2>
            {course.skills.length ? <ul className="details-skills">{course.skills.map(skill => <li key={skill.id}>{skill.name}</li>)}</ul>
              : <p>{t("No skills have been assigned yet.")}</p>}
          </section>
          <Curriculum course={course} />
          <section className="details-section">
            <h2>{t("Your instructor")}</h2>
            <div className="details-person">
              {course.instructor.avatar_url ? <img src={course.instructor.avatar_url} alt="" /> : <span className="details-avatar"><UserRound size={30} /></span>}
              <div><h3><Link className="cp-instructor-link" to={'/instructors/' + course.instructor.id}>{course.instructor.name}</Link></h3>{course.instructor.bio && <p className="details-description">{course.instructor.bio}</p>}</div>
            </div>
          </section>
          <Reviews course={course} />
        </div>
        <aside className="details-side" aria-label={t("Course price and enrollment")}>
          <CourseCover key={course.id} course={course} />
          <div className="details-side-content">
            <strong className="details-price">{isFree ? t('Free') : '$' + course.price}</strong>
            <EnrollmentAction courseId={course.id} isFree={isFree} />
            <WishlistAction courseId={course.id} />
            <ul><li><Layers size={18} /> {course.sections_count} {t("sections")}</li><li><BookOpen size={18} /> {course.lessons_count} {t("lessons")}</li><li><Clock size={18} /> {duration(course.duration_seconds, language)} {t("total duration")}</li></ul>
          </div>
        </aside>
      </div>
      <section className="cp-section" aria-labelledby="related-heading">
        <h2 id="related-heading">{t("Related courses")}</h2>
        {course.related_courses.length ? <div className="cp-grid">{course.related_courses.map(item => <CourseCard key={item.id} course={item} />)}</div> :
          <p className="cp-notice">{t("No related courses available yet.")} <Link to="/courses">{t("Browse all courses")}</Link></p>}
      </section>
    </>
  )
}

export default function CourseDetails() {
  const { t } = useMarketplaceLocale()
  const { courseId } = useParams()
  const dispatch = useDispatch()
  const { id, data, status, error } = useSelector(state => state.courseDetails)
  useEffect(() => {
    window.scrollTo(0, 0)
    dispatch(fetchCourseDetails(courseId))
  }, [dispatch, courseId])

  return (
    <div className="market-landing details-page">
      <main>
        {id !== courseId || status === 'idle' || status === 'loading' ? <p className="cp-notice" role="status">{t("Loading course details\u2026")}</p>
          : status === 'error' ? <div className="cp-notice" role="alert">{t(error)}
            <button onClick={() => dispatch(fetchCourseDetails(courseId))}>{t("Try again")}</button>
          </div> : <CourseBody key={courseId} course={data} />}
      </main>
    </div>
  )
}
