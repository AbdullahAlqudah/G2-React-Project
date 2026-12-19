import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useOptionsQuery } from './instructorApi'
import { Field, LoadingButton, Problem } from './ui'
import { difficulties, levelLabels, questionTypes } from './presentation'

export function QuestionForm({ question, onSave, pending, error, onCancel, requireSkill }) {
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
      <Field label="نص السؤال" wide><textarea name="question" rows={3} defaultValue={question?.question ?? ''} maxLength={5000} required /></Field>
      <Field label="نوع السؤال"><select value={type} onChange={(event) => setType(event.target.value)}>
        {Object.entries(questionTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></Field>
      <Field label="المستوى"><select name="difficulty" defaultValue={question?.difficulty ?? 'beginner'}>
        {difficulties.map((level) => <option key={level} value={level}>{levelLabels[level]}</option>)}
      </select></Field>
      <Field label="الدرجة"><input name="marks" type="number" min="0.01" max="999999.99" step="0.01" defaultValue={question?.marks ?? 1} required /></Field>
      <Field label="المهارة"><select name="skill_id" defaultValue={question?.skill_id ?? ''} required={requireSkill} key={skills.data ? 'ready' : 'loading'}>
        <option value="">اختر مهارة</option>{skills.data?.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Field>
      {type === 'mcq' && <fieldset className="iw-wide iw-stack"><legend>خيارات الإجابة</legend>
        {options.map((option, index) => <div className="iw-option" key={index}>
          <input type="radio" name="correct-choice" value={index} checked={answerIndex === index} onChange={() => setAnswerIndex(index)} aria-label={'تحديد الخيار ' + (index + 1) + ' كإجابة صحيحة'} />
          <input value={option} maxLength={1000} required aria-label={'الخيار ' + (index + 1)} onChange={(event) => {
            setOptions(options.map((value, itemIndex) => itemIndex === index ? event.target.value : value))
          }} />
          <button disabled={options.length <= 2} aria-label={'حذف الخيار ' + (index + 1)} type="button" onClick={() => removeOption(index)}><Trash2 size={16} /></button>
        </div>)}
        <button className="iw-self-start" type="button" disabled={options.length >= 8} onClick={() => setOptions([...options, ''])}><Plus size={16} /> إضافة خيار</button>
      </fieldset>}
      {type === 'true_false' && <Field label="الإجابة الصحيحة" wide><select value={correct} onChange={(event) => setCorrect(event.target.value)} required>
        <option value="">اختر الإجابة الصحيحة</option><option value="true">صح</option><option value="false">خطأ</option>
      </select></Field>}
      {type === 'written' && <Field label="معايير التصحيح" wide><textarea name="grading_criteria" defaultValue={question?.grading_criteria ?? ''} rows={3} required /></Field>}
      <Field label="شرح الإجابة" wide><textarea name="explanation" defaultValue={question?.explanation ?? ''} rows={3} /></Field>
    </div>
    <Problem error={error ?? skills.error} />
    <footer className="iw-actions"><button type="button" onClick={onCancel}>إلغاء</button><LoadingButton className="iw-primary" pending={pending} type="submit">حفظ السؤال</LoadingButton></footer>
  </form>
}

export function QuestionPreview({ question, showAnswer = true }) {
  return <div className="iw-stack">
    <strong dir="auto">{question.question}</strong>
    {question.options?.length > 0 && <ol>{question.options.map((option, index) => <li key={index}>{String(option)}</li>)}</ol>}
    {showAnswer && (question.grading_criteria
      ? <p><strong>معايير التصحيح</strong> {question.grading_criteria}</p>
      : <p><strong>الإجابة الصحيحة</strong> {question.correct_answer?.map(String).join(', ') || '—'}</p>)}
    {showAnswer && question.explanation && <p>{question.explanation}</p>}
    <small>{question.marks} درجة · {levelLabels[question.difficulty]}</small>
  </div>
}
