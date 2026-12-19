import MarketplaceHeader from '../marketplace/theme/MarketplaceHeader'
import { useMarketplaceLocale } from '../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock, RefreshCw, Sparkles } from 'lucide-react'
import StudentSignIn from '../marketplace/StudentSignIn'
import { fetchRoadmap, generateRoadmap } from './roadmapSlice'
import './roadmap.css'

function Timeline({ roadmap }) {
  const { t, language } = useMarketplaceLocale()
  const names = Object.fromEntries(roadmap.steps.map(step => [step.skill_id, step.skill_name]))
  return <section className="rm-timeline">
    <div className="rm-summary">
      <div><h2>{roadmap.title}</h2><p>{t("Saved")} {new Date(roadmap.created_at).toLocaleDateString(language)} · {roadmap.steps.length} {t("steps")}</p></div>
      <span><Clock size={18} /> {roadmap.steps.reduce((sum, step) => sum + step.estimated_days, 0)} {t("estimated days")}</span>
    </div>
    <p>{t("AI-suggested order and time estimates. Adjust your study pace to your needs.")}</p>
    <ol className="rm-steps">{roadmap.steps.map(step => <li key={step.id}>
      <span className="rm-number">{step.position}</span>
      <article className="rm-step">
        <div className="rm-step-head"><h3>{step.skill_name}</h3><span className="rm-status">{({ pending: t('Pending'), in_progress: t('In progress'), completed: t('Completed') })[step.status] || step.status}</span></div>
        <div className="rm-meta"><span>{t("Target:")} {t(step.required_level)}</span><span><Clock size={15} /> {step.estimated_days} {t("days")}</span></div>
        <p>{step.description}</p>
        {step.prerequisite_skill_ids.length > 0 && <p className="rm-prereqs">{t("Learn first:")} {step.prerequisite_skill_ids.map(id => names[id]).join(', ')}</p>}
        <h4>{t("Suggested learning resources")}</h4>
        {step.courses.length ? <ul className="rm-courses">{step.courses.map(({ id, course }) => <li key={id}>{course ? <Link to={'/courses/' + course.id}><div><strong>{course.title}</strong><small>{t(course.level)} · {Number(course.price) === 0 ? t('Free') : '$' + course.price}</small></div><ArrowUpRight size={19} /></Link> : <span>{t("Course no longer available")}</span>}</li>)}</ul> : <p className="rm-prereqs">{t("No course assigned. Follow the suggested independent practice.")}</p>}
      </article>
    </li>)}</ol>
  </section>
}

export default function Roadmap() {
  const { t } = useMarketplaceLocale()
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
    <title>{t("Personalized Roadmap | CareerPath AI")}</title>
    <MarketplaceHeader />
    <main>
      <div className="wishlist-hero"><h1>{t("Learning roadmap")}</h1><p>{t("Build a step-by-step plan for your career goal.")}</p></div>
      {!ready || status === 'loading' || status === 'idle' ? <p className="cp-notice" role="status">{t("Loading your roadmap\u2026")}</p>
        : status === 'guest' ? <StudentSignIn onSuccess={refresh} />
        : status === 'error' ? <div className="cp-notice" role="alert">{t(error)} <button onClick={refresh}>{t("Try again")}</button></div>
        : data && <>
          <section className="rm-context">
            <div><h2>{t(data.context.career_path?.title || 'Choose your career goal')}</h2><p>{data.context.career_path ? outstanding + ' ' + t('outstanding or unassessed skills') : t('Select a goal before generating a learning plan.')}</p></div>
            <Link to="/recommendations">{data.context.career_path ? t('Change career goal') : t('Set career goal')} <ArrowUpRight size={17} /></Link>
          </section>
          {data.context.career_path && <>
            {data.context.assessment !== 'assessed' && <p className="cp-notice">{t("Some skills are not assessed yet. Your suggested roadmap starts from foundations where needed, not from assumed failed scores.")}</p>}
            {outstanding === 0 && <p className="cp-notice">{data.context.skills.length ? t('All current skill requirements are met.') : t('No required skills have been assigned to this goal yet.')}</p>}
            {outstanding > 20 && <p className="cp-notice">{t("This goal has too many outstanding skills for a single roadmap (maximum 20).")}</p>}
            <div className="rm-actions">
              <button className="cp-button" disabled={busy || outstanding === 0 || outstanding > 20 || confirm} onClick={() => data.roadmap ? setConfirm(true) : generate()}><Sparkles size={18} />{busy ? t('Generating…') : data.roadmap ? t('Regenerate roadmap') : t('Generate roadmap')}</button>
              <button className="rm-refresh" disabled={busy} onClick={refresh}><RefreshCw size={16} /> {t("Refresh")}</button>
              {busy && <p role="status">{t("Building your learning plan. This may take up to a minute.")}</p>}
              {error && <p className="rm-error" role="alert">{t(error)}</p>}
              {confirm && <div className="rm-confirm"><p>{t("Generate a new plan? Your current active roadmap will be archived and the new plan starts with pending steps.")}</p><button className="cp-button" onClick={generate}>{t("Confirm regeneration")}</button><button className="rm-refresh" onClick={() => setConfirm(false)}>{t("Cancel")}</button></div>}
            </div>
            {data.roadmap ? <Timeline roadmap={data.roadmap} /> : !busy && <p className="cp-notice">{t("Your roadmap will appear here after generation and will be saved to your account.")}</p>}
          </>}
        </>}
    </main>
    <footer><Link className="cp-brand" to="/"><span dir="ltr">CareerPath <b>AI</b></span></Link><Link to="/courses">{t("Browse courses")}</Link></footer>
  </div>
}
