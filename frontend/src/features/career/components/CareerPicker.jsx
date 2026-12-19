import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { getCareerPaths } from '../careerApi'
import { errorMessage } from '../aiHelpers'
import { ErrorNotice } from './AiUi'

export default function CareerPicker({ value, onChange, disabled }) {
  const { t: trUi } = useUiLocale()

  const [paths, setPaths] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    getCareerPaths()
      .then((data) => { if (active) setPaths(data) })
      .catch((failure) => { if (active) setError(errorMessage(failure)) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [attempt])

  return (
    <div className="cpai-field">
      <label htmlFor="cpai-career">{trUi("المسار المهني")}</label>
      <select id="cpai-career" value={value} onChange={(event) => onChange(event.target.value)} disabled={disabled || loading || !!error} required>
        <option value="">{loading ? trUi("جاري تحميل المسارات...") : trUi("اختر المسار المهني")}</option>
        {paths.map((path) => <option key={path.id} value={path.id}>{path.title}</option>)}
      </select>
      <ErrorNotice message={error} onRetry={() => { setError(''); setLoading(true); setAttempt((previous) => previous + 1) }} />
    </div>
  )
}
