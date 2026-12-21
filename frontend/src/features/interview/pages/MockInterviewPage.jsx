import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { History, MessageSquareText, Sparkles } from 'lucide-react'
import StudentGate from '../../career/components/StudentGate'
import CareerPicker from '../../career/components/CareerPicker'
import { AiPage, ConsentField, ErrorNotice, Loading } from '../../career/components/AiUi'
import { errorMessage } from '../../career/aiHelpers'
import { startInterview } from '../interviewApi'

function Setup({ profile }) {
  const { t: trUi } = useUiLocale()

  const navigate = useNavigate()
  const [careerId, setCareerId] = useState(String(profile.career_path_id ?? ''))
  const [level, setLevel] = useState('junior')
  const [type, setType] = useState('technical')
  const [count, setCount] = useState(5)
  const [consent, setConsent] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const mounted = useRef(false)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false } }, [])

  async function handleStart(event) {
    event.preventDefault()
    if (!careerId || !consent || loading) return
    setError('')
    setLoading(true)
    try {
      const session = await startInterview({
        career_path_id: Number(careerId),
        level,
        interview_type: type,
        questions_count: Number(count),
        consent,
      })
      if (mounted.current) navigate('/mock-interviews/' + session.id)
    } catch (failure) {
      if (mounted.current) setError(errorMessage(failure))
    } finally {
      if (mounted.current) setLoading(false)
    }
  }

  return (
    <div className="cpai-grid-layout">
      <aside className="cpai-card cpai-stack">
        <div className="cpai-feature-icon"><MessageSquareText size={30} /></div>
        <h2>{trUi("مقابلة تدريبية نصية")}</h2>
        <ol className="cpai-steps">
          <li>{trUi("اضبط مستوى المقابلة وعدد الأسئلة.")}</li>
          <li>{trUi("أجب عن الأسئلة واحداً تلو الآخر.")}</li>
          <li>{trUi("احصل على تقييم وتعليقات واقتراحات من Gemini.")}</li>
        </ol>
        <p className="cpai-muted">{trUi("المقابلة نصية لأغراض التدريب ولا تمثل قرار توظيف.")}</p>
      </aside>
      <form onSubmit={handleStart} className="cpai-card cpai-stack">
        <h2><Sparkles size={22} />{trUi(" إعداد المقابلة")}</h2>
        <CareerPicker value={careerId} onChange={setCareerId} disabled={loading} />
        <div className="cpai-grid-two">
          <div className="cpai-field">
            <label htmlFor="interview-level">{trUi("المستوى")}</label>
            <select id="interview-level" value={level} onChange={(event) => setLevel(event.target.value)} disabled={loading}>
              <option value="junior">{trUi("Junior")}</option><option value="mid">{trUi("Mid-level")}</option><option value="senior">{trUi("Senior")}</option>
            </select>
          </div>
          <div className="cpai-field">
            <label htmlFor="interview-type">{trUi("نوع المقابلة")}</label>
            <select id="interview-type" value={type} onChange={(event) => setType(event.target.value)} disabled={loading}>
              <option value="technical">{trUi("Technical")}</option><option value="hr">{trUi("HR")}</option><option value="mixed">{trUi("Mixed")}</option>
            </select>
          </div>
        </div>
        <div className="cpai-field">
          <label htmlFor="interview-count">{trUi("عدد الأسئلة")}</label>
          <select id="interview-count" value={count} onChange={(event) => setCount(Number(event.target.value))} disabled={loading}>
            <option value={5}>{trUi("5 أسئلة")}</option><option value={10}>{trUi("10 أسئلة")}</option><option value={15}>{trUi("15 سؤالاً")}</option>
          </select>
        </div>
        <ConsentField checked={consent} onChange={setConsent} disabled={loading}>{trUi("أوافق على إرسال إعدادات المقابلة إلى Google Gemini لتوليد الأسئلة. سيُطلب إذني مجدداً قبل إرسال إجاباتي للتقييم.")}</ConsentField>
        {loading && <Loading>{trUi("جاري توليد أسئلة المقابلة...")}</Loading>}
        <ErrorNotice message={error} />
        <button className="cpai-button cpai-primary-wide" type="submit" disabled={loading || !careerId || !consent}>{loading ? trUi("جاري إنشاء المقابلة...") : trUi("ابدأ المقابلة")}</button>
      </form>
    </div>
  )
}

export default function MockInterviewPage() {
  const { t: trUi } = useUiLocale()

  return (
    <AiPage title="AI Mock Interview" description={trUi("تدرّب على مقابلات العمل باستخدام أسئلة مخصصة لمسارك المهني.")} action={<Link className="cpai-button cpai-secondary" to="/mock-interviews/history"><History size={18} />{trUi(" سجل المقابلات")}</Link>}>
      <StudentGate>{(profile) => <Setup key={profile.id} profile={profile} />}</StudentGate>
    </AiPage>
  )
}
