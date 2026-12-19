import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Eye, EyeOff, AlertCircle, LoaderCircle, ChevronLeft, ChevronRight } from 'lucide-react'
import brandMark from '../../assets/dev1/brand-mark.png'

// Shared, scoped UI primitives for DEV 1.
export function Brand() {
  return <Link className="cp-brand" to="/"><img src={brandMark} alt="" /><span>CareerPath <b>AI</b></span></Link>
}

export function Button({ children, variant = 'primary', className = '', ...props }) {
  return <button className={'cp-btn cp-' + variant + ' ' + className} {...props}>{children}</button>
}

export function LinkButton({ children, variant = 'secondary', to, ...props }) {
  return <Link className={'cp-btn cp-' + variant} to={to} {...props}>{children}</Link>
}

export function Field({ label, name, value, onChange, type = 'text', icon: Icon, error, options, ...props }) {
  const [show, setShow] = useState(false)
  const inputProps = { name, value: value ?? '', onChange, 'aria-invalid': !!error, ...props }
  return <label className="cp-field">
    <span>{label}</span>
    <div className="cp-input-wrap">
      {options ? <select {...inputProps}>{options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
        : type === 'textarea' ? <textarea {...inputProps} />
          : <input {...inputProps} type={type === 'password' && show ? 'text' : type} />}
      {type === 'password' ? <button type="button" className="cp-input-icon" aria-label={show ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'} onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}</button>
        : Icon && <span className="cp-input-icon" aria-hidden="true"><Icon /></span>}
    </div>
    {error && <small className="cp-error-text">{Array.isArray(error) ? error.join('، ') : error}</small>}
  </label>
}

export function Notice({ error, success, children }) {
  if (!error && !success && !children) return null
  const message = error?.message || (typeof error === 'string' ? error : '')
  return <div className={'cp-notice ' + (error ? 'cp-notice-error' : success ? 'cp-notice-success' : '')} role={error ? 'alert' : 'status'}>
    {error && <AlertCircle size={20} />}<div>{message || success || children}
      {error?.errors && Object.entries(error.errors).map(([key, value]) => <div key={key}>{Array.isArray(value) ? value.join('، ') : value}</div>)}
    </div>
  </div>
}

export function Loading() { return <div className="cp-state" role="status"><LoaderCircle className="cp-spin" /> جارٍ التحميل...</div> }
export function Empty({ children = 'لا توجد نتائج.' }) { return <div className="cp-state">{children}</div> }
export function Failure({ error, retry }) { return <div className="cp-state"><Notice error={error} />{retry && <Button variant="secondary" onClick={retry}>إعادة المحاولة</Button>}</div> }

const statuses = {
  active: ['نشط', 'success'], blocked: ['موقوف', 'danger'], pending: ['قيد المراجعة', 'warning'], approved: ['مقبول', 'success'],
  rejected: ['مرفوض', 'danger'], suspended: ['موقوف', 'danger'], published: ['منشورة', 'success'], draft: ['مسودة', 'neutral'],
  paid: ['مؤكدة', 'success'], failed: ['فشلت', 'danger'], cancelled: ['ملغاة', 'neutral'], refunded: ['مستردة', 'neutral'],
  visible: ['ظاهر', 'success'], hidden: ['مخفي', 'danger'], completed: ['مكتمل', 'success'], in_progress: ['قيد المعالجة', 'warning'],
}
export function Status({ value, text }) {
  const [label, color] = statuses[value] || [value || '—', 'neutral']
  return <span className={'cp-pill cp-pill-' + color}>{text || label}</span>
}


export function Table({ columns, rows }) {
  return <div className="cp-table-wrap"><table className="cp-table"><thead><tr>{columns.map(c => <th key={c.label}>{c.label}</th>)}</tr></thead>
    <tbody>{rows.map((row, index) => <tr key={row.id ?? index}>{columns.map(c => <td key={c.label}>{c.render(row)}</td>)}</tr>)}</tbody></table>
    {!rows.length && <Empty />}
  </div>
}
export function Pagination({ meta, onPage }) {
  if (!meta || meta.last_page <= 1) return null
  return <div className="cp-pagination"><Button variant="secondary" disabled={meta.current_page <= 1} onClick={() => onPage(meta.current_page - 1)}><ChevronRight size={17}/>السابق</Button>
    <span>{meta.current_page} / {meta.last_page}</span><Button variant="secondary" disabled={meta.current_page >= meta.last_page} onClick={() => onPage(meta.current_page + 1)}>التالي<ChevronLeft size={17}/></Button></div>
}
