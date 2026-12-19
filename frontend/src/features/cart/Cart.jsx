import MarketplaceHeader from '../marketplace/theme/MarketplaceHeader'
import { useMarketplaceLocale } from '../marketplace/theme/languageContext'
import { useEffect, useRef, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { ShoppingCart, Trash2 } from 'lucide-react'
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
  const { t } = useMarketplaceLocale()
  const { data, status, changingId, error, dispatch } = useCart()
  const inCart = data?.items.some(item => item.course_id === courseId)
  if (status === 'guest') return <Link className="cp-button details-enroll" to={'/cart?course=' + courseId}>{t("Sign in to add to cart")}</Link>
  if (status === 'error') return <div className="cart-inline-error" role="alert">{t(error?.message)}<button onClick={() => dispatch(fetchCart())}>{t("Try again")}</button></div>
  return (
    <>
      {inCart ? <Link className="cp-button details-enroll" to="/cart"><ShoppingCart size={17} /> {t("View cart")}</Link> :
        <button className="cp-button details-enroll" type="button" disabled={status !== 'success' || changingId !== null}
          onClick={() => dispatch(changeCart({ courseId, action: 'add' }))}>
          {changingId === courseId ? t('Adding…') : status === 'success' ? t('Add to cart') : t('Checking cart…')}
        </button>}
      {error && <p className="cart-inline-error" role="alert">{t(error.message)}</p>}
    </>
  )
}

const statusLabel = { unavailable: 'Course unavailable', free: 'Now free — use free Enrollment', enrolled: 'Already enrolled' }

export default function Cart() {
  const { t } = useMarketplaceLocale()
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
  const courseId = params.get(t('course'))
  const returnCourse = courseId && /^[1-9][0-9]{0,18}$/.test(courseId) ? courseId : null
  return (
    <div className="market-landing cart-page">
      <title>{t("Cart | CareerPath AI")}</title>
      <MarketplaceHeader />
      <main>
        <div className="wishlist-hero"><h1>{t("Shopping cart")}</h1><p>{t("Review the courses you want to purchase.")}</p></div>
        {status === 'guest' ? <StudentSignIn onSuccess={() => dispatch(fetchCart())} /> :
          status === 'idle' || status === 'loading' ? <p role="status" className="cp-notice">{t("Loading cart\u2026")}</p> :
          status === 'error' ? <div className="cp-notice" role="alert">{t(error?.message)}
            <button onClick={() => dispatch(fetchCart())}>{t("Try again")}</button></div> :
          <>
            {returnCourse && <Link className="wishlist-return" to={'/courses/' + returnCourse}>{t("Return to course")}</Link>}
            {error && <p role="alert" className="cp-notice">{t(error.message)} <button onClick={() => dispatch(fetchCart())}>{t("Refresh cart")}</button></p>}
            <div className="cart-layout">
              <section aria-labelledby="cart-items-heading">
                <div className="cart-items-head"><h2 id="cart-items-heading">{data.items.length} {data.items.length === 1 ? t('course') : t('courses')} {t("in cart")}</h2>
                  {data.items.length > 0 && <button className="cart-remove" type="button" disabled={changingId !== null || startStatus === 'loading'} onClick={() => dialog.current?.showModal()}>{changingId === 'clear' ? t('Clearing…') : t('Clear cart')}</button>}
                </div>
                {!data.items.length ? <div className="wishlist-empty"><ShoppingCart size={38} /><h2>{t("Your cart is empty")}</h2>
                  <Link className="cp-button" to="/courses">{t("Browse courses")}</Link><Link to="/wishlist">{t("View wishlist")}</Link></div> :
                  <div className="cart-items">{data.items.map(item => (
                    <article key={item.course_id} className="cart-row">
                      {item.course && <CourseCover course={item.course} />}
                      <div className="cart-course">
                        <h3>{item.course ? <Link to={'/courses/' + item.course_id}>{item.course.title}</Link> : t('Course unavailable')}</h3>
                        {item.course && <p>{item.course.instructor.name}</p>}
                        {item.status !== 'available' && <p className="cart-inline-error">{t(statusLabel[item.status])}</p>}
                        <button type="button" className="cart-remove" disabled={changingId !== null}
                          aria-label={'Remove ' + (item.course?.title || 'unavailable course') + ' from cart'}
                          onClick={() => dispatch(changeCart({ courseId: item.course_id, action: 'remove' }))}>
                          <Trash2 size={15} /> {changingId === item.course_id ? t('Removing…') : t('Remove')}
                        </button>
                      </div>
                      {item.course && <strong className="cart-price">{item.status === 'available' ? '$' + item.course.price : '—'}</strong>}
                    </article>
                  ))}</div>}
              </section>
              <aside className="cart-summary"><h2>{t("Order summary")}</h2>
                <div className="cart-total"><span>{t("Total (")}{data.currency})</span><strong>{'$' + data.total}</strong></div>
                {!data.ready_for_checkout && data.items.length > 0 && <p role="status">{t("Remove unavailable or already enrolled courses before checkout.")}</p>}
                <button type="button" className="cp-button" disabled={!data.ready_for_checkout || changingId !== null || startStatus === 'loading'} onClick={checkout}>{startStatus === 'loading' ? t('Opening checkout…') : t('Checkout')}</button>
                <p>{t("Stripe Test Mode \u2014 no real charges.")}</p>
                {startError && <p role="alert" className="cart-inline-error">{t(startError)}</p>}
                <Link to="/courses">{t("Continue browsing")}</Link>
              </aside>
            </div>
          </>}
      </main>
      <dialog ref={dialog} className="cart-dialog" aria-labelledby="clear-cart-title">
        <h2 id="clear-cart-title">{t("Clear your cart?")}</h2>
        <p>{t("Remove all saved cart items? This will not cancel an existing Stripe checkout or order.")}</p>
        <div><button type="button" autoFocus onClick={() => dialog.current?.close()}>{t("Keep items")}</button><button type="button" className="cp-button" onClick={clear}>{t("Clear cart")}</button></div>
      </dialog>
      {notice && status === 'success' && <div className="cart-toast" role="status">{t(notice)}<button type="button" aria-label={t("Dismiss notification")} onClick={() => setNotice('')}>×</button></div>}
      <footer><Link className="cp-brand" to="/"><span dir="ltr">CareerPath <b>AI</b></span></Link><Link to="/purchase-history">{t("Purchase history")}</Link></footer>
    </div>
  )
}
