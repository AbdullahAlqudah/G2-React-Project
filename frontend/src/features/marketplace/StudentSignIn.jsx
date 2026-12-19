import { useMarketplaceLocale } from './theme/languageContext'
import { useState } from 'react'
import { signInForWishlist } from './wishlistSession'

export default function StudentSignIn({ onSuccess }) {
  const { t } = useMarketplaceLocale()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await signInForWishlist(email, password)
      setPassword('')
      onSuccess()
    } catch (error) {
      setError(error.status === 422 ? 'Invalid credentials or unavailable account.' :
        error.status === 429 ? 'Too many attempts. Try again later.' : 'Unable to sign in. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <form className="wishlist-sign-in" onSubmit={submit}>
      <h2>{t("Sign in")}</h2>
      <p>{t("Sign in with your student account to continue.")}</p>
      <label>{t("Email")}<input type="email" autoComplete="email" required maxLength={255} value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>{t("Password")}<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      {error && <p role="alert" className="wishlist-error">{t(error)}</p>}
      <button className="cp-button" type="submit" disabled={loading}>{loading ? t('Signing in…') : t('Sign in')}</button>
    </form>
  )
}
