import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, BookOpen, ChevronDown,
  Heart, Menu, MessagesSquare, Route, ShoppingCart, Sparkles, X,
} from 'lucide-react'
import { fetchLanding } from './landingSlice'
import FeaturedCourses from './FeaturedCourses'
import illustration from './learning-steps.svg'
import './landing.css'

const navigation = [
  ['courses', 'Courses'], ['paths', 'Career paths'], ['instructors', 'Instructors'], ['tools', 'AI tools'],
]

function Brand() {
  return (
    <a className="cp-brand" href="#top" aria-label="CareerPath AI home">
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <rect width="36" height="36" rx="11" fill="currentColor" />
        <path d="M8 24h6v-6h6v-6h7M21 8l6 4-4 6" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"/>
      </svg>
      <span>CareerPath <b>AI</b></span>
    </a>
  )
}

function Navbar() {
  const [open, setOpen] = useState(false)
  return (
    <header className="cp-header" onKeyDown={(event) => { if (event.key === 'Escape') setOpen(false) }}>
      <Brand />
      <nav id="landing-menu" aria-label="Main navigation" className={open ? 'is-open' : ''}>
        {navigation.map(([id, label]) => (
          id === 'courses' ? <Link key={id} to="/courses" onClick={() => setOpen(false)}>{label}</Link> : <a key={id} href={'#' + id} onClick={() => setOpen(false)}>{label}</a>
        ))}
        <Link to="/wishlist" onClick={() => setOpen(false)}><Heart size={17} /> Wishlist</Link>
        <Link to="/cart" onClick={() => setOpen(false)}><ShoppingCart size={17} /> Cart</Link>
      </nav>
      <Link className="cp-button cp-dark" to="/courses" onClick={() => setOpen(false)}>
        Browse courses <ArrowUpRight size={17} />
      </Link>
      <button className="cp-menu" aria-controls="landing-menu" aria-expanded={open}
        aria-label={open ? 'Close navigation' : 'Open navigation'} onClick={() => setOpen(!open)}>
        {open ? <X /> : <Menu />}
      </button>
    </header>
  )
}

function Hero() {
  return (
    <section className="cp-hero">
      <div>
        <div className="cp-kicker"><Sparkles size={17} /> AI-guided learning</div>
        <h1>Build skills for<br />your <em>next role.</em></h1>
        <p>Explore courses, see which skills a role requires, and practice for your next interview.</p>
        <div className="cp-actions">
          <Link className="cp-button" to="/courses">Explore courses <ArrowDown size={17} /></Link>
          <a href="#paths">View career paths <ArrowRight size={17} /></a>
        </div>
      </div>
      <img src={illustration} alt="" width="520" height="380" />
    </section>
  )
}

function CareerPaths({ paths }) {
  return (
    <section id="paths" className="cp-section">
      <h2>Career paths</h2>
      {!paths.length && <p className="cp-notice">No career paths are available yet.</p>}
      <div className="cp-grid">
        {paths.map((path) => (
          <details key={path.id}>
            <summary>{path.title} <ChevronDown size={18} /></summary>
            <p>{path.description}</p>
            {path.skills.length > 0 && <ul>{path.skills.map((name) => <li key={name}>{name}</li>)}</ul>}
          </details>
        ))}
      </div>
    </section>
  )
}

function Instructors({ people }) {
  return (
    <section id="instructors" className="cp-section">
      <h2>Top instructors</h2>
      {!people.length && <p className="cp-notice">No instructors have published courses yet.</p>}
      <div className="cp-people">
        {people.map((person) => (
          <div key={person.id}>
            <span aria-hidden="true">
              {person.name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('')}
              {person.avatar_url && <img alt="" src={person.avatar_url} loading="lazy"
                onError={(event) => { event.currentTarget.hidden = true }} />}
            </span>
            <div><h3><Link to={'/instructors/' + person.id}>{person.name}</Link></h3>{person.courses_count} {person.courses_count === 1 ? 'course' : 'courses'}</div>
          </div>
        ))}
      </div>
    </section>
  )
}

function Testimonials({ reviews }) {
  const [index, setIndex] = useState(0)
  if (!reviews.length) return null
  const current = index % reviews.length
  const review = reviews[current]
  const move = (step) => setIndex((current + reviews.length + step) % reviews.length)
  return (
    <section className="cp-reviews" aria-label="Student reviews">
      <div aria-live="polite">
        <small>Student reviews · {review.rating} / 5</small>
        <blockquote>“{review.comment}”</blockquote>
        <p>{review.course_title}</p>
      </div>
      {reviews.length > 1 && (
        <div className="cp-controls">
          <button aria-label="Previous review" onClick={() => move(-1)}><ArrowLeft size={18} /></button>
          {current + 1} / {reviews.length}
          <button aria-label="Next review" onClick={() => move(1)}><ArrowRight size={18} /></button>
        </div>
      )}
    </section>
  )
}

function LearningTools() {
  return (
    <section className="cp-section" id="tools">
      <h2>AI learning tools</h2>
      <div className="cp-grid">
        <article><Sparkles /><h3><Link to="/recommendations">Course recommendations</Link></h3><p>Find free and paid courses that match your skills and career goal.</p><Link to="/recommendations">Get recommendations <ArrowRight size={16} /></Link></article>
        <article><Route /><h3><Link to="/roadmap">Personalized Roadmap</Link></h3><p>See how the skills you need fit into a learning plan for your target role.</p><Link to="/roadmap">View learning roadmap <ArrowRight size={16} /></Link></article>
        <article><BookOpen /><h3>AI Study Assistant</h3><p>Ask for examples and explanations while you work through a lesson.</p></article>
        <article><MessagesSquare /><h3>AI Mock Interview</h3><p>Practice answering job-specific questions and get feedback on your answers.</p></article>
      </div>
    </section>
  )
}

export default function LandingPage() {
  const { status, data } = useSelector((state) => state.landing)
  const dispatch = useDispatch()
  useEffect(() => {
    if (status === 'idle') dispatch(fetchLanding())
  }, [dispatch, status])

  return (
    <div id="top" className="market-landing">
      <title>CareerPath AI | Courses and career paths</title>
      <Navbar />
      <main>
        <Hero />
        <FeaturedCourses />
        {data ? (
          <>
            <CareerPaths paths={data.career_paths} />
            <Instructors people={data.top_instructors} />
            <Testimonials reviews={data.testimonials} />
          </>
        ) : (
          <div className="cp-pending">
            <p id="paths">Career paths · {status === 'error' ? 'Unavailable' : 'Loading…'}</p>
            <p id="instructors">Top instructors · {status === 'error' ? 'Unavailable' : 'Loading…'}</p>
          </div>
        )}
        <LearningTools />
        <div className="cp-cta">
          <h2>Find your next course</h2>
          <Link className="cp-button" to="/courses">Explore courses <ArrowUpRight size={18} /></Link>
        </div>
      </main>
      <footer><Brand /><Link to="/purchase-history">Purchase history</Link><a href="#top">Back to top <ArrowUp size={16} /></a></footer>
    </div>
  )
}
