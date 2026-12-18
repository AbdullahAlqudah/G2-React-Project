import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Heart, Trash2 } from 'lucide-react'
import { CourseCard } from './FeaturedCourses'
import { changeWishlist, fetchWishlist } from './wishlistSlice'
import { signInForWishlist } from './wishlistSession'
import './wishlist.css'

function useWishlist() {
  const dispatch = useDispatch()
  const state = useSelector(state => state.wishlist)
  useEffect(() => {
    dispatch(fetchWishlist())
    const refresh = () => { if (document.visibilityState === 'visible') dispatch(fetchWishlist()) }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [dispatch])
  return { ...state, dispatch }
}

export function WishlistAction({ courseId }) {
  const { items, status, changingId, error, dispatch } = useWishlist()
  const saved = items.some(item => item.course_id === courseId)
  if (status === 'guest') return <Link className="wishlist-action" to={'/wishlist?course=' + courseId}><Heart size={18} /> Sign in to save</Link>
  if (status === 'error') return <div className="wishlist-inline-error" role="alert">{error?.message}
    <Link to="/wishlist">View wishlist</Link></div>
  return (
    <>
    <button type="button" className="wishlist-action" aria-pressed={saved} disabled={status !== 'success' || changingId !== null}
      onClick={() => dispatch(changeWishlist({ courseId, remove: saved }))}>
      <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
      {changingId === courseId ? 'Updating…' : status !== 'success' ? 'Checking wishlist…' : saved ? 'Remove from wishlist' : 'Save to wishlist'}
    </button>
      {status === 'success' && <Link className="wishlist-view" to="/wishlist">View wishlist</Link>}
    </>
  )
}

function StudentSignIn({ dispatch }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const submit = async event => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await signInForWishlist(email, password)
      setPassword('')
      dispatch(fetchWishlist())
    } catch (error) {
      setError(error.status === 422 ? 'Invalid credentials or unavailable account.' :
        error.status === 429 ? 'Too many attempts. Try again later.' : 'Unable to sign in. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }
  return (
    <form className="wishlist-sign-in" onSubmit={submit}>
      <h2>Sign in</h2>
      <p>Sign in with your student account to save and view courses.</p>
      <label>Email<input type="email" autoComplete="email" required maxLength={255} value={email} onChange={e => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
      {error && <p role="alert" className="wishlist-error">{error}</p>}
      <button className="cp-button" type="submit" disabled={loading}>{loading ? 'Signing in…' : 'Sign in'}</button>
    </form>
  )
}

export default function Wishlist() {
  const { items, status, changingId, error, dispatch } = useWishlist()
  const [params] = useSearchParams()
  const courseId = params.get('course')
  const returnCourse = courseId && /^[1-9][0-9]{0,18}$/.test(courseId) ? courseId : null
  return (
    <div className="market-landing wishlist-page">
      <title>Wishlist | CareerPath AI</title>
      <header className="cp-header"><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link>
        <Link to="/courses"><ArrowLeft size={17} /> Browse courses</Link></header>
      <main>
        <div className="wishlist-hero"><h1>Wishlist</h1><p>Keep track of courses you want to learn next.</p></div>
        {status === 'guest' ? <StudentSignIn dispatch={dispatch} /> :
          status === 'idle' || status === 'loading' ? <p className="cp-notice" role="status">Loading wishlist…</p> :
          status === 'error' ? <div className="cp-notice" role="alert">{error?.message}
            <button onClick={() => dispatch(fetchWishlist())}>Try again</button></div> :
          <>
            {returnCourse && <Link className="wishlist-return" to={'/courses/' + returnCourse}>Return to course <ArrowLeft size={16} /></Link>}
            <h2 className="wishlist-count">{items.length} saved {items.length === 1 ? 'course' : 'courses'}</h2>
            {!items.length ? <div className="wishlist-empty"><Heart size={38} /><h2>Your wishlist is empty</h2>
              <Link className="cp-button" to="/courses">Browse courses</Link></div> :
              <div className="cp-grid wishlist-grid">{items.map(item => (
                <div className="wishlist-item" key={item.course_id}>
                  {item.course ? <CourseCard course={item.course} /> : <div className="wishlist-unavailable"><h3>Course unavailable</h3><p>This saved course is no longer available.</p></div>}
                  <button className="wishlist-remove" type="button" disabled={changingId !== null}
                    aria-label={'Remove ' + (item.course?.title || 'unavailable course') + ' from wishlist'}
                    onClick={() => dispatch(changeWishlist({ courseId: item.course_id, remove: true }))}>
                    <Trash2 size={17} /> {changingId === item.course_id ? 'Removing…' : 'Remove'}
                  </button>
                </div>
              ))}</div>}
          </>}
      </main>
      <footer><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link></footer>
    </div>
  )
}
