import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useOptionsQuery } from './instructorApi'
import { Field, LoadingButton, Problem } from './ui'
import { difficulties, levelLabels, questionTypes } from './presentation'

export function QuestionForm({ question, onSave, pending, error, onCancel, requireSkill }) {
  const { t: trUi } = useUiLocale()

  const skills = useOptionsQuery('skills')
  const [type, setType] = useState(question?.type ?? 'mcq')
  const [options, setOptions] = useState(question?.type === 'mcq' ? question.options ?? ['', ''] : ['', ''])
  const [correct, setCorrect] = useState(String(question?.correct_answer?.[0] ?? ''))
  const [answerIndex, setAnswerIndex] = useState(() => Math.max(0, options.indexOf(question?.correct_answer?.[0])))

  function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    onSave({
      ...data,
      type,
      options: type === 'mcq' ? options.map((option) => option.trim()) : null,
      correct_answer: type === 'written' ? null : type === 'mcq' ? [options[answerIndex]?.trim()] : [correct === 'true'],
      grading_criteria: type === 'written' ? data.grading_criteria : null,
      skill_id: data.skill_id || null,
    })
  }

  function removeOption(index) {
    setOptions(options.filter((_, itemIndex) => itemIndex !== index))
    setAnswerIndex(answerIndex === index ? 0 : answerIndex - Number(answerIndex > index))
  }

  return <form className="iw-stack" onSubmit={submit}>
    <div className="iw-form-grid">
      <Field label={trUi("نص السؤال")} wide><textarea name="question" rows={3} defaultValue={question?.question ?? ''} maxLength={5000} required /></Field>
      <Field label={trUi("نوع السؤال")}><select value={type} onChange={(event) => setType(event.target.value)}>
        {Object.entries(questionTypes).map(([value, label]) => <option key={value} value={value}>{trUi(label)}</option>)}
      </select></Field>
      <Field label={trUi("المستوى")}><select name="difficulty" defaultValue={question?.difficulty ?? 'beginner'}>
        {difficulties.map((level) => <option key={level} value={level}>{trUi(levelLabels[level])}</option>)}
      </select></Field>
      <Field label={trUi("الدرجة")}><input name="marks" type="number" min="0.01" max="999999.99" step="0.01" defaultValue={question?.marks ?? 1} required /></Field>
      <Field label={trUi("المهارة")}><select name="skill_id" defaultValue={question?.skill_id ?? ''} required={requireSkill} key={skills.data ? 'ready' : 'loading'}>
        <option value="">{trUi("اختر مهارة")}</option>{skills.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Field>
      {type === 'mcq' && <fieldset className="iw-wide iw-stack"><legend>{trUi("خيارات الإجابة")}</legend>
        {options.map((option, index) => <div className="iw-option" key={index}>
          <input type="radio" name="correct-choice" value={index} checked={answerIndex === index} onChange={() => setAnswerIndex(index)} aria-label={trUi("تحديد الخيار ") + (index + 1) + trUi(" كإجابة صحيحة")} />
          <input value={option} maxLength={1000} required aria-label={trUi("الخيار ") + (index + 1)} onChange={(event) => {
            setOptions(options.map((value, itemIndex) => itemIndex === index ? event.target.value : value))
          }} />
          <button disabled={options.length <= 2} aria-label={trUi("حذف الخيار ") + (index + 1)} type="button" onClick={() => removeOption(index)}><Trash2 size={16} /></button>
        </div>)}
        <button className="iw-self-start" type="button" disabled={options.length >= 8} onClick={() => setOptions([...options, ''])}><Plus size={16} />{trUi(" إضافة خيار")}</button>
      </fieldset>}
      {type === 'true_false' && <Field label={trUi("الإجابة الصحيحة")} wide><select value={correct} onChange={(event) => setCorrect(event.target.value)} required>
        <option value="">{trUi("اختر الإجابة الصحيحة")}</option><option value="true">{trUi("صح")}</option><option value="false">{trUi("خطأ")}</option>
      </select></Field>}
      {type === 'written' && <Field label={trUi("معايير التصحيح")} wide><textarea name="grading_criteria" defaultValue={question?.grading_criteria ?? ''} rows={3} required /></Field>}
      <Field label={trUi("شرح الإجابة")} wide><textarea name="explanation" defaultValue={question?.explanation ?? ''} rows={3} /></Field>
    </div>
    <Problem error={error ?? skills.error} />
    <footer className="iw-actions"><button type="button" onClick={onCancel}>{trUi("إلغاء")}</button><LoadingButton className="iw-primary" pending={pending} type="submit">{trUi("حفظ السؤال")}</LoadingButton></footer>
  </form>
}

export function QuestionPreview({ question, showAnswer = true }) {
  const { t: trUi } = useUiLocale()

  return <div className="iw-stack">
    <strong dir="auto">{question.question}</strong>
    {question.options?.length > 0 && <ol>{question.options.map((option, index) => <li key={index}>{String(option)}</li>)}</ol>}
    {showAnswer && (question.grading_criteria
      ? <p><strong>{trUi("معايير التصحيح")}</strong> {question.grading_criteria}</p>
      : <p><strong>{trUi("الإجابة الصحيحة")}</strong> {question.correct_answer?.map(String).join(', ') || '—'}</p>)}
    {showAnswer && question.explanation && <p>{question.explanation}</p>}
    <small>{question.marks}{trUi(" درجة · ")}{trUi(levelLabels[question.difficulty])}</small>
  </div>
}
