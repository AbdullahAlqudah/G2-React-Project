import { Link } from 'react-router-dom'
import { Score, TextList } from '../../career/components/AiUi'

export default function InterviewEvaluation({ session }) {
  const evaluation = session.evaluation
  if (!evaluation) return <div className="cpai-card">التقييم غير متاح لهذه المقابلة.</div>

  return (
    <div className="cpai-stack">
      <section className="cpai-card cpai-stack">
        <Score value={session.final_score ?? evaluation.final_score} label="نتيجة المقابلة التدريبية" />
        <p dir="auto">{evaluation.summary}</p>
        <div className="cpai-actions"><Link to="/mock-interviews" className="cpai-button">مقابلة جديدة</Link></div>
        <p className="cpai-muted" dir="ltr">{evaluation.total_score ?? '—'} / {evaluation.max_score ?? '—'}</p>
      </section>
      <div className="cpai-grid-three">
        <TextList title="نقاط القوة" items={evaluation.strengths} />
        <TextList title="نقاط تحتاج إلى تحسين" items={evaluation.weaknesses} />
        <TextList title="التوصيات" items={evaluation.recommendations} />
      </div>
      <h2>مراجعة الإجابات</h2>
      {(evaluation.question_evaluations ?? []).map((item) => {
        const question = session.questions?.find((entry) => entry.id === item.question_id)
        const answer = session.answers?.find((entry) => entry.question_id === item.question_id)
        return (
          <details key={item.question_id} className="cpai-card cpai-review">
            <summary><span>السؤال {item.question_id}</span><span className="cpai-score-chip" dir="ltr">{item.score} / 10</span></summary>
            <div className="cpai-stack">
            {question && <p className="cpai-question" dir="auto">{question.question}</p>}
            {answer && <div><h4>إجابتك</h4><p className="cpai-answer-text" dir="auto">{answer.answer}</p></div>}
            <div><h4>AI Feedback</h4><p dir="auto">{item.feedback}</p></div>
            <div className="cpai-improvement"><h4>إجابة مقترحة</h4><p dir="auto">{item.improved_answer}</p></div>
          </div>
          </details>
        )
      })}
      <div className="cpai-actions">
        <Link to="/mock-interviews" className="cpai-button">مقابلة جديدة</Link>
        <Link to="/mock-interviews/history" className="cpai-button cpai-secondary">سجل المقابلات</Link>
      </div>
    </div>
  )
}
