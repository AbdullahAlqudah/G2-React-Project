import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Bot } from 'lucide-react'
import { useGradeCourseAttemptMutation, useGradePlacementAttemptMutation } from './studentApi'
import { aiError } from './aiRules'
import './student-ai.css'

export function AiGradingPanel({ attempt, onUpdate, onRefresh }) {
  const { t: trUi } = useUiLocale()

  const [gradeCourse, course] = useGradeCourseAttemptMutation()
  const [gradePlacement, placement] = useGradePlacementAttemptMutation()
  const [error, setError] = useState(null)
  const progress = attempt.ai_grading
  const busy = course.isLoading || placement.isLoading

  async function requestGrade() {
    setError(null)
    try {
      const grade = attempt.type === 'placement' ? gradePlacement : gradeCourse
      const result = await grade({ attemptId: attempt.id }).unwrap()
      onUpdate(result.data)
    } catch (failure) { setError(failure) }
  }

  if (!progress) return null
  return <section className="sl-panel sl-ai-grading">
    <h2><Bot size={21} />{trUi(" تقييم الإجابات الكتابية")}</h2>
    <p>{progress.status === 'unsupported' ? trUi("تنسيق التقييم السابق غير متوافق؛ تواصل مع المسؤول.") :
      progress.status === 'complete' ? trUi("تم إنهاء التقييم. العلامة الكتابية صادرة عن الذكاء الاصطناعي وليست مراجعة بشرية.") :
        trUi("يُرسل النص الكتابي ومعايير التصحيح المحفوظة إلى Gemini. لا توجد علامة نهائية حتى يكتمل التقييم.")}</p>
    {progress.total > 0 && <div className="sl-progress"><div><span>{trUi("الإجابات التي تم تقييمها")}</span><strong>{progress.evaluated} / {progress.total}</strong></div>
      <progress aria-label={trUi("تقدّم التقييم الكتابي")} max={progress.total} value={progress.evaluated} /></div>}
    {error && <p className="sl-problem" role="alert">{aiError(error)}</p>}
    {busy && <p role="status">{trUi("جارٍ تصحيح الإجابات الكتابية…")}</p>}
    {attempt.status === 'submitted' && <div className="sl-player-actions">
      <button className="sl-primary" disabled={busy || !progress.can_grade} onClick={requestGrade}>{busy ? trUi("جارٍ التقييم…") : progress.evaluated ? trUi("متابعة التصحيح") : trUi("طلب التصحيح بالذكاء الاصطناعي")}</button>
      <button disabled={busy} onClick={onRefresh}>{trUi("تحديث الحالة")}</button>
    </div>}
    {attempt.status === 'submitted' && progress.can_grade && progress.evaluated > 0 && <small>{trUi("يتم التصحيح على دفعات صغيرة. تابع حتى تكتمل جميع الإجابات.")}</small>}
  </section>
}

export function RevisionSkills({ attempt }) {
  const { t: trUi } = useUiLocale()

  return attempt.status === 'graded' && attempt.revision_skills?.length > 0 ? <section className="sl-panel">
    <h2>{trUi("مهارات مقترحة للمراجعة")}</h2><p className="sl-muted">{trUi("اقتراحات مبنية على نتائج المهارات المقاسة، وليست حكماً نهائياً على مستوى إتقانك.")}</p>
    <ul className="sl-list">{attempt.revision_skills.map((item, index) => <li key={index}><strong dir="auto">{item.name}</strong><span dir="ltr">{item.percentage}%</span></li>)}</ul>
  </section> : null
}

export function WrittenFeedback({ feedback }) {
  const { t: trUi } = useUiLocale()

  return <div className="sl-review-explanation sl-written-feedback">
    <strong><Bot size={17} />{trUi(" ملاحظات الذكاء الاصطناعي")}</strong><p dir="auto">{feedback.feedback}</p>
    {feedback.mistakes?.length > 0 && <><h4>{trUi("الأخطاء والنواقص")}</h4><ul>{feedback.mistakes.map((item, index) => <li key={index} dir="auto">{item}</li>)}</ul></>}
    {feedback.suggested_answer && <><h4>{trUi("إجابة مقترحة")}</h4><p dir="auto">{feedback.suggested_answer}</p></>}
    {feedback.revision_topics?.length > 0 && <><h4>{trUi("مواضيع للمراجعة")}</h4><ul>{feedback.revision_topics.map((item, index) => <li key={index} dir="auto">{item}</li>)}</ul></>}
  </div>
}
