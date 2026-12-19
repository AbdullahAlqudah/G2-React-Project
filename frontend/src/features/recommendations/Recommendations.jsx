import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { CourseCard } from '../marketplace/FeaturedCourses'
import StudentSignIn from '../marketplace/StudentSignIn'
import { fetchRecommendationContext, generateRecommendations, saveCareerGoal } from './recommendationsSlice'
import './recommendations.css'

function GoalPicker({ context, busy, save }) {
  const [id, setId] = useState(context.career_path?.id || '')
  return <form className="rec-goal" onSubmit={e => { e.preventDefault(); if (id) save(Number(id)) }}>
    <label>Career goal
      <select required value={id} disabled={busy} onChange={e => setId(e.target.value)}>
        <option value="">Select a career path</option>
        {context.career_paths.map(path => <option key={path.id} value={path.id}>{path.title}</option>)}
      </select>
    </label>
    <button className="cp-button cp-dark" type="submit" disabled={busy || !id || Number(id) === context.career_path?.id}>Save career goal</button>
    {id && Number(id) !== context.career_path?.id && <p className="rec-goal-note">Save your selection to update the skill profile and recommendations.</p>}
  </form>
}

function SkillGap({ context }) {
  return <section className="rec-skills">
    <div className="cp-section-head"><h2>Your skill profile</h2><span>Level: {context.student_level || 'Not assessed'}</span></div>
    <p>Saved career goal: <strong>{context.career_path.title}</strong></p>
    {context.assessment !== 'assessed' && <p className="cp-notice">Some or all skills have not been assessed. Recommendations for these skills start at beginner level; they do not represent a failed assessment.</p>}
    {!context.skills.length ? <p>No required skills have been assigned to this career path yet.</p> :
      <ul>{context.skills.map(skill => <li key={skill.id}><div><strong>{skill.name}</strong><small>Required: {skill.required_level}</small></div><div className="rec-skill-right"><span>{skill.score === null ? '—' : skill.score + '%'}</span><span className={'rec-skill-status rec-' + skill.status}>{({ met: 'Requirement met', missing: 'Skill gap', unassessed: 'Not assessed' })[skill.status]}</span></div></li>)}</ul>}
  </section>
}

function Results({ result }) {
  if (result.source === 'none') return <div className="cp-notice" role="status">No suitable unenrolled courses match your current skill needs. Explore the <Link to="/courses">course catalog</Link> for more options.</div>
  return <section className="rec-results" aria-label="Recommended courses">
    <h2>Recommended for you</h2>
    <p>AI-generated reasons may be imperfect. Course details and prices are from the catalog.</p>
    {[['free', 'Free courses'], ['paid', 'Paid courses']].map(([key, label]) => <section key={key} className="rec-group">
      <h3>{label}</h3>
      {result[key].length === 0 ? <p className="cp-notice">No suitable {key} courses available.</p> : <div className="cp-grid">{result[key].map(item => <div className="rec-card" key={item.course.id}>
        <CourseCard course={item.course} />
        <div className="rec-reason"><strong>Why this course?</strong><p>{item.reason}</p><small>Matching skills: {item.matching_skills.join(', ')}</small></div>
      </div>)}</div>}
    </section>)}
  </section>
}

export default function Recommendations() {
  const dispatch = useDispatch()
  const { context, result, status, error } = useSelector(state => state.recommendations)
  const [ready, setReady] = useState(false)
  const refresh = () => dispatch(fetchRecommendationContext())
  useEffect(() => {
    let active = true
    const request = dispatch(fetchRecommendationContext())
    request.finally(() => { if (active) setReady(true) })
    return () => { active = false; request.abort() }
  }, [dispatch])
  const busy = status === 'saving' || status === 'generating'
  return <div className="market-landing rec-page">
    <title>AI Course Recommendations | CareerPath AI</title>
    <header className="cp-header"><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link><Link to="/courses"><ArrowLeft size={17} /> Browse courses</Link></header>
    <main>
      <div className="wishlist-hero rec-hero"><h1>Course recommendations</h1><p>Find courses that match your skills and career goal.</p></div>
      {!ready || status === 'idle' || status === 'loading' ? <p className="cp-notice" role="status">Loading your learning context…</p> :
        status === 'guest' ? <StudentSignIn onSuccess={refresh} /> :
          status === 'error' ? <div className="cp-notice" role="alert">{error} <button onClick={refresh}>Try again</button></div> :
            context && <>
              {error && <div className="cp-notice" role="alert">{error} <button disabled={busy} onClick={refresh}>Refresh</button></div>}
              {!context.career_paths.length ? <p className="cp-notice">No career paths are available.</p> :
                <GoalPicker key={context.career_path?.id || 'none'} context={context} busy={busy} save={id => dispatch(saveCareerGoal(id))} />}
              {context.career_path && <>
                <SkillGap context={context} />
                <div className="rec-actions">
                  <p><Link to="/roadmap">View learning roadmap</Link></p>
                  <button type="button" className="cp-button" disabled={busy || !context.skills.length} onClick={() => dispatch(generateRecommendations())}><Sparkles size={18} /> {status === 'generating' ? 'Generating…' : result ? 'Regenerate recommendations' : 'Generate recommendations'}</button>
                  {status === 'generating' && <p role="status">Matching your skills with available courses. This may take up to a minute.</p>}
                  {status === 'saving' && <p role="status">Saving career goal…</p>}
                </div>
                {result && <Results result={result} />}
              </>}
            </>}
    </main>
    <footer><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link></footer>
  </div>
}
