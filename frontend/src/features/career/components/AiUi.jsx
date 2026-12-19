import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { Link, NavLink } from 'react-router-dom'
import { AlertCircle, ArrowRight, LoaderCircle } from 'lucide-react'
import { statusNames, percentage } from '../aiHelpers'
import '../careerAi.css'

export function AiPage({ title, description, action, children }) {
  const { t: trUi } = useUiLocale()

  return (
    <section className="cpai-page">
      <div className="cpai-container">
        <header className="cpai-heading">
          <div>
            <Link className="cpai-back" to="/career-paths"><ArrowRight size={17} />{trUi(" المسارات المهنية")}</Link>
            <h1>{trUi(title)}</h1>
            {description && <p>{trUi(description)}</p>}
          </div>
          {action}
        </header>
        <nav className="cpai-journey" aria-label={trUi("رحلة التطوير المهني")}>
          <NavLink to="/career-paths">{trUi("١. المسار المهني")}</NavLink>
          <NavLink to="/career-analysis">{trUi("٢. تحليل المهارات")}</NavLink>
          <NavLink to="/roadmap">{trUi("٣. خطة التعلم")}</NavLink>
          <NavLink to="/recommendations">{trUi("٤. الدورات المقترحة")}</NavLink>
          <NavLink to="/mock-interviews">{trUi("٥. المقابلة التدريبية")}</NavLink>
        </nav>
        {children}
      </div>
    </section>
  )
}

export function Loading({ children = 'جاري تحميل البيانات...' }) {
  const { t: trUi } = useUiLocale()
  return <div className="cpai-notice" role="status"><LoaderCircle className="cpai-spin" size={20} /> {trUi(children)}</div>
}

export function ErrorNotice({ message, onRetry }) {
  const { t: trUi } = useUiLocale()

  if (!message) return null
  return (
    <div className="cpai-notice cpai-error" role="alert">
      <AlertCircle size={20} />
      <span>{trUi(message)}</span>
      {onRetry && <button type="button" className="cpai-button cpai-secondary" onClick={onRetry}>{trUi("إعادة المحاولة")}</button>}
    </div>
  )
}

export function ConsentField({ checked, onChange, disabled, children }) {
  return (
    <label className="cpai-consent">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} disabled={disabled} required />
      <span>{children}</span>
    </label>
  )
}

export function Status({ value }) {
  const { t: trUi } = useUiLocale()
  return <span className={'cpai-status cpai-status-' + value}>{trUi(statusNames[value] ?? value ?? '—')}</span>
}

export function Score({ value, label }) {
  const { t: trUi } = useUiLocale()

  const score = percentage(value)
  return (
    <div className="cpai-score">
      <div className="cpai-donut" style={{ '--score': (score ?? 0) + '%' }}>
        <div><strong dir="ltr">{score == null ? '—' : score + '%'}</strong></div>
      </div>
      <div><h2>{trUi(label)}</h2><p>{score == null ? trUi("لا تتوفر نسبة محسوبة.") : trUi("نتيجة تقديرية للتدريب والتعلم، وليست قرار توظيف.")}</p></div>
    </div>
  )
}

export function Pagination({ current, last, onChange, disabled }) {
  const { t: trUi } = useUiLocale()

  if (!last || last <= 1) return null
  return (
    <nav className="cpai-pagination" aria-label={trUi("صفحات السجل")}>
      <button className="cpai-button cpai-secondary" type="button" disabled={disabled || current <= 1} onClick={() => onChange(current - 1)}>{trUi("السابق")}</button>
      <span dir="ltr">{current} / {last}</span>
      <button className="cpai-button cpai-secondary" type="button" disabled={disabled || current >= last} onClick={() => onChange(current + 1)}>{trUi("التالي")}</button>
    </nav>
  )
}

export function TextList({ title, items, empty = 'لا توجد بيانات.' }) {
  const { t: trUi } = useUiLocale()

  const values = Array.isArray(items) ? items.filter((item) => typeof item === 'string') : []
  return (
    <div className="cpai-card cpai-list-card">
      <h3>{trUi(title)}</h3>
      {values.length ? <ul>{values.map((item, index) => <li key={index} dir="auto">{item}</li>)}</ul> : <p className="cpai-muted">{trUi(empty)}</p>}
    </div>
  )
}
