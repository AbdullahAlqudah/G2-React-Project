import MarketplaceHeader from './theme/MarketplaceHeader'
import { useMarketplaceLocale } from './theme/languageContext'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { BookOpen, ChevronLeft, ChevronRight, Star, Users } from 'lucide-react'
import { CourseCard } from './FeaturedCourses'
import { fetchInstructorProfile } from './instructorProfileSlice'
import StudentReview from '../reviews/StudentReview'
import './instructorProfile.css'

function ProfileAvatar({ profile }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="instructor-avatar" aria-hidden="true">
      {profile.name.split(/\s+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('')}
      {profile.avatar_url && !failed && <img src={profile.avatar_url} alt="" onError={() => setFailed(true)} />}
    </div>
  )
}

function ProfileBody({ profile, setPage }) {
  const { t } = useMarketplaceLocale()
  const meta = profile.courses_meta
  return (
    <>
      <title>{profile.name} | CareerPath AI</title>
      <div className="instructor-hero">
        <ProfileAvatar key={profile.id} profile={profile} />
        <div className="instructor-identity">
          <small>{t("Instructor")}</small>
          <h1>{profile.name}</h1>
          <div className="instructor-stats">
            <span><BookOpen size={18} /> {profile.courses_count} {profile.courses_count === 1 ? t('course') : t('courses')}</span>
            <span><Users size={18} /> {profile.students_count} {profile.students_count === 1 ? t('student') : t('students')}</span>
            <span><Star size={18} fill="currentColor" /> {profile.rating === null ? t('Not rated yet') : profile.rating + ' / 5'} ({profile.reviews_count} {t("reviews")})</span>
          </div>
        </div>
      </div>
      {profile.bio && <section className="instructor-section"><h2>{t("About the instructor")}</h2><p className="instructor-bio">{profile.bio}</p></section>}
      <section id="instructor-courses" className="instructor-section" aria-labelledby="instructor-courses-title">
        <div className="cp-section-head"><h2 id="instructor-courses-title">{t("Published courses")}</h2><span>{profile.courses_count} {t("total")}</span></div>
        {profile.courses.length ? <div className="cp-grid instructor-grid">
          {profile.courses.map(course => <CourseCard key={course.id} course={course} showInstructorLink={false} />)}
        </div> : <div className="cp-notice">{profile.courses_count ? t('No courses on this page.') : t('No published courses yet.')}
          {meta.current_page > 1 && <button onClick={() => setPage(1)}>{t("First page")}</button>}
        </div>}
        {meta.last_page > 1 && meta.current_page <= meta.last_page && <nav className="catalog-pagination" aria-label="Course pagination">
          <button disabled={meta.current_page <= 1} onClick={() => setPage(meta.current_page - 1)}><ChevronLeft size={18} /> {t("Previous")}</button>
          <span>{t("Page")} {meta.current_page} {t("of")} {meta.last_page}</span>
          <button disabled={meta.current_page >= meta.last_page} onClick={() => setPage(meta.current_page + 1)}>{t("Next")} <ChevronRight size={18} /></button>
        </nav>}
      </section>
      <section className="instructor-section" aria-labelledby="instructor-reviews-title">
        <h2 id="instructor-reviews-title">{t("Instructor reviews")}</h2>
        <StudentReview key={profile.id} type="instructor" id={profile.id} page={String(meta.current_page)} />
        {!profile.reviews.length && <p className="cp-notice">{t("No instructor reviews yet.")}</p>}
        {profile.reviews_count > profile.reviews.length && <p>{t("Showing the latest")} {profile.reviews.length} {t("reviews.")}</p>}
        <div className="instructor-reviews">{profile.reviews.map(review => <article key={review.id}>
          <div><span dir="ltr"><Star size={16} fill="currentColor" /> {review.rating} / 5</span>
            {review.created_at && <time dateTime={review.created_at}>{review.created_at.slice(0, 10)}</time>}
          </div>
          {review.comment && <p>{review.comment}</p>}
        </article>)}</div>
      </section>
    </>
  )
}

export default function InstructorProfile() {
  const { t } = useMarketplaceLocale()
  const { instructorId } = useParams()
  const [params, setParams] = useSearchParams()
  const page = params.get('page') ?? '1'
  const dispatch = useDispatch()
  const state = useSelector(state => state.instructorProfile)
  useEffect(() => {
    window.scrollTo(0, 0)
    dispatch(fetchInstructorProfile({ id: instructorId, page }))
  }, [dispatch, instructorId, page])

  const setPage = value => setParams(value === 1 ? {} : { page: String(value) })

  return (
    <div className="market-landing instructor-page">
      <MarketplaceHeader />
      <main>
        {state.id !== instructorId || state.page !== page || state.status === 'idle' || state.status === 'loading'
          ? <p className="cp-notice" role="status">{t("Loading instructor profile\u2026")}</p>
          : state.status === 'error'
            ? <div className="cp-notice" role="alert">{t(state.error)}
              {state.error === 'Invalid course page number.'
                ? <button onClick={() => setPage(1)}>{t("First page")}</button>
                : <button onClick={() => dispatch(fetchInstructorProfile({ id: instructorId, page }))}>{t("Try again")}</button>}
            </div>
            : <ProfileBody profile={state.data} setPage={setPage} />}
      </main>
      <footer><Link className="cp-brand" to="/"><span dir="ltr">CareerPath <b>AI</b></span></Link></footer>
    </div>
  )
}
