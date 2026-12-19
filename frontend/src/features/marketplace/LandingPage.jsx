import { useMarketplaceLocale } from './theme/languageContext'
import { LanguageSwitch } from './theme/locale'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import {
  ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, BookOpen, ChevronDown,
  Heart, Menu, MessagesSquare, Route, ShoppingCart, Sparkles, X,
  CodeXml, Server, ChartNoAxesCombined, ShieldCheck, Layers, BrainCircuit, BriefcaseBusiness,
} from 'lucide-react'
import { fetchLanding } from './landingSlice'
import FeaturedCourses from './FeaturedCourses'
import illustration from './career-map.png'
import './landing.css'

const navigation = [
  ['courses', 'Courses'], ['paths', 'Career paths'], ['instructors', 'Instructors'], ['tools', 'AI tools'],
]

function Brand() {
  const { t } = useMarketplaceLocale()
  return (
    <a className="cp-brand" href="#top" aria-label={t("CareerPath AI home")}>
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="6" fill="currentColor" />
        <path d="M8 24h6v-6h6v-6h7M21 8l6 4-4 6" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <span dir="ltr">CareerPath <b>AI</b></span>
    </a>
  )
}

function Navbar() {
  const { t } = useMarketplaceLocale()
  const [open, setOpen] = useState(false)
  return (
    <header className="cp-header" onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}>
      <Brand />
      <nav id="landing-menu" aria-label={t("Main navigation")} className={open ? 'is-open' : ''}>
        {navigation.map(([id, label]) => (
          id === 'courses' ? <Link key={id} to="/courses" onClick={() => setOpen(false)}>{t(label)}</Link> : <a key={id} href={'#' + id} onClick={() => setOpen(false)}>{t(label)}</a>
        ))}
        <Link to="/wishlist" onClick={() => setOpen(false)}><Heart size={17} /> {t("Wishlist")}</Link>
        <Link to="/cart" onClick={() => setOpen(false)}><ShoppingCart size={17} /> {t("Cart")}</Link>
      </nav>
      <Link className="cp-button cp-dark" to="/courses" onClick={() => setOpen(false)}>
        {t("Browse courses")} <ArrowUpRight size={17} />
      </Link>
      <button className="cp-menu" aria-controls="landing-menu" aria-expanded={open}
        aria-label={open ? t('Close navigation') : t('Open navigation')} onClick={() => setOpen(!open)}>
        {open ? <X /> : <Menu />}
      </button>
    <LanguageSwitch /></header>
  )
}

function Hero() {
  const { t } = useMarketplaceLocale()
  return (
    <section className="cp-hero">
      <div>
        <div className="cp-kicker"><Sparkles size={17} /> {t("AI-guided learning")}</div>
        <h1>{t("Your next career")}<br /><em>{t("starts with a skill.")}</em></h1>
        <p>{t("Explore courses, see which skills a role requires, and practice for your next interview.")}</p>
        <div className="cp-actions">
          <Link className="cp-button" to="/roadmap">{t("Build my learning plan")} <ArrowUpRight size={17} /></Link>
          <Link to="/career-paths">{t("View career paths")} <ArrowRight size={17} /></Link>
        </div>
      </div>
      <img src={illustration} alt="" width="520" height="380" />
    </section>
  )
}

const careerIcons = {
  'AI Engineer': BrainCircuit,
  'Backend Developer': Server,
  'Cybersecurity Specialist': ShieldCheck,
  'Data Analyst': ChartNoAxesCombined,
  'Frontend Developer': CodeXml,
  'Full Stack Developer': Layers,
}

function CareerPaths({ paths }) {
  const { t } = useMarketplaceLocale()
  return (
    <section id="paths" className="cp-section">
      <h2>{t("Career paths")}</h2>
      {!paths.length && <p className="cp-notice">{t("No career paths are available yet.")}</p>}
      <div className="cp-grid">
        {paths.map((path) => {
          const Icon = careerIcons[path.title] || BriefcaseBusiness
          return (
            <details key={path.id}>
              <summary>
                <span className="cp-path-icon"><Icon size={24} strokeWidth={1.8} aria-hidden="true" /></span>
                <span className="cp-path-title">
                  <strong dir="auto">{t(path.title)}</strong>
                  {path.skills.length > 0 && <span className="cp-path-skills" dir="auto">{path.skills.slice(0, 3).join(' · ')}</span>}
                </span>
                <ChevronDown className="cp-path-chevron" size={18} aria-hidden="true" />
              </summary>
              <p dir="auto">{path.description}</p>
              <Link to={'/career-paths/' + path.id}>{t("View career paths")}</Link>
              {path.skills.length > 0 && <ul>{path.skills.map((name) => <li key={name}><bdi>{name}</bdi></li>)}</ul>}
            </details>
          )
        })}
      </div>
    </section>
  )
}

