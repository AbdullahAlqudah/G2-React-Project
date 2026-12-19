import { Briefcase, ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function CareerPathCard({ path }) {
  return (
    <article className="career-card">
      <div className="career-card-icon">
        <Briefcase size={26} />
      </div>

      <h2>{path.title}</h2>

      <p>{path.description}</p>

      <div className="career-card-footer">
        <span>{path.skills_count} مهارات مطلوبة</span>

        <Link
          to={`/career-paths/${path.id}`}
          className="career-link"
        >
          عرض التفاصيل
          <ArrowLeft size={16} />
        </Link>
      </div>
    </article>
  )
}