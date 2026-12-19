import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getStudentProfile, errorMessage } from '../aiHelpers'
import { ErrorNotice, Loading } from './AiUi'

// Check the real Laravel session; do not store passwords or tokens.
export default function StudentGate({ children }) {
  const { t: trUi } = useUiLocale()

  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    getStudentProfile()
      .then((data) => { if (active) setProfile(data) })
      .catch((failure) => { if (active) setError(errorMessage(failure)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attempt])

  if (loading) return <Loading />
  if (error) return (
    <div className="cpai-card cpai-stack">
      <ErrorNotice message={error} onRetry={() => { setError(''); setLoading(true); setAttempt((value) => value + 1) }} />
      <Link className="cpai-link" to="/recommendations">{trUi("تسجيل الدخول بحساب طالب")}</Link>
    </div>
  )
  if (profile?.role !== 'student' || profile.status !== 'active') {
    return <ErrorNotice message={trUi("هذه الميزة متاحة لحسابات الطلاب النشطة فقط.")} />
  }
  if (!profile.email_verified) return <ErrorNotice message={trUi("يرجى تفعيل بريدك الإلكتروني أولاً.")} />
  return children(profile)
}
