import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useParams } from 'react-router-dom'
import { fetchAnalysisDetails, resetAnalysisState } from '../analysisSlice'
import StudentGate from '../components/StudentGate'
import SkillGapResults from '../components/SkillGapResults'
import { AiPage, ErrorNotice, Loading } from '../components/AiUi'

function DetailsContent({ id }) {
  const dispatch = useDispatch()
  const [attempt, setAttempt] = useState(0)
  const { result, loading, error } = useSelector((state) => state.analysis)

  useEffect(() => {
    const request = dispatch(fetchAnalysisDetails(id))
    return () => { request.abort(); dispatch(resetAnalysisState()) }
  }, [dispatch, id, attempt])

  return (
    <div className="cpai-stack">
      {loading && <Loading />}
      <ErrorNotice message={error} onRetry={() => setAttempt((value) => value + 1)} />
      {!loading && !error && result && String(result.id) === id && <SkillGapResults session={result} />}
    </div>
  )
}

export default function AnalysisDetailsPage() {
  const { t: trUi } = useUiLocale()

  const { id } = useParams()
  return (
    <AiPage title={trUi("نتيجة تحليل المهارات")} action={<Link to="/career-analysis/history" className="cpai-button cpai-secondary">{trUi("سجل التحليلات")}</Link>}>
      <StudentGate>{(profile) => <DetailsContent key={profile.id + ':' + id} id={id} />}</StudentGate>
    </AiPage>
  )
}
