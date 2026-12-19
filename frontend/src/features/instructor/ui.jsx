import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { instructorStatus } from './presentation'
import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, LoaderCircle } from 'lucide-react'

export function Heading({ title, children, description }) {
  const { t: trUi } = useUiLocale()

  return <header className="iw-heading">
    <div><h1 dir="auto">{trUi(title)}</h1>{description && <p dir="auto">{trUi(description)}</p>}</div>
    {children && <div className="iw-actions">{children}</div>}
  </header>
}

const errorLabels = {
  'Unauthenticated.': 'سجّل الدخول للمتابعة.',
  'The given data was invalid.': 'راجع الحقول المطلوبة.',
  'This action is unauthorized.': 'ليست لديك صلاحية لتنفيذ هذا الإجراء.',
  'Add a lesson before publishing the course.': 'أضف درسًا قبل نشر الدورة.',
  'Add at least one question before publishing.': 'أضف سؤالًا واحدًا على الأقل قبل نشر الاختبار.',
  'Quiz generation requires Gemini configuration on the server.': 'لم يتم إعداد Gemini على الخادم.',
  'Quiz generation timed out. Try again.': 'انتهت مهلة التوليد. حاول مرة أخرى.',
  'Quiz generation is unavailable or returned invalid questions. Try again.': 'تعذّر توليد الأسئلة. حاول مرة أخرى.',
  'Gemini is rate limiting requests. Try again shortly.': 'بلغ التوليد حدّ الطلبات. حاول بعد قليل.',
}

export function Problem({ error }) {
  const { t: trUi } = useUiLocale()

  if (!error) return null
  const messages = Object.values(error.errors ?? {}).flat()
  return <div className="iw-problem" role="alert">
    <AlertCircle size={18} />
    <div>{errorLabels[error.message] ? trUi(errorLabels[error.message]) : trUi(error.message ?? "تعذّر تنفيذ الطلب.")}
      {messages.length > 0 && <ul>{messages.map((message, index) => <li key={index} dir="auto">{errorLabels[message] ? trUi(errorLabels[message]) : trUi(message)}</li>)}</ul>}
    </div>
  </div>
}

export function Result({ query, children }) {
  const { t: trUi } = useUiLocale()

  if (query.isLoading || (!query.isError && !query.data)) return <div className="iw-empty" role="status"><LoaderCircle className="iw-spin" size={20} />{trUi(" جارٍ التحميل…")}</div>
  if (query.isError) return <div className="iw-panel"><Problem error={query.error} /><button onClick={query.refetch}>{trUi("إعادة المحاولة")}</button></div>
  return children(query.data)
}

export function LoadingButton({ pending, children, ...props }) {
  return <button {...props} disabled={pending || props.disabled}>
    {pending && <LoaderCircle className="iw-spin" size={15} aria-hidden="true" />}{children}
  </button>
}

export function Empty({ children }) {
  return <div className="iw-empty">{children}</div>
}

export function Notice({ icon: Icon, title, children }) {
  const { t: trUi } = useUiLocale()

  return <aside className="iw-notice"><strong>{Icon && <Icon size={18} />}{trUi(title)}</strong><p>{children}</p></aside>
}

export function Status({ value }) {
  const { language } = useUiLocale()
  const { status, label } = instructorStatus(value, language)
  return <span className={'iw-badge iw-' + status}>{label}</span>
}

export function Pager({ payload, page, setPage }) {
  const { t: trUi } = useUiLocale()

  const meta = payload?.meta ?? payload
  if (!meta || meta.last_page < 2 || !meta.last_page) return null
  return <nav className="iw-paging" aria-label={trUi("التنقّل بين الصفحات")}>
    <button aria-label={trUi("الصفحة السابقة")} disabled={page <= 1} onClick={() => setPage(page - 1)}><ChevronRight size={17} /></button>
    <span>{trUi("صفحة ")}{page}{trUi(" من ")}{meta.last_page}</span>
    <button aria-label={trUi("الصفحة التالية")} disabled={page >= meta.last_page} onClick={() => setPage(page + 1)}><ChevronLeft size={17} /></button>
  </nav>
}

export function Field({ label, children, wide = false }) {
  const { t: trUi } = useUiLocale()

  return <label className={wide ? 'iw-field iw-wide' : 'iw-field'}><span>{trUi(label)}</span>{children}</label>
}

export function Dialog({ title, onClose, children }) {
  const { t: trUi } = useUiLocale()

  const dialog = useRef(null)
  useEffect(() => {
    const node = dialog.current
    node.showModal()
    return () => node.close()
  }, [])
  return <dialog ref={dialog} aria-label={trUi(title)} onCancel={(event) => { event.preventDefault(); onClose() }}>
    <div className="iw-dialog"><header><h2>{trUi(title)}</h2><button type="button" onClick={onClose} aria-label={trUi("إغلاق")}>×</button></header>{children}</div>
  </dialog>
}

export function Confirm({ title, detail, onConfirm, onClose, danger = false }) {
  const { t: trUi } = useUiLocale()

  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)
  async function confirm() {
    setPending(true)
    setError(null)
    try {
      await onConfirm()
      onClose()
    } catch (failure) {
      setError(failure)
    } finally {
      setPending(false)
    }
  }
  return <Dialog title={trUi(title)} onClose={() => !pending && onClose()}>
    <p>{trUi(detail)}</p><Problem error={error} />
    <footer className="iw-actions"><button disabled={pending} onClick={onClose}>{trUi("إلغاء")}</button>
      <LoadingButton pending={pending} className={danger ? 'iw-danger' : 'iw-primary'} onClick={confirm}>{trUi("تأكيد")}</LoadingButton>
    </footer>
  </Dialog>
}
