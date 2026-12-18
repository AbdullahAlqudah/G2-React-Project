import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { CheckCircle2 } from 'lucide-react'
import { fetchEnrollment, enrollFree } from './enrollmentSlice'
import StudentSignIn from '../marketplace/StudentSignIn'
import { CartAction } from '../cart/Cart'
import './enrollment.css'

export default function EnrollmentAction({ courseId, isFree }) {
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

  if (!ready || currentId !== courseId || status === 'loading' || status === 'idle') return <p role="status">Checking Enrollment…</p>
  if (status === 'guest') {
    if (!isFree) return <CartAction courseId={courseId} />
    return signIn ? <StudentSignIn onSuccess={() => { setSignIn(false); dispatch(fetchEnrollment(courseId)) }} /> :
      <button className="cp-button details-enroll" type="button" onClick={() => setSignIn(true)}>Sign in to enroll for free</button>
  }
  if (status === 'error') return <div className="cart-inline-error" role="alert">{error}<button type="button" onClick={() => dispatch(fetchEnrollment(courseId))}>Try again</button></div>
  if (data?.status === 'revoked') return <p className="cart-inline-error" role="alert">Your Enrollment has been revoked. Contact support.</p>
  if (data?.status === 'active' || data?.status === 'completed') return <div className="enrollment-confirmed" role="status"><CheckCircle2 size={19} /><div><strong>{data.status === 'completed' ? 'Course completed' : 'Enrollment confirmed'}</strong><p>You are enrolled in this course.</p></div></div>
  if (!isFree) return <CartAction courseId={courseId} />
  return <button className="cp-button details-enroll" type="button" disabled={status === 'enrolling'} onClick={() => dispatch(enrollFree(courseId))}>{status === 'enrolling' ? 'Enrolling…' : 'Enroll for free'}</button>
}
