import ThemeToggle from '../../theme/ThemeToggle'
import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowUp, ChevronDown, Heart, Menu, ShoppingCart, UserRound, X } from 'lucide-react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import brandMark from '../../assets/dev1/brand-mark.png'
import { selectCurrentUser } from '../../features/auth/authSlice'
import { homeForUser } from '../../routes/homeForUser'
import { useMarketplaceLocale } from '../../features/marketplace/theme/languageContext'
import { LanguageSwitch } from '../../features/marketplace/theme/locale'

export function SiteBrand() {
  const { t } = useMarketplaceLocale()
  return <Link to="/" className="site-brand" aria-label={t('CareerPath AI home')}>
    <img src={brandMark} alt="" width="36" height="36" />
    <span dir="ltr">CareerPath <b>AI</b></span>
  </Link>
}

function SiteHeader() {
  const { t } = useMarketplaceLocale()
  const user = useSelector(selectCurrentUser)
  const [open, setOpen] = useState(false)
  const [tools, setTools] = useState(false)
  const menuTrigger = useRef(null)
  const toolsTrigger = useRef(null)
  const close = () => { setOpen(false); setTools(false) }
  function closeOnEscape(event) {
    if (event.key !== "Escape") return
    if (tools) {
      setTools(false)
      toolsTrigger.current?.focus()
    } else if (open) {
      setOpen(false)
      menuTrigger.current?.focus()
    }
  }
  return <header className="site-header" onKeyDown={closeOnEscape}>
    <div className="site-bar">
      <SiteBrand />
      <button ref={menuTrigger} className="site-menu-button" type="button" aria-expanded={open} aria-controls="site-menu"
        aria-label={t(open ? 'Close navigation' : 'Open navigation')} onClick={() => setOpen(!open)}>{open ? <X /> : <Menu />}</button>
      <div id="site-menu" className={'site-menu' + (open ? ' site-menu-open' : '')}>
        <nav className="site-nav" aria-label={t('Main navigation')}>
          <NavLink to="/courses" onClick={close}>{t('Courses')}</NavLink>
          <NavLink to="/career-paths" onClick={close}>{t('Career paths')}</NavLink>
          <Link to="/#instructors" onClick={close}>{t('Instructors')}</Link>
          <div className="site-dropdown">
            <button ref={toolsTrigger} type="button" aria-expanded={tools} aria-controls="site-ai-links" onClick={() => setTools(!tools)}>{t('AI tools')} <ChevronDown size={15} /></button>
            {tools && <div className="site-dropdown-panel" id="site-ai-links">
              <NavLink to="/recommendations" onClick={close}>{t('Recommendations')}</NavLink>
              <NavLink to="/roadmap" onClick={close}>{t('Learning roadmap')}</NavLink>
              <NavLink to="/career-analysis" onClick={close}>{t('Skill analysis')}</NavLink>
              <NavLink to="/mock-interviews" onClick={close}>{t('AI Mock Interview')}</NavLink>
              <Link to="/#tools" onClick={close}>{t('AI learning tools')}</Link>
            </div>}
          </div>
        </nav>
        <nav className="site-actions" aria-label={t('Account navigation')}>
          <NavLink to="/wishlist" title={t('Wishlist')} aria-label={t('Wishlist')} onClick={close}><Heart size={20}/><span className="site-mobile-label">{t('Wishlist')}</span></NavLink>
          <NavLink to="/cart" title={t('Cart')} aria-label={t('Cart')} onClick={close}><ShoppingCart size={20}/><span className="site-mobile-label">{t('Cart')}</span></NavLink>
          {user ? <>
            <NavLink to="/profile" title={t('My account')} aria-label={t('My account')} onClick={close}><UserRound size={20}/><span className="site-mobile-label">{t('My account')}</span></NavLink>
            <Link className="site-cta" to={homeForUser(user)} onClick={close}>{t('Dashboard')}</Link>
          </> : <>
            <Link to="/login" onClick={close}>{t('Sign in')}</Link>
            <Link className="site-cta" to="/register" onClick={close}>{t('Start for free')}</Link>
          </>}
        </nav>
      </div>
      <LanguageSwitch />
      <ThemeToggle />
    </div>
  </header>
}

export function SiteFooter() {
  const { t } = useMarketplaceLocale()
  return <footer className="site-footer">
    <div className="site-footer-inner">
      <SiteBrand />
      <nav aria-label={t('Footer navigation')}>
        <Link to="/courses">{t('Browse courses')}</Link>
        <Link to="/career-paths">{t('Career paths')}</Link>
        <Link to="/purchase-history">{t('Purchase history')}</Link>
        <Link to="/register?role=instructor">{t('Teach with us')}</Link>
      </nav>
      <button type="button" onClick={event => {
        const stage = event.currentTarget.closest('.workspace-stage')
        if (stage && stage.scrollHeight > stage.clientHeight + 1) stage.scrollTo({ top: 0 })
        else window.scrollTo({ top: 0 })
      }}>{t('Back to top')} <ArrowUp size={16}/></button>
    </div>
  </footer>
}

export default function SiteShell({ children }) {
  const location = useLocation()
  const shell = useRef(null)
  const workspaceRoute = /^\/(student|instructor|admin)(\/|$)/.test(location.pathname)
  useLayoutEffect(() => {
    if (!workspaceRoute) return
    shell.current?.querySelector('.workspace-stage')?.scrollTo({ top: 0 })
    window.scrollTo({ top: 0 })
  }, [location.pathname, workspaceRoute])
  return <div ref={shell} className="site-shell">
    <SiteHeader key={location.pathname + location.hash} />
    <div className="site-content">{children}</div>
    {!workspaceRoute && <SiteFooter />}
  </div>
}
