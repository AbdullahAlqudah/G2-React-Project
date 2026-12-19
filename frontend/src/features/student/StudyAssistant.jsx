import { uiLocale } from '../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useRef, useState } from 'react'
import { Bot, Send, Trash2 } from 'lucide-react'
import { useStudyHistoryQuery, useSendStudyMessageMutation, useClearStudyHistoryMutation } from './studentApi'
import { aiError, requestId } from './aiRules'
import './student-ai.css'

const actions = { ask: 'سؤال عن الدرس', explain: 'اشرح الدرس', simplify: 'بسّط المفاهيم', examples: 'أعطني أمثلة', summarize: 'لخّص الدرس' }

export default function StudyAssistant({ userId, courseId, lessonId }) {
  const { language, t: trUi } = useUiLocale()

  const [page, setPage] = useState(1)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState(null)
  const [notice, setNotice] = useState(null)
  const [confirmClear, setConfirmClear] = useState(false)
  const [activeRequest, setActiveRequest] = useState(null)
  const retry = useRef(null)
  const history = useStudyHistoryQuery({ userId, courseId, lessonId, page })
  const [send, sending] = useSendStudyMessageMutation()
  const [clear, clearing] = useClearStudyHistoryMutation()
  const data = history.currentData
  const busy = sending.isLoading || clearing.isLoading || history.isFetching || !!activeRequest

  async function ask(action, message = '') {
    if (busy || !data?.available || (action === 'ask' && !message.trim())) return
    setError(null); setNotice(null)
    const text = message.trim()
    const previous = retry.current
    const id = previous?.action === action && previous?.message === text ? previous.id : requestId()
    retry.current = { id, action, message: text }
    setActiveRequest({ action, message: text })
    try {
      await send({ courseId, lessonId, data: { action, message: text, request_id: id } }).unwrap()
      retry.current = null
      if (action === 'ask') setDraft('')
      setPage(1)
      setNotice('تم حفظ إجابة المساعد.')
    } catch (failure) {
      // A network failure may mean the provider completed the turn; retry with
      // the same UUID. Known server failures permit a fresh request.
      if (failure.status !== 'NETWORK') retry.current = null
      setError(failure)
    } finally { setActiveRequest(null) }
  }

  async function clearAll() {
    setConfirmClear(false); setError(null); setNotice(null)
    try {
      await clear({ courseId, lessonId }).unwrap()
      retry.current = null
      setPage(1); setNotice('تم مسح سجل هذا الدرس.')
    } catch (failure) { setError(failure) }
  }

  return <section className="sl-panel sl-study-ai" aria-label={trUi("مساعد الدراسة")}>
    <div className="sl-heading"><div><h2><Bot size={24} />{trUi(" مساعد الدراسة بالذكاء الاصطناعي")}</h2><p>{trUi("اسأل عن الدرس الحالي أو اطلب شرحه وتبسيطه.")}</p></div>
      <button disabled={busy || !data} onClick={() => setConfirmClear(true)}><Trash2 size={16} />{trUi("مسح السجل")}</button></div>
    {confirmClear && <div role="group" aria-label={trUi("تأكيد مسح السجل")} className="sl-study-confirm">
      <p>{trUi("سيتم حذف سجل مساعد الدراسة لهذا الدرس فقط. لا يمكن التراجع عن ذلك.")}</p>
      <button disabled={busy} onClick={clearAll}>{trUi("تأكيد المسح")}</button><button onClick={() => setConfirmClear(false)}>{trUi("إلغاء")}</button>
    </div>}
    {history.isError && <div className="sl-problem" role="alert"><p>{aiError(history.error)}</p><button onClick={history.refetch}>{trUi("إعادة المحاولة")}</button></div>}
    {data && !data.available && <p role="status" className="sl-ai-notice">{trUi("الخدمة غير مهيأة حالياً. تستطيع مراجعة المحادثات المحفوظة.")}</p>}
    <div className="sl-study-shortcuts">
      {Object.entries(actions).filter(([key]) => key !== 'ask').map(([key, label]) =>
        <button key={key} disabled={busy || !data?.available} onClick={() => ask(key)}>{trUi(label)}</button>)}
    </div>
    <div className="sl-study-history" aria-label={trUi("سجل المحادثة")}>
      {!data && !history.isError && <p role="status">{trUi("جارٍ تحميل المحادثة…")}</p>}
      {data?.data.length === 0 && !activeRequest && <p className="sl-muted">{trUi("لا توجد محادثة لهذا الدرس بعد.")}</p>}
      {data?.data.map((turn) => <article className="sl-study-turn" key={turn.id}>
        <div className="sl-study-user"><small>{trUi("أنت")}</small><p dir="auto">{turn.message || actions[turn.action]}</p></div>
        <div className="sl-study-response"><small>CareerPath AI · {new Date(turn.created_at).toLocaleString(uiLocale(language))}</small><p dir="auto">{turn.answer}</p>
          {turn.suggestions?.length > 0 && <div className="sl-study-shortcuts">{turn.suggestions.map((suggestion, index) =>
            <button disabled={busy || !data.available} key={index} onClick={() => setDraft(suggestion)} dir="auto">{suggestion}</button>)}</div>}</div>
      </article>)}
      {activeRequest && <article className="sl-study-turn"><div className="sl-study-user"><small>{trUi("أنت")}</small><p dir="auto">{activeRequest.message || actions[activeRequest.action]}</p></div><div className="sl-study-response" role="status">{trUi("جارٍ إعداد الإجابة…")}</div></article>}
    </div>
    {data?.meta.last_page > 1 && <nav className="sl-pager" aria-label={trUi("صفحات المحادثة")}>
      <button disabled={busy || page >= data.meta.last_page} onClick={() => setPage((prev) => prev + 1)}>{trUi("محادثات أقدم")}</button>
      <span>{page} / {data.meta.last_page}</span><button disabled={busy || page <= 1} onClick={() => setPage((prev) => prev - 1)}>{trUi("الأحدث")}</button>
    </nav>}
    {notice && <p className="sl-ai-notice" role="status">{notice}</p>}
    {error && <div className="sl-problem" role="alert"><p>{aiError(error)}</p><button onClick={() => { history.refetch(); setError(null) }}>{trUi("تحديث السجل")}</button></div>}
    <form className="sl-study-form" onSubmit={(event) => { event.preventDefault(); void ask('ask', draft) }}>
      <label>{trUi("سؤالك")}<textarea rows={3} maxLength={2000} value={draft} onChange={(event) => setDraft(event.target.value)} disabled={busy || !data?.available} placeholder={trUi("ما الذي تريد فهمه؟")} /></label>
      <button type="submit" className="sl-primary" disabled={busy || !data?.available || !draft.trim()}><Send size={17} />{trUi("إرسال")}</button>
    </form>
    <small className="sl-muted">{trUi("يرسل المساعد نص الدرس والسؤال إلى Gemini لإنتاج إجابة تعليمية قد تحتوي أخطاء. لا تكتب معلومات شخصية أو سرية.")}</small>
  </section>
}
