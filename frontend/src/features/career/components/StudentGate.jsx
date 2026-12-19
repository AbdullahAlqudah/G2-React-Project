import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { selectAuthInitialized, selectCurrentUser } from '../../auth/authSlice'
import { ErrorNotice, Loading } from './AiUi'

export default function StudentGate({ children }) {
  const { t: trUi } = useUiLocale()
  const initialized = useSelector(selectAuthInitialized)
  const user = useSelector(selectCurrentUser)
  if (!initialized) return <Loading />
  if (!user) return <Link className="cpai-link" to="/login/student">{trUi('تسجيل الدخول بحساب طالب')}</Link>
  if (user.role !== 'student' || user.status !== 'active') {
    return <ErrorNotice message="هذه الميزة متاحة لحسابات الطلاب النشطة فقط." />
  }
  if (!user.email_verified) return <ErrorNotice message="يرجى تفعيل بريدك الإلكتروني أولاً." />
  return children(user)
}
