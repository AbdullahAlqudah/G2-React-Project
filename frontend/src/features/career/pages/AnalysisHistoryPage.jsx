import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { fetchAnalysisHistory, resetAnalysisState } from '../analysisSlice'
import StudentGate from '../components/StudentGate'
import { AiPage, Loading, ErrorNotice, Pagination, Status } from '../components/AiUi'
import { dateLabel, percentage } from '../aiHelpers'

function HistoryContent() {
  const dispatch = useDispatch()
  const [page, setPage] = useState(1)
  const [attempt, setAttempt] = useState(0)
  const { history, pagination, loading, error } = useSelector((state) => state.analysis)

  useEffect(() => {
    const request = dispatch(fetchAnalysisHistory(page))
    return () => { request.abort(); dispatch(resetAnalysisState()) }
  }, [dispatch, page, attempt])

  return (
    <div className="cpai-stack">
      {loading && <Loading />}
      <ErrorNotice message={error} onRetry={() => setAttempt((value) => value + 1)} />
      {!loading && !error && !history.length && <div className="cpai-card cpai-muted">لا توجد تحليلات سابقة.</div>}
      {!loading && !error && history.map((session) => {
        const gap = session.result?.skill_gap
        const score = percentage(gap?.match_score)
        return (
          <article className="cpai-card cpai-history-row" key={session.id}>
            <div>
              <h3 dir="auto">{gap?.target_title || (session.input?.target_type === 'job_description' ? 'Job Description' : 'Career Path')} #{session.id}</h3>
              <p>{dateLabel(session.created_at)}</p>
            </div>
            <div className="cpai-actions">
              <Status value={session.status} />
              {score != null && <strong dir="ltr">{score}%</strong>}
              <Link className="cpai-button cpai-secondary" to={'/career-analysis/' + session.id}>عرض التفاصيل</Link>
            </div>
          </article>
        )
      })}
      <Pagination current={pagination.current_page} last={pagination.last_page} onChange={setPage} disabled={loading} />
    </div>
  )
}

export default function AnalysisHistoryPage() {
  return (
    <AiPage title="سجل التحليلات" description="ارجع إلى نتائج تحليل المهارات السابقة." action={<Link className="cpai-button" to="/career-analysis">تحليل جديد</Link>}>
      <StudentGate>{(profile) => <HistoryContent key={profile.id} />}</StudentGate>
    </AiPage>
  )
}
