import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Heart, Trash2 } from 'lucide-react'
import { CourseCard } from './FeaturedCourses'
import { changeWishlist, fetchWishlist } from './wishlistSlice'
import StudentSignIn from './StudentSignIn'
import { changeCart } from '../cart/cartSlice'
import './wishlist.css'

function useWishlist() {
  const dispatch = useDispatch()
  const [mounted, setMounted] = useState(false)
  const state = useSelector(state => state.wishlist)
  useEffect(() => {
    let active = true
    dispatch(fetchWishlist()).finally(() => { if (active) setMounted(true) })
    const refresh = () => { if (document.visibilityState === 'visible') dispatch(fetchWishlist()) }
    document.addEventListener('visibilitychange', refresh)
    return () => { active = false; document.removeEventListener('visibilitychange', refresh) }
  }, [dispatch])
  return { ...state, status: mounted ? state.status : 'loading', dispatch }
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

export default function Wishlist() {
  const { items, status, changingId, error, dispatch } = useWishlist()
  const [params] = useSearchParams()
  const cart = useSelector(state => state.cart)
  const [moveError, setMoveError] = useState('')
  const [moveSuccess, setMoveSuccess] = useState(false)
  const move = async courseId => {
    setMoveError('')
    setMoveSuccess(false)
    try {
      await dispatch(changeCart({ courseId, action: 'move' })).unwrap()
      dispatch(fetchWishlist())
      setMoveSuccess(true)
    } catch (error) {
      setMoveError(error?.message || 'Unable to move course.')
    }
  }
  const courseId = params.get('course')
  const returnCourse = courseId && /^[1-9][0-9]{0,18}$/.test(courseId) ? courseId : null
  return (
    <div className="market-landing wishlist-page">
      <title>Wishlist | CareerPath AI</title>
      <header className="cp-header"><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link>
        <Link to="/courses"><ArrowLeft size={17} /> Browse courses</Link></header>
      <main>
        <div className="wishlist-hero"><h1>Wishlist</h1><p>Keep track of courses you want to learn next.</p></div>
        {status === 'guest' ? <StudentSignIn onSuccess={() => dispatch(fetchWishlist())} /> :
          status === 'idle' || status === 'loading' ? <p className="cp-notice" role="status">Loading wishlist…</p> :
          status === 'error' ? <div className="cp-notice" role="alert">{error?.message}
            <button onClick={() => dispatch(fetchWishlist())}>Try again</button></div> :
          <>
            {returnCourse && <Link className="wishlist-return" to={'/courses/' + returnCourse}>Return to course <ArrowLeft size={16} /></Link>}
            {moveError && <p className="cp-notice" role="alert">{moveError}</p>}
            {moveSuccess && <p className="cp-notice" role="status">Course moved to cart. <Link to="/cart">View cart</Link></p>}
            <h2 className="wishlist-count">{items.length} saved {items.length === 1 ? 'course' : 'courses'}</h2>
            {!items.length ? <div className="wishlist-empty"><Heart size={38} /><h2>Your wishlist is empty</h2>
              <Link className="cp-button" to="/courses">Browse courses</Link></div> :
              <div className="cp-grid wishlist-grid">{items.map(item => (
                <div className="wishlist-item" key={item.course_id}>
                  {item.course ? <CourseCard course={item.course} /> : <div className="wishlist-unavailable"><h3>Course unavailable</h3><p>This saved course is no longer available.</p></div>}
                  {item.course && Number(item.course.price) > 0 && <button className="wishlist-move" type="button"
                    disabled={changingId !== null || cart.changingId !== null || cart.status === 'loading'}
                    onClick={() => move(item.course_id)}>{cart.changingId === item.course_id ? 'Moving…' : 'Move to cart'}</button>}
                  <button className="wishlist-remove" type="button" disabled={changingId !== null || cart.changingId !== null}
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
