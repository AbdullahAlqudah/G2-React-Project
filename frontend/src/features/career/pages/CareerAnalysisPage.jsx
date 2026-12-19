import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { updateAuthUser } from '../../auth/authSlice'
import { dev1Api } from '../../dev1/dataApi'
import { History, Sparkles } from 'lucide-react'
import CvUpload from '../components/CvUpload'
import CareerPicker from '../components/CareerPicker'
import StudentGate from '../components/StudentGate'
import { AiPage, ConsentField, ErrorNotice, Loading } from '../components/AiUi'
import { runCareerAnalysis, runJobAnalysis, clearAnalysisError, resetAnalysisState } from '../analysisSlice'

function AnalysisForm({ profile }) {
  const { t: trUi } = useUiLocale()

  const dispatch = useDispatch()
  const navigate = useNavigate()
  const { analyzing, error } = useSelector((state) => state.analysis)
  const [hasCv, setHasCv] = useState(profile.has_cv)
  const [uploading, setUploading] = useState(false)
  const [mode, setMode] = useState('career')
  const [careerId, setCareerId] = useState(String(profile.career_path_id ?? ''))
  const [jobDescription, setJobDescription] = useState('')
  const [consent, setConsent] = useState(false)

  const request = useRef(null)
  useEffect(() => {
    dispatch(resetAnalysisState())
    return () => {
      request.current?.abort()
      dispatch(resetAnalysisState())
    }
  }, [dispatch])

  const busy = analyzing || uploading
  const validTarget = mode === 'career'
    ? !!careerId
    : jobDescription.trim().length >= 30 && jobDescription.length <= 15000

  async function handleSubmit(event) {
    event.preventDefault()
    if (busy || !consent || !hasCv || !validTarget) return

    try {
      request.current = mode === 'career'
        ? dispatch(runCareerAnalysis({ careerPathId: Number(careerId), consent }))
        : dispatch(runJobAnalysis({ jobDescription: jobDescription.trim(), consent }))
      const session = await request.current.unwrap()
      setConsent(false)
      navigate('/career-analysis/' + session.id)
    } catch {
      // Redux displays the API error below the form.
    }
  }

  function changeMode(value) {
    setMode(value)
    setConsent(false)
    dispatch(clearAnalysisError())
  }

  return (
    <div className="cpai-grid-layout">
      <aside className="cpai-stack">
        <CvUpload hasCv={hasCv} onUploaded={() => {
          dispatch(updateAuthUser({ id: profile.id, has_cv: true }))
          dispatch(dev1Api.util.invalidateTags(['Profile']))
          setHasCv(true); setConsent(false)
        }} disabled={analyzing} onBusyChange={setUploading} />
        <div className="cpai-card cpai-stack">
          <h3>{trUi("كيف يعمل التحليل؟")}</h3>
          <ol className="cpai-steps">
            <li>{trUi("ارفع ملف PDF يحتوي على مهاراتك.")}</li>
            <li>{trUi("اختر مساراً مهنياً أو أدخل وصف وظيفة.")}</li>
            <li>{trUi("اعرف المهارات المتطابقة والناقصة لتحدد ما ستتعلمه.")}</li>
          </ol>
        </div>
      </aside>

      <form className="cpai-card cpai-stack" onSubmit={handleSubmit}>
        <h2><Sparkles size={23} />{trUi(" تحليل الفجوة المهارية")}</h2>
        <div className="cpai-choice" role="group" aria-label={trUi("نوع التحليل")}>
          <button type="button" aria-pressed={mode === 'career'} disabled={busy} onClick={() => changeMode('career')}>Career Path</button>
          <button type="button" aria-pressed={mode === 'job'} disabled={busy} onClick={() => changeMode('job')}>Job Description</button>
        </div>
        {mode === 'career' ? (
          <CareerPicker value={careerId} onChange={(value) => { setCareerId(value); setConsent(false) }} disabled={busy} />
        ) : (
          <div className="cpai-field">
            <label htmlFor="cpai-job">{trUi("وصف الوظيفة")}</label>
            <textarea id="cpai-job" value={jobDescription} onChange={(event) => { setJobDescription(event.target.value); setConsent(false) }} placeholder={trUi("الصق إعلان الوظيفة ومتطلبات المهارات هنا...")} rows={8} dir="auto" minLength={30} maxLength={15000} required disabled={busy} />
            <span className="cpai-muted">{jobDescription.length}{trUi(" / 15000 حرف (30 على الأقل)")}</span>
          </div>
        )}
        {!hasCv && <p className="cpai-notice">{trUi("ارفع سيرتك الذاتية قبل بدء التحليل.")}</p>}
        <ConsentField checked={consent} onChange={setConsent} disabled={busy}>{trUi("أوافق على إرسال ملف سيرتي الذاتية المحفوظ، وبيانات المسار أو وصف الوظيفة المحدد، إلى Google Gemini لتحليل المهارات. لا تضف معلومات شخصية غير ضرورية.")}</ConsentField>
        {analyzing && <Loading>{trUi("جاري تحليل المهارات باستخدام Gemini. قد يستغرق ذلك بعض الوقت...")}</Loading>}
        <ErrorNotice message={error} />
        <button className="cpai-button cpai-primary-wide" type="submit" disabled={busy || !hasCv || !validTarget || !consent}>
          {analyzing ? trUi("جاري التحليل...") : trUi("ابدأ التحليل")}
        </button>
      </form>
    </div>
  )
}

export default function CareerAnalysisPage() {
  const { t: trUi } = useUiLocale()

  return (
    <AiPage title={trUi("تحليل الفجوة المهارية")} description={trUi("قارن مهاراتك الحالية مع متطلبات الوظيفة، وحدد ما تحتاج لتعلمه.")} action={<Link className="cpai-button cpai-secondary" to="/career-analysis/history"><History size={18} />{trUi(" سجل التحليلات")}</Link>}>
      <StudentGate>{(profile) => <AnalysisForm key={profile.id} profile={profile} />}</StudentGate>
    </AiPage>
  )
}