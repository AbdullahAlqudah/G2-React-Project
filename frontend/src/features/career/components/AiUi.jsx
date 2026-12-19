import { Link, NavLink } from 'react-router-dom'
import { AlertCircle, ArrowRight, LoaderCircle } from 'lucide-react'
import { statusNames, percentage } from '../aiHelpers'
import '../careerAi.css'

export function AiPage({ title, description, action, children }) {
  return (
    <section className="cpai-page" dir="rtl">
      <div className="cpai-container">
        <header className="cpai-heading">
          <div>
            <Link className="cpai-back" to="/career-paths"><ArrowRight size={17} /> المسارات المهنية</Link>
            <h1>{title}</h1>
            {description && <p>{description}</p>}
          </div>
          {action}
        </header>
        <nav className="cpai-journey" aria-label="رحلة التطوير المهني">
          <NavLink to="/career-paths">١. المسار المهني</NavLink>
          <NavLink to="/career-analysis">٢. تحليل المهارات</NavLink>
          <NavLink to="/roadmap">٣. خطة التعلم</NavLink>
          <NavLink to="/recommendations">٤. الدورات المقترحة</NavLink>
          <NavLink to="/mock-interviews">٥. المقابلة التدريبية</NavLink>
        </nav>
        {children}
      </div>
    </section>
  )
}

export function Loading({ children = 'جاري تحميل البيانات...' }) {
  return <div className="cpai-notice" role="status"><LoaderCircle className="cpai-spin" size={20} /> {children}</div>
}

export function ErrorNotice({ message, onRetry }) {
  if (!message) return null
  return (
    <div className="cpai-notice cpai-error" role="alert">
      <AlertCircle size={20} />
      <span>{message}</span>
      {onRetry && <button type="button" className="cpai-button cpai-secondary" onClick={onRetry}>إعادة المحاولة</button>}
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
  return <span className={'cpai-status cpai-status-' + value}>{statusNames[value] ?? value ?? '—'}</span>
}

export function Score({ value, label }) {
  const score = percentage(value)
  return (
    <div className="cpai-score">
      <div className="cpai-donut" style={{ '--score': (score ?? 0) + '%' }}>
        <div><strong dir="ltr">{score == null ? '—' : score + '%'}</strong></div>
      </div>
      <div><h2>{label}</h2><p>{score == null ? 'لا تتوفر نسبة محسوبة.' : 'نتيجة تقديرية للتدريب والتعلم، وليست قرار توظيف.'}</p></div>
    </div>
  )
}

export function Pagination({ current, last, onChange, disabled }) {
  if (!last || last <= 1) return null
  return (
    <nav className="cpai-pagination" aria-label="صفحات السجل">
      <button className="cpai-button cpai-secondary" type="button" disabled={disabled || current <= 1} onClick={() => onChange(current - 1)}>السابق</button>
      <span dir="ltr">{current} / {last}</span>
      <button className="cpai-button cpai-secondary" type="button" disabled={disabled || current >= last} onClick={() => onChange(current + 1)}>التالي</button>
    </nav>
  )
}

export function TextList({ title, items, empty = 'لا توجد بيانات.' }) {
  const values = Array.isArray(items) ? items.filter((item) => typeof item === 'string') : []
  return (
    <div className="cpai-card cpai-list-card">
      <h3>{title}</h3>
      {values.length ? <ul>{values.map((item, index) => <li key={index} dir="auto">{item}</li>)}</ul> : <p className="cpai-muted">{empty}</p>}
    </div>
  )
}
