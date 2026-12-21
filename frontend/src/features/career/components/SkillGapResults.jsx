import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { Link } from 'react-router-dom'
import { Score, TextList, Status } from './AiUi'

function SkillTags({ title, items, type }) {
  const { t: trUi } = useUiLocale()

  const values = Array.isArray(items) ? items : []
  return (
    <section className="cpai-card">
      <h3>{trUi(title)} <span className="cpai-count">{values.length}</span></h3>
      <div className="cpai-tags">
        {values.length ? values.map((skill, index) => <span key={index} className={'cpai-tag cpai-tag-' + type} dir="auto">{skill}</span>) : <span className="cpai-muted">{trUi("لا توجد مهارات في هذه القائمة.")}</span>}
      </div>
    </section>
  )
}

export default function SkillGapResults({ session }) {
  const { t: trUi } = useUiLocale()

  const gap = session.result?.skill_gap
  const cv = session.result?.cv_analysis
  const job = session.result?.job_analysis

  if (session.status === 'completed' && session.result?.analysis_mode === 'general') {
    const target = session.result.target ?? job
    const skills = target.required_skills
    return (
      <section className="cpai-card cpai-stack">
        <h2>{trUi("تحليل عام لمتطلبات الهدف")}</h2>
        <h3 dir="auto">{target.title || job?.job_title || trUi("وصف الوظيفة")}</h3>
        <p dir="auto">{target.summary}</p>
        <TextList title={trUi("المهارات المطلوبة")} items={skills} />
        {job && <>
          <TextList title={trUi("المهارات المفضلة")} items={job.preferred_skills} />
          <TextList title={trUi("المهارات الشخصية المطلوبة")} items={job.soft_skills} />
          <TextList title={trUi("المسؤوليات")} items={job.responsibilities} />
          <TextList title={trUi("المؤهلات المطلوبة")} items={[job.experience_required, job.education_required, job.seniority_level, ...job.certifications_required].filter(Boolean)} />
        </>}
        <h3>{trUi("إرشادات التعلم")}</h3>
        {skills.length > 0 ? <p>
          {trUi("اختر مهارة مطلوبة وتدرّب عليها في مشروع صغير. انتقل بعدها إلى المهارات المفضلة إن وُجدت.")}{' '}
          {trUi("مثال لمهارة يمكنك تطبيقها")} — <bdi>{skills[0]}</bdi>
        </p> : <p>{trUi("إذا لم تُذكر مهارات محددة، راجع وصف الهدف وحدد مهمة عملية للتدرّب عليها.")}</p>}
        <Link className="cpai-link" to="/courses">{trUi("تصفح الدورات")}</Link>
      </section>
    )
  }

  if (session.status !== 'completed' || !gap) {
    return <section className="cpai-card cpai-stack"><Status value={session.status} /><p>{trUi("لا تتوفر نتيجة لهذا التحليل حالياً.")}</p><Link className="cpai-link" to="/career-analysis">{trUi("بدء تحليل جديد")}</Link></section>
  }

  return (
    <div className="cpai-stack">
      <div className="cpai-card">
        <div className="cpai-card-top"><h2 dir="auto">{gap.target_title || job?.job_title || trUi("نتيجة التحليل")}</h2><Status value={session.status} /></div>
        <p>{trUi("تحليل مخصص بناءً على السيرة الذاتية")}</p>
        <Score value={gap.match_score} label={trUi("نسبة تطابق المهارات المطلوبة")} />
        <div className="cpai-stat-grid">
          <div><strong>{gap.total_required_skills ?? '—'}</strong><span>{trUi("المهارات المطلوبة")}</span></div>
          <div><strong className="cpai-green">{gap.matched_count ?? '—'}</strong><span>{trUi("المهارات المتطابقة")}</span></div>
          <div><strong className="cpai-red">{gap.missing_count ?? '—'}</strong><span>{trUi("المهارات الناقصة")}</span></div>
        </div>
      </div>
      <div className="cpai-grid-two cpai-skill-grid">
        <SkillTags title={trUi("المهارات المتطابقة")} items={gap.matched_skills} type="matched" />
        <SkillTags title={trUi("المهارات الناقصة")} items={gap.missing_skills} type="missing" />
        <SkillTags title={trUi("المهارات الإضافية")} items={gap.additional_skills} type="extra" />
      </div>
      {gap.preferred_skills_analysis?.total_required_skills > 0 && (
        <div className="cpai-stack">
          <h2>{trUi("المهارات الإضافية المفضلة للوظيفة")}</h2>
          <div className="cpai-grid-two">
            <SkillTags title={trUi("متطابقة")} items={gap.preferred_skills_analysis.matched_skills} type="matched" />
            <SkillTags title={trUi("ناقصة")} items={gap.preferred_skills_analysis.missing_skills} type="missing" />
          </div>
        </div>
      )}
      {cv && (
        <details className="cpai-card cpai-review">
          <summary>{trUi("ملخص السيرة الذاتية")}</summary>
          <div className="cpai-stack">
          <p dir="auto">{cv.summary || trUi("لا يوجد ملخص.")}</p>
          <div className="cpai-grid-two">
            <TextList title={trUi("المهارات التقنية")} items={cv.technical_skills} />
            <TextList title={trUi("المهارات الشخصية")} items={cv.soft_skills} />
          </div>
          {cv.suggested_career_paths?.length > 0 && <TextList title={trUi("مسارات مهنية مقترحة")} items={cv.suggested_career_paths} />}
        </div>
        </details>
      )}
      {job && (
        <section className="cpai-card cpai-stack">
          <h2>{trUi("متطلبات الوظيفة")}</h2>
          <p dir="auto">{job.summary}</p>
          {job.experience_required && <p dir="auto">{job.experience_required}</p>}
          <div className="cpai-grid-two">
            <TextList title={trUi("المسؤوليات")} items={job.responsibilities} />
            <TextList title={trUi("المهارات الشخصية المطلوبة")} items={job.soft_skills} />
          </div>
        </section>
      )}
      <div className="cpai-card cpai-card-top">
        <div><h3>{trUi("خطوتك التالية")}</h3><p>{trUi("استكشف مسارات التعلم والكورسات المتوفرة، أو جرّب مقابلة تدريبية.")}</p></div>
        <div className="cpai-actions">
          <Link className="cpai-button cpai-secondary" to="/roadmap">{trUi("Learning roadmap")}</Link>
          <Link className="cpai-button cpai-secondary" to="/recommendations">{trUi("الكورسات المقترحة")}</Link>
          <Link className="cpai-button" to="/mock-interviews">{trUi("ابدأ مقابلة")}</Link>
        </div>
      </div>
    </div>
  )
}