function Instructors({ people }) {
  const { t } = useMarketplaceLocale()
  return (
    <section id="instructors" className="cp-section">
      <h2>{t("Top instructors")}</h2>
      {!people.length && <p className="cp-notice">{t("No instructors have published courses yet.")}</p>}
      <div className="cp-people">
        {people.map((person) => (
          <div key={person.id}>
            <span aria-hidden="true">
              {person.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}
              {person.avatar_url && <img alt="" src={person.avatar_url} loading="lazy"
                onError={(event) => { event.currentTarget.hidden = true }} />}
            </span>
            <div><h3><Link to={'/instructors/' + person.id}>{person.name}</Link></h3>{person.courses_count} {person.courses_count === 1 ? t('course') : t('courses')}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

function Testimonials({ reviews }) {
  const { t } = useMarketplaceLocale()
  const [index, setIndex] = useState(0)
  if (!reviews.length) return null
  const current = index % reviews.length
  const review = reviews[current]
  const move = (step) => setIndex((current + reviews.length + step) % reviews.length)
  return (
    <section className="cp-reviews" aria-label={t("Student reviews")}>
      <div aria-live="polite">
        <small>{t("Student reviews \u00b7")} {review.rating} / 5</small>
        <blockquote>“{review.comment}”</blockquote>
        <p>{review.course_title}</p>
      </div>
      {reviews.length > 1 && (
        <div className="cp-controls">
          <button aria-label={t("Previous review")} onClick={() => move(-1)}><ArrowLeft size={18} /></button>
          {current + 1} / {reviews.length}
          <button aria-label={t("Next review")} onClick={() => move(1)}><ArrowRight size={18} /></button>
        </div>
      )}
    </section>
  )
}

function LearningTools() {
  const { t } = useMarketplaceLocale()
  return (
    <section className="cp-section" id="tools">
      <h2>{t("AI learning tools")}</h2>
      <div className="cp-grid">
        <article><Sparkles /><h3><Link to="/recommendations">{t("Course recommendations")}</Link></h3><p>{t("Find free and paid courses that match your skills and career goal.")}</p><Link to="/recommendations">{t("Get recommendations")} <ArrowRight size={16} /></Link></article>
        <article><Route /><h3><Link to="/roadmap">{t("Personalized Roadmap")}</Link></h3><p>{t("See how the skills you need fit into a learning plan for your target role.")}</p><Link to="/roadmap">{t("View learning roadmap")} <ArrowRight size={16} /></Link></article>
        <article><BookOpen /><h3><Link to="/student/courses">{t("AI Study Assistant")}</Link></h3><p>{t("Ask for examples and explanations while you work through a lesson.")}</p></article>
        <article><MessagesSquare /><h3><Link to="/mock-interviews">{t("AI Mock Interview")}</Link></h3><p>{t("Practice answering job-specific questions and get feedback on your answers.")}</p></article>
      </div>
    </section>
  )
}

export default function LandingPage() {
  const { t } = useMarketplaceLocale()
  const { status, data } = useSelector((state) => state.landing)
  const dispatch = useDispatch()
  useEffect(() => {
    if (status === 'idle') dispatch(fetchLanding())
  }, [dispatch, status])

  return (
    <div id="top" className="market-landing">
      <title>{t("CareerPath AI | Courses and career paths")}</title>
      <Navbar />
      <main>
        <Hero />
        {data ? (
          <>
            <CareerPaths paths={data.career_paths} />
            <FeaturedCourses />
            <LearningTools />
            <Instructors people={data.top_instructors} />
            <Testimonials reviews={data.testimonials} />
          </>
        ) : (
          <div className="cp-pending">
            <FeaturedCourses />
            <p id="paths">{t("Career paths \u00b7")} {status === 'error' ? t('Unavailable') : t('Loading…')}</p>
            <p id="instructors">{t("Top instructors \u00b7")} {status === 'error' ? t('Unavailable') : t('Loading…')}</p>
          </div>
        )}
        {!data && <LearningTools />}
        <div className="cp-cta">
          <h2>{t("Find your next course")}</h2>
          <Link className="cp-button" to="/courses">{t("Explore courses")} <ArrowUpRight size={18} /></Link>
        </div>
      </main>
      <footer><Brand /><Link to="/purchase-history">{t("Purchase history")}</Link><a href="#top">{t("Back to top")} <ArrowUp size={16} /></a></footer>
    </div>
  )
}
