import { Link, NavLink } from 'react-router-dom'
import { ArrowUpRight, Heart, ShoppingCart } from 'lucide-react'
import { LanguageSwitch } from './locale'
import { useMarketplaceLocale } from './languageContext'

export default function MarketplaceHeader() {
  const { t } = useMarketplaceLocale()
  return <header className="cp-header cp-standard-header">
    <Link className="cp-brand" to="/" aria-label={t('CareerPath AI home')}><span className="cp-brand-mark"><ArrowUpRight size={22} strokeWidth={3} /></span><span dir="ltr">CareerPath <b>AI</b></span></Link>
    <nav aria-label={t('Main navigation')}>
      <NavLink to="/courses">{t('Courses')}</NavLink>
      <NavLink to="/recommendations">{t('Recommendations')}</NavLink>
      <NavLink to="/roadmap">{t('Learning roadmap')}</NavLink>
      <NavLink to="/purchase-history">{t('Purchase history')}</NavLink>
    </nav>
    <div className="cp-header-actions">
      <NavLink to="/wishlist" aria-label={t('Wishlist')} title={t('Wishlist')}><Heart size={20} /></NavLink>
      <NavLink to="/cart" aria-label={t('Cart')} title={t('Cart')}><ShoppingCart size={20} /></NavLink>
      <LanguageSwitch />
    </div>
  </header>
}
