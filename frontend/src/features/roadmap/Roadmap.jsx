import { useEffect, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { Link } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, Clock, RefreshCw, Sparkles } from 'lucide-react'
import StudentSignIn from '../marketplace/StudentSignIn'
import { fetchRoadmap, generateRoadmap } from './roadmapSlice'
import './roadmap.css'

function Timeline({ roadmap }) {
  const names = Object.fromEntries(roadmap.steps.map(step => [step.skill_id, step.skill_name]))
  return <section className="rm-timeline">
    <div className="rm-summary">
      <div><h2>{roadmap.title}</h2><p>Saved {new Date(roadmap.created_at).toLocaleDateString()} · {roadmap.steps.length} steps</p></div>
      <span><Clock size={18} /> {roadmap.steps.reduce((sum, step) => sum + step.estimated_days, 0)} estimated days</span>
    </div>
    <p>AI-suggested order and time estimates. Adjust your study pace to your needs.</p>
    <ol className="rm-steps">{roadmap.steps.map(step => <li key={step.id}>
      <span className="rm-number">{step.position}</span>
      <article className="rm-step">
        <div className="rm-step-head"><h3>{step.skill_name}</h3><span className="rm-status">{({ pending: 'Pending', in_progress: 'In progress', completed: 'Completed' })[step.status] || step.status}</span></div>
        <div className="rm-meta"><span>Target: {step.required_level}</span><span><Clock size={15} /> {step.estimated_days} days</span></div>
        <p>{step.description}</p>
        {step.prerequisite_skill_ids.length > 0 && <p className="rm-prereqs">Learn first: {step.prerequisite_skill_ids.map(id => names[id]).join(', ')}</p>}
        <h4>Suggested learning resources</h4>
        {step.courses.length ? <ul className="rm-courses">{step.courses.map(({ id, course }) => <li key={id}>{course ? <Link to={'/courses/' + course.id}><div><strong>{course.title}</strong><small>{course.level} · {Number(course.price) === 0 ? 'Free' : '$' + course.price}</small></div><ArrowUpRight size={19} /></Link> : <span>Course no longer available</span>}</li>)}</ul> : <p className="rm-prereqs">No course assigned. Follow the suggested independent practice.</p>}
      </article>
    </li>)}</ol>
  </section>
}

export default function Roadmap() {
  const dispatch = useDispatch()
  const { status, data, error } = useSelector(state => state.roadmap)
  const [ready, setReady] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const refresh = () => { setConfirm(false); dispatch(fetchRoadmap()) }
  useEffect(() => {
    let active = true
    const request = dispatch(fetchRoadmap())
    request.finally(() => { if (active) setReady(true) })
    return () => { active = false; request.abort() }
  }, [dispatch])
  const busy = status === 'generating'
  const generate = () => { setConfirm(false); dispatch(generateRoadmap()) }
  const outstanding = data?.context.skills.filter(skill => skill.status !== 'met').length || 0
  return <div className="market-landing rm-page">
    <title>Personalized Roadmap | CareerPath AI</title>
    <header className="cp-header"><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link><Link to="/recommendations"><ArrowLeft size={17} /> Recommendations</Link></header>
    <main>
      <div className="wishlist-hero"><h1>Learning roadmap</h1><p>Build a step-by-step plan for your career goal.</p></div>
      {!ready || status === 'loading' || status === 'idle' ? <p className="cp-notice" role="status">Loading your roadmap…</p>
        : status === 'guest' ? <StudentSignIn onSuccess={refresh} />
        : status === 'error' ? <div className="cp-notice" role="alert">{error} <button onClick={refresh}>Try again</button></div>
        : data && <>
          <section className="rm-context">
            <div><h2>{data.context.career_path?.title || 'Choose your career goal'}</h2><p>{data.context.career_path ? outstanding + ' outstanding or unassessed skills' : 'Select a goal before generating a learning plan.'}</p></div>
            <Link to="/recommendations">{data.context.career_path ? 'Change career goal' : 'Set career goal'} <ArrowUpRight size={17} /></Link>
          </section>
          {data.context.career_path && <>
            {data.context.assessment !== 'assessed' && <p className="cp-notice">Some skills are not assessed yet. Your suggested roadmap starts from foundations where needed, not from assumed failed scores.</p>}
            {outstanding === 0 && <p className="cp-notice">{data.context.skills.length ? 'All current skill requirements are met.' : 'No required skills have been assigned to this goal yet.'}</p>}
            {outstanding > 20 && <p className="cp-notice">This goal has too many outstanding skills for a single roadmap (maximum 20).</p>}
            <div className="rm-actions">
              <button className="cp-button" disabled={busy || outstanding === 0 || outstanding > 20 || confirm} onClick={() => data.roadmap ? setConfirm(true) : generate()}><Sparkles size={18} />{busy ? 'Generating…' : data.roadmap ? 'Regenerate roadmap' : 'Generate roadmap'}</button>
              <button className="rm-refresh" disabled={busy} onClick={refresh}><RefreshCw size={16} /> Refresh</button>
              {busy && <p role="status">Building your learning plan. This may take up to a minute.</p>}
              {error && <p className="rm-error" role="alert">{error}</p>}
              {confirm && <div className="rm-confirm"><p>Generate a new plan? Your current active roadmap will be archived and the new plan starts with pending steps.</p><button className="cp-button" onClick={generate}>Confirm regeneration</button><button className="rm-refresh" onClick={() => setConfirm(false)}>Cancel</button></div>}
            </div>
            {data.roadmap ? <Timeline roadmap={data.roadmap} /> : !busy && <p className="cp-notice">Your roadmap will appear here after generation and will be saved to your account.</p>}
          </>}
        </>}
    </main>
    <footer><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link><Link to="/courses">Browse courses</Link></footer>
  </div>
}
