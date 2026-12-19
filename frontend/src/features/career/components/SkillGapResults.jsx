import { Link } from 'react-router-dom'
import { Score, TextList, Status } from './AiUi'

function SkillTags({ title, items, type }) {
  const values = Array.isArray(items) ? items : []
  return (
    <section className="cpai-card">
      <h3>{title} <span className="cpai-count">{values.length}</span></h3>
      <div className="cpai-tags">
        {values.length ? values.map((skill, index) => <span key={index} className={'cpai-tag cpai-tag-' + type} dir="auto">{skill}</span>) : <span className="cpai-muted">لا توجد مهارات في هذه القائمة.</span>}
      </div>
    </section>
  )
}

export default function SkillGapResults({ session }) {
  const gap = session.result?.skill_gap
  const cv = session.result?.cv_analysis
  const job = session.result?.job_analysis

  if (session.status !== 'completed' || !gap) {
    return <section className="cpai-card cpai-stack"><Status value={session.status} /><p>لا تتوفر نتيجة لهذا التحليل حالياً.</p><Link className="cpai-link" to="/career-analysis">بدء تحليل جديد</Link></section>
  }

  return (
    <div className="cpai-stack">
      <div className="cpai-card">
        <div className="cpai-card-top"><h2 dir="auto">{gap.target_title || job?.job_title || 'نتيجة التحليل'}</h2><Status value={session.status} /></div>
        <Score value={gap.match_score} label="نسبة تطابق المهارات المطلوبة" />
        <div className="cpai-stat-grid">
          <div><strong>{gap.total_required_skills ?? '—'}</strong><span>المهارات المطلوبة</span></div>
          <div><strong className="cpai-green">{gap.matched_count ?? '—'}</strong><span>المهارات المتطابقة</span></div>
          <div><strong className="cpai-red">{gap.missing_count ?? '—'}</strong><span>المهارات الناقصة</span></div>
        </div>
      </div>
      <div className="cpai-grid-two cpai-skill-grid">
        <SkillTags title="المهارات المتطابقة" items={gap.matched_skills} type="matched" />
        <SkillTags title="المهارات الناقصة" items={gap.missing_skills} type="missing" />
        <SkillTags title="المهارات الإضافية" items={gap.additional_skills} type="extra" />
      </div>
      {gap.preferred_skills_analysis?.total_required_skills > 0 && (
        <div className="cpai-stack">
          <h2>المهارات الإضافية المفضلة للوظيفة</h2>
          <div className="cpai-grid-two">
            <SkillTags title="متطابقة" items={gap.preferred_skills_analysis.matched_skills} type="matched" />
            <SkillTags title="ناقصة" items={gap.preferred_skills_analysis.missing_skills} type="missing" />
          </div>
        </div>
      )}
      {cv && (
        <details className="cpai-card cpai-review">
          <summary>ملخص السيرة الذاتية</summary>
          <div className="cpai-stack">
          <p dir="auto">{cv.summary || 'لا يوجد ملخص.'}</p>
          <div className="cpai-grid-two">
            <TextList title="المهارات التقنية" items={cv.technical_skills} />
            <TextList title="المهارات الشخصية" items={cv.soft_skills} />
          </div>
          {cv.suggested_career_paths?.length > 0 && <TextList title="مسارات مهنية مقترحة" items={cv.suggested_career_paths} />}
        </div>
        </details>
      )}
      {job && (
        <section className="cpai-card cpai-stack">
          <h2>متطلبات الوظيفة</h2>
          <p dir="auto">{job.summary}</p>
          {job.experience_required && <p dir="auto">{job.experience_required}</p>}
          <div className="cpai-grid-two">
            <TextList title="المسؤوليات" items={job.responsibilities} />
            <TextList title="المهارات الشخصية المطلوبة" items={job.soft_skills} />
          </div>
        </section>
      )}
      <div className="cpai-card cpai-card-top">
        <div><h3>خطوتك التالية</h3><p>استكشف مسارات التعلم والكورسات المتوفرة، أو جرّب مقابلة تدريبية.</p></div>
        <div className="cpai-actions">
          <Link className="cpai-button cpai-secondary" to="/roadmap">Learning Roadmap</Link>
          <Link className="cpai-button cpai-secondary" to="/recommendations">الكورسات المقترحة</Link>
          <Link className="cpai-button" to="/mock-interviews">ابدأ مقابلة</Link>
        </div>
      </div>
    </div>
  )
}
