import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import StudentGate from '../../career/components/StudentGate'
import { AiPage, ErrorNotice, Loading, Status, Pagination } from '../../career/components/AiUi'
import { dateLabel, errorMessage, percentage } from '../../career/aiHelpers'
import { getInterviews } from '../interviewApi'

function HistoryContent() {
  const { language, t: trUi } = useUiLocale()

  const [data, setData] = useState(null)
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    getInterviews(page)
      .then((response) => { if (active) setData(response) })
      .catch((failure) => { if (active) setError(errorMessage(failure)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [page, attempt])

  function changePage(value) {
    setError('')
    setLoading(true)
    setPage(value)
  }

  const interviews = data?.data ?? []
  return (
    <div className="cpai-stack">
      {loading && <Loading />}
      <ErrorNotice message={error} onRetry={() => { setError(''); setLoading(true); setAttempt((value) => value + 1) }} />
      {!loading && !error && !interviews.length && <div className="cpai-card cpai-muted">{trUi("لا توجد مقابلات سابقة.")}</div>}
      {!loading && !error && interviews.map((interview) => {
        const score = percentage(interview.final_score)
        return (
          <article key={interview.id} className="cpai-card cpai-history-row">
            <div><h3 dir="auto">{interview.career_path || 'Mock Interview'} #{interview.id}</h3><p>{dateLabel(interview.created_at, language)} · {interview.answered_count} / {interview.questions_count}</p></div>
            <div className="cpai-actions">
              <Status value={interview.status} />
              {score != null && <strong dir="ltr">{score}%</strong>}
              <Link className="cpai-button cpai-secondary" to={'/mock-interviews/' + interview.id}>{interview.status === 'completed' ? trUi("عرض التقييم") : interview.status === 'in_progress' ? trUi("متابعة المقابلة") : trUi("عرض الحالة")}</Link>
            </div>
          </article>
        )
      })}
      <Pagination current={data?.meta?.current_page ?? page} last={data?.meta?.last_page ?? 1} onChange={changePage} disabled={loading} />
    </div>
  )
}

export default function InterviewHistoryPage() {
  const { t: trUi } = useUiLocale()

  return (
    <AiPage title={trUi("سجل المقابلات")} description={trUi("تابع المقابلات غير المكتملة وراجع تقييماتك السابقة.")} action={<Link className="cpai-button" to="/mock-interviews">{trUi("مقابلة جديدة")}</Link>}>
      <StudentGate>{(profile) => <HistoryContent key={profile.id} />}</StudentGate>
    </AiPage>
  )
}
