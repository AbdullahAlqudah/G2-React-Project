import { useMarketplaceLocale } from '../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Star } from 'lucide-react'
import StudentSignIn from '../marketplace/StudentSignIn'
import { fetchStudentReview, mutateStudentReview } from './studentReviewSlice'
import { fetchCourseDetails } from '../marketplace/courseDetailsSlice'
import { fetchInstructorProfile } from '../marketplace/instructorProfileSlice'
import { invalidateLanding } from '../marketplace/landingSlice'
import { invalidateCatalog } from '../marketplace/catalogSlice'
import './studentReview.css'

function ReviewForm({ review, eligible, saving, submit }) {
  const { t } = useMarketplaceLocale()
  const [rating, setRating] = useState(review?.rating || 0)
  const [comment, setComment] = useState(review?.comment || '')
  const [confirmDelete, setConfirmDelete] = useState(false)
  return <form className="student-review-form" onSubmit={event => { event.preventDefault(); if (rating) submit(review ? 'update' : 'create', rating, comment) }}>
    <h3>{review ? t('Your review') : t('Write a review')}</h3>
    {!eligible && <p>{t("Your Enrollment is no longer eligible for editing.")}</p>}
    <fieldset disabled={saving || !eligible}>
      <legend>{t("Rating (required)")}</legend>
      <div className="review-stars">{[1, 2, 3, 4, 5].map(value => <button type="button" key={value} aria-label={value + (value === 1 ? t(' star') : t(' stars'))} aria-pressed={rating === value} onClick={() => setRating(value)}>
        <Star size={27} fill={rating >= value ? 'currentColor' : 'none'} />
      </button>)}</div>
      <label>{t("Comment (optional)")}<textarea maxLength={2000} rows={4} value={comment} onChange={e => setComment(e.target.value)} /></label>
      <p className="review-count">{comment.length}/2000</p>
      <button className="cp-button" type="submit" disabled={!rating || saving || !eligible}>{saving ? t('Saving…') : review ? t('Update review') : t('Submit review')}</button>
    </fieldset>
    {review && (confirmDelete ? <div className="review-delete"><p>{t("Delete your review?")}</p><button type="button" disabled={saving} onClick={() => submit('delete')}>{t("Confirm delete")}</button><button type="button" onClick={() => setConfirmDelete(false)}>{t("Cancel")}</button></div> :
      <button className="review-remove" type="button" disabled={saving} onClick={() => setConfirmDelete(true)}>{t("Delete review")}</button>)}
  </form>
}

export default function StudentReview({ type, id, page = '1' }) {
  const { t } = useMarketplaceLocale()
  const dispatch = useDispatch()
  const [ready, setReady] = useState(false)
  const [signIn, setSignIn] = useState(false)
  const target = { type, id }
  const { key, data, status, error } = useSelector(state => state.studentReview)
  const refresh = () => dispatch(fetchStudentReview(target))
  useEffect(() => {
    let active = true
    const request = dispatch(fetchStudentReview({ type, id }))
    request.finally(() => { if (active) setReady(true) })
    return () => { active = false; request.abort() }
  }, [dispatch, type, id])
  const submit = async (action, rating, comment) => {
    try {
      await dispatch(mutateStudentReview({ target, action, rating, comment })).unwrap()
      dispatch(invalidateLanding())
      dispatch(invalidateCatalog())
      if (type === 'course') dispatch(fetchCourseDetails(String(id)))
      else dispatch(fetchInstructorProfile({ id: String(id), page }))
    } catch { /* Display API error in Redux. */ }
  }
  if (!ready || key !== type + ':' + id || status === 'loading' || status === 'idle') return <p role="status">{t("Checking review eligibility\u2026")}</p>
  if (status === 'guest') return signIn ? <StudentSignIn onSuccess={() => { setSignIn(false); refresh() }} /> :
    <button className="cp-button" type="button" onClick={() => setSignIn(true)}>{t("Sign in to review")}</button>
  if (status === 'error') return <div role="alert" className="cp-notice">{t(error)}<button onClick={refresh}>{t("Try again")}</button></div>
  if (data?.review?.is_hidden) return <p className="cp-notice" role="status">{t("Your review is hidden by moderation. Contact support for changes.")}</p>
  if (!data?.eligible && !data?.review) return <p className="cp-notice">{t("Enroll in")} {type === 'course' ? t('this course') : t('a course by this instructor')} {t("to write a review.")}</p>
  return <div className="student-review">
    {error && <div role="alert" className="cart-inline-error">{t(error)} <button onClick={refresh}>{t("Refresh review")}</button></div>}
    <ReviewForm key={data?.review?.id || 'new'} review={data?.review} eligible={data?.eligible} saving={status === 'saving'} submit={submit} />
  </div>
}
