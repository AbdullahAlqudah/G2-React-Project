import { Link, useLocation } from 'react-router-dom'
import { useMarketplaceLocale } from './theme/languageContext'

export default function StudentSignIn() {
  const { t } = useMarketplaceLocale()
  const location = useLocation()

  return (
    <div className="cp-notice">
      <h2>{t('Sign in')}</h2>

      <Link
        className="cp-button"
        to="/login/student"
        state={{
          from: location.pathname + location.search,
        }}
      >
        {t('Sign in')}
      </Link>
    </div>
  )
}