import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ShoppingCart, Trash2 } from 'lucide-react'
import { CourseCover } from '../marketplace/FeaturedCourses'
import StudentSignIn from '../marketplace/StudentSignIn'
import { changeCart, fetchCart } from './cartSlice'
import { startCheckout } from '../payment/checkoutSlice'
import './cart.css'

function useCart() {
  const dispatch = useDispatch()
  const [mounted, setMounted] = useState(false)
  const state = useSelector(state => state.cart)
  useEffect(() => {
    let active = true
    dispatch(fetchCart()).finally(() => { if (active) setMounted(true) })
    const refresh = () => { if (document.visibilityState === 'visible') dispatch(fetchCart()) }
    document.addEventListener('visibilitychange', refresh)
    return () => { active = false; document.removeEventListener('visibilitychange', refresh) }
  }, [dispatch])
  return { ...state, status: mounted ? state.status : 'loading', dispatch }
}

export function CartAction({ courseId }) {
  const { data, status, changingId, error, dispatch } = useCart()
  const inCart = data?.items.some(item => item.course_id === courseId)
  if (status === 'guest') return <Link className="cp-button details-enroll" to={'/cart?course=' + courseId}>Sign in to add to cart</Link>
  if (status === 'error') return <div className="cart-inline-error" role="alert">{error?.message}<button onClick={() => dispatch(fetchCart())}>Try again</button></div>
  return (
    <>
      {inCart ? <Link className="cp-button details-enroll" to="/cart"><ShoppingCart size={17} /> View cart</Link> :
        <button className="cp-button details-enroll" type="button" disabled={status !== 'success' || changingId !== null}
          onClick={() => dispatch(changeCart({ courseId, action: 'add' }))}>
          {changingId === courseId ? 'Adding…' : status === 'success' ? 'Add to cart' : 'Checking cart…'}
        </button>}
      {error && <p className="cart-inline-error" role="alert">{error.message}</p>}
    </>
  )
}

const statusLabel = { unavailable: 'Course unavailable', free: 'Now free — use free Enrollment', enrolled: 'Already enrolled' }

export default function Cart() {
  const { data, status, error, changingId, dispatch } = useCart()
  const { startStatus, startError } = useSelector(state => state.checkout)
  const dialog = useRef(null)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])
  const clear = async () => {
    dialog.current?.close()
    setNotice('')
    try {
      await dispatch(changeCart({ action: 'clear' })).unwrap()
      setNotice('Cart cleared.')
    } catch { /* Redux provides the error state. */ }
  }
  const checkout = async () => {
    try {
      const result = await dispatch(startCheckout()).unwrap()
      window.location.assign(result.checkout_url)
    } catch { /* Redux provides the error state. */ }
  }
  const [params] = useSearchParams()
  const courseId = params.get('course')
  const returnCourse = courseId && /^[1-9][0-9]{0,18}$/.test(courseId) ? courseId : null
  return (
    <div className="market-landing cart-page">
      <title>Cart | CareerPath AI</title>
      <header className="cp-header"><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link>
        <Link to="/courses"><ArrowLeft size={17} /> Browse courses</Link></header>
      <main>
        <div className="wishlist-hero"><h1>Shopping cart</h1><p>Review the courses you want to purchase.</p></div>
        {status === 'guest' ? <StudentSignIn onSuccess={() => dispatch(fetchCart())} /> :
          status === 'idle' || status === 'loading' ? <p role="status" className="cp-notice">Loading cart…</p> :
          status === 'error' ? <div className="cp-notice" role="alert">{error?.message}
            <button onClick={() => dispatch(fetchCart())}>Try again</button></div> :
          <>
            {returnCourse && <Link className="wishlist-return" to={'/courses/' + returnCourse}>Return to course</Link>}
            {error && <p role="alert" className="cp-notice">{error.message} <button onClick={() => dispatch(fetchCart())}>Refresh cart</button></p>}
            <div className="cart-layout">
              <section aria-labelledby="cart-items-heading">
                <div className="cart-items-head"><h2 id="cart-items-heading">{data.items.length} {data.items.length === 1 ? 'course' : 'courses'} in cart</h2>
                  {data.items.length > 0 && <button className="cart-remove" type="button" disabled={changingId !== null || startStatus === 'loading'} onClick={() => dialog.current?.showModal()}>{changingId === 'clear' ? 'Clearing…' : 'Clear cart'}</button>}
                </div>
                {!data.items.length ? <div className="wishlist-empty"><ShoppingCart size={38} /><h2>Your cart is empty</h2>
                  <Link className="cp-button" to="/courses">Browse courses</Link><Link to="/wishlist">View wishlist</Link></div> :
                  <div className="cart-items">{data.items.map(item => (
                    <article key={item.course_id} className="cart-row">
                      {item.course && <CourseCover course={item.course} />}
                      <div className="cart-course">
                        <h3>{item.course ? <Link to={'/courses/' + item.course_id}>{item.course.title}</Link> : 'Course unavailable'}</h3>
                        {item.course && <p>{item.course.instructor.name}</p>}
                        {item.status !== 'available' && <p className="cart-inline-error">{statusLabel[item.status]}</p>}
                        <button type="button" className="cart-remove" disabled={changingId !== null}
                          aria-label={'Remove ' + (item.course?.title || 'unavailable course') + ' from cart'}
                          onClick={() => dispatch(changeCart({ courseId: item.course_id, action: 'remove' }))}>
                          <Trash2 size={15} /> {changingId === item.course_id ? 'Removing…' : 'Remove'}
                        </button>
                      </div>
                      {item.course && <strong className="cart-price">{item.status === 'available' ? '$' + item.course.price : '—'}</strong>}
                    </article>
                  ))}</div>}
              </section>
              <aside className="cart-summary"><h2>Order summary</h2>
                <div className="cart-total"><span>Total ({data.currency})</span><strong>{'$' + data.total}</strong></div>
                {!data.ready_for_checkout && data.items.length > 0 && <p role="status">Remove unavailable or already enrolled courses before checkout.</p>}
                <button type="button" className="cp-button" disabled={!data.ready_for_checkout || changingId !== null || startStatus === 'loading'} onClick={checkout}>{startStatus === 'loading' ? 'Opening checkout…' : 'Checkout'}</button>
                <p>Stripe Test Mode — no real charges.</p>
                {startError && <p role="alert" className="cart-inline-error">{startError}</p>}
                <Link to="/courses">Continue browsing</Link>
              </aside>
            </div>
          </>}
      </main>
      <dialog ref={dialog} className="cart-dialog" aria-labelledby="clear-cart-title">
        <h2 id="clear-cart-title">Clear your cart?</h2>
        <p>Remove all saved cart items? This will not cancel an existing Stripe checkout or order.</p>
        <div><button type="button" autoFocus onClick={() => dialog.current?.close()}>Keep items</button><button type="button" className="cp-button" onClick={clear}>Clear cart</button></div>
      </dialog>
      {notice && status === 'success' && <div className="cart-toast" role="status">{notice}<button type="button" aria-label="Dismiss notification" onClick={() => setNotice('')}>×</button></div>}
      <footer><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link><Link to="/purchase-history">Purchase history</Link></footer>
    </div>
  )
}
