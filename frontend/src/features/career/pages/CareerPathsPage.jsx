import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'

import { fetchCareerPaths } from '../careerSlice'
import CareerPathCard from '../components/CareerPathCard'

import '../career.css'

export default function CareerPathsPage() {
  const dispatch = useDispatch()

  const { paths, loading, error } = useSelector(
    (state) => state.career
  )

  useEffect(() => {
    dispatch(fetchCareerPaths())
  }, [dispatch])

  return (
    <section className="career-page" dir="rtl">
      <div className="career-container">

        <div className="career-heading">
          <span className="career-label">مستقبلك المهني</span>

          <h1>اختر مسارك المهني</h1>

          <p>
            اكتشف المسارات المهنية والمهارات التي تحتاجها
            للوصول إلى وظيفتك القادمة.
          </p>
        </div>

        {loading && (
          <div className="career-message">
            جاري تحميل المسارات المهنية...
          </div>
        )}

        {!loading && error && (
          <div className="career-error">
            <p>{error}</p>

            <button
              className="career-button"
              onClick={() => dispatch(fetchCareerPaths())}
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {!loading && !error && paths.length === 0 && (
          <div className="career-message">
            لا توجد مسارات مهنية متاحة حالياً.
          </div>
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