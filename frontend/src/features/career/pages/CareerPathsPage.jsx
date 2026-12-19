import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { fetchCareerPaths } from '../careerSlice'
import CareerPathCard from '../components/CareerPathCard'

import '../career.css'

export default function CareerPathsPage() {
  const { t: trUi } = useUiLocale()

  const dispatch = useDispatch()

  const { paths, loading, error } = useSelector(
    (state) => state.career
  )

  useEffect(() => {
    dispatch(fetchCareerPaths())
  }, [dispatch])

  return (
    <section className="career-page">
      <div className="career-container">

        <div className="career-heading">
          <span className="career-label">{trUi("مستقبلك المهني")}</span>

          <h1>{trUi("اختر مسارك المهني")}</h1>

          <p>{trUi("اكتشف المسارات المهنية والمهارات التي تحتاجها للوصول إلى وظيفتك القادمة.")}</p>
        </div>

        {loading && (
          <div className="career-message">{trUi("جاري تحميل المسارات المهنية...")}</div>
        )}

        {!loading && error && (
          <div className="career-error">
            <p>{error}</p>

            <button
              className="career-button"
              onClick={() => dispatch(fetchCareerPaths())}
            >{trUi("إعادة المحاولة")}</button>
          </div>
        )}

        {!loading && !error && paths.length === 0 && (
          <div className="career-message">{trUi("لا توجد مسارات مهنية متاحة حالياً.")}</div>
        )}

        {!loading && !error && (
          <div className="career-grid">
            {paths.map((path) => (
              <CareerPathCard
                key={path.id}
                path={path}
              />
            ))}
          </div>
        )}

      </div>
    </section>
  )
}