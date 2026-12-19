import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { Briefcase, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function CareerPathCard({ path }) {
  const { t: trUi } = useUiLocale()

  return (
    <article className="career-card">
      <div className="career-card-icon">
        <Briefcase size={26} />
      </div>

      <h2>{path.title}</h2>

      <p>{path.description}</p>

      <div className="career-card-footer">
        <span>{path.skills_count}{trUi(" مهارات مطلوبة")}</span>

        <Link
          to={`/career-paths/${path.id}`}
          className="career-link"
        >{trUi("عرض التفاصيل")}<ArrowLeft size={16} />
        </Link>
      </div>
    </article>
  )
}