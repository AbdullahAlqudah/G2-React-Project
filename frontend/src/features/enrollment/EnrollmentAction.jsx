import { useMarketplaceLocale } from '../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { CheckCircle2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { fetchEnrollment, enrollFree } from './enrollmentSlice'
import StudentSignIn from '../marketplace/StudentSignIn'
import { CartAction } from '../cart/Cart'
import './enrollment.css'

export default function EnrollmentAction({ courseId, isFree }) {
  const { t, language } = useMarketplaceLocale()
  const dispatch = useDispatch()
  const [signIn, setSignIn] = useState(false)
  const [ready, setReady] = useState(false)
  const { courseId: currentId, data, status, error } = useSelector(state => state.enrollment)

  useEffect(() => {
    let active = true
    const request = dispatch(fetchEnrollment(courseId))
    request.finally(() => { if (active) setReady(true) })
    return () => { active = false; request.abort() }
  }, [courseId, dispatch])

  if (!ready || currentId !== courseId || status === 'loading' || status === 'idle') return <p role="status">{t("Checking Enrollment\u2026")}</p>
  if (status === 'guest') {
    if (!isFree) return <CartAction courseId={courseId} />
    return signIn ? <StudentSignIn onSuccess={() => { setSignIn(false); dispatch(fetchEnrollment(courseId)) }} /> :
      <button className="cp-button details-enroll" type="button" onClick={() => setSignIn(true)}>{t("Sign in to enroll for free")}</button>
  }
  if (status === 'error') return <div className="cart-inline-error" role="alert">{t(error)}<button type="button" onClick={() => dispatch(fetchEnrollment(courseId))}>{t("Try again")}</button></div>
  if (data?.status === 'revoked') return <p className="cart-inline-error" role="alert">{t("Your Enrollment has been revoked. Contact support.")}</p>
  if (data?.status === 'active' || data?.status === 'completed') return <>
    <div className="enrollment-confirmed" role="status"><CheckCircle2 size={19} /><div><strong>{data.status === 'completed' ? t('Course completed') : t('Enrollment confirmed')}</strong><p>{t("You are enrolled in this course.")}</p></div></div>
    {data.can_learn === true && <Link className="cp-button details-enroll" to={'/student/courses/' + courseId}>{language === 'ar' ? 'ابدأ التعلم' : 'Start learning'}</Link>}
  </>
  if (!isFree) return <CartAction courseId={courseId} />
  return <button className="cp-button details-enroll" type="button" disabled={status === 'enrolling'} onClick={() => dispatch(enrollFree(courseId))}>{status === 'enrolling' ? t('Enrolling…') : t('Enroll for free')}</button>
}
