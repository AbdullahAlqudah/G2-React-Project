import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { fetchAnalysisHistory, resetAnalysisState } from '../analysisSlice'
import StudentGate from '../components/StudentGate'
import { AiPage, Loading, ErrorNotice, Pagination, Status } from '../components/AiUi'
import { dateLabel, percentage } from '../aiHelpers'

function HistoryContent() {
  const { language, t: trUi } = useUiLocale()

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
      {!loading && !error && !history.length && <div className="cpai-card cpai-muted">{trUi("لا توجد تحليلات سابقة.")}</div>}
      {!loading && !error && history.map((session) => {
        const gap = session.result?.skill_gap
        const score = percentage(gap?.match_score)
        return (
          <article className="cpai-card cpai-history-row" key={session.id}>
            <div>
              <h3 dir="auto">{session.result?.target?.title || session.result?.job_analysis?.job_title || gap?.target_title || (session.input?.target_type === 'job_description' ? trUi("وصف الوظيفة") : trUi("مسار مهني"))} #{session.id}</h3>
              {session.status === 'completed' && <p>{trUi(session.result?.analysis_mode === 'general' ? "تحليل عام لمتطلبات الهدف" : "تحليل مخصص بناءً على السيرة الذاتية")}</p>}
              <p>{dateLabel(session.created_at, language)}</p>
            </div>
            <div className="cpai-actions">
              <Status value={session.status} />
              {score != null && <strong dir="ltr">{score}%</strong>}
              <Link className="cpai-button cpai-secondary" to={'/career-analysis/' + session.id}>{trUi("عرض التفاصيل")}</Link>
            </div>
          </article>
        )
      })}
      <Pagination current={pagination.current_page} last={pagination.last_page} onChange={setPage} disabled={loading} />
    </div>
  )
}

export default function AnalysisHistoryPage() {
  const { t: trUi } = useUiLocale()

  return (
    <AiPage title={trUi("سجل التحليلات")} description={trUi("ارجع إلى نتائج تحليل المهارات السابقة.")} action={<Link className="cpai-button" to="/career-analysis">{trUi("تحليل جديد")}</Link>}>
      <StudentGate>{(profile) => <HistoryContent key={profile.id} />}</StudentGate>
    </AiPage>
  )
}
