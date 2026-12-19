import { CheckCircle2, Clock, XCircle } from 'lucide-react'
import MarketplaceHeader from '../marketplace/theme/MarketplaceHeader'
import { useMarketplaceLocale } from '../marketplace/theme/languageContext'
import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchOrder } from './checkoutSlice'
import './checkout.css'

export default function CheckoutResult({ cancelled = false }) {
  const { t, language } = useMarketplaceLocale()
  const [params] = useSearchParams()
  const orderId = params.get('order_id') || ''
  const valid = /^[1-9][0-9]{0,17}$/.test(orderId)
  const dispatch = useDispatch()
  const { order, orderStatus, orderError } = useSelector(state => state.checkout)
  useEffect(() => {
    if (valid) {
      const request = dispatch(fetchOrder(orderId))
      return () => request.abort()
    }
  }, [dispatch, valid, orderId])
  const current = orderStatus === 'success' && String(order?.id) === orderId ? order : null
  const heading = ({ paid: t('Payment confirmed'), failed: t('Payment failed'), cancelled: t('Payment cancelled'), refunded: t('Payment refunded') })[current?.status] ||
    (current?.status === 'pending' && cancelled ? t('Checkout cancelled') : t('Payment status'))

  return <div className="market-landing checkout-page">
    <title>{t("Payment status | CareerPath AI")}</title>
    <MarketplaceHeader />
    <main className="checkout-result">
      <div className={'cp-payment-icon ' + (current?.status === 'paid' ? 'is-paid' : current?.status === 'failed' || current?.status === 'cancelled' ? 'is-failed' : '')}>{current?.status === 'paid' ? <CheckCircle2 size={36} /> : current?.status === 'failed' || current?.status === 'cancelled' ? <XCircle size={36} /> : <Clock size={36} />}</div>
      <p className="checkout-test">{t("Stripe Test Mode")}</p>
      <h1>{heading}</h1>
      {!valid ? <p role="alert">{t("Invalid order reference.")}</p> :
        orderStatus === 'error' ? <p role="alert">{t(orderError)}</p> :
        !current ? <p role="status">{t("Checking payment status\u2026")}</p> :
        <div role="status">
          <p>{t("Order #")}{current.id} · {current.currency} {current.total}</p>
          {current.status === 'paid' ? <p>{t("Your Enrollment is confirmed.")}</p> :
            current.status === 'pending' ? <p>{cancelled ? t('You returned from checkout.') + ' ' : ''}{t("Your payment is awaiting server confirmation. No course access is unlocked yet.")}</p> :
            current.status === 'failed' ? <p>{t("Your payment was not completed. No enrollment was activated. Return to your cart to try again.")}</p> :
            current.status === 'cancelled' ? <p>{t("Your checkout ended without payment. No enrollment was activated. Return to your cart to start again.")}</p> :
            <p>{t("Payment status:")} {t(current.status)}{t(". No new enrollment is confirmed by this page.")}</p>}
        </div>}
      {current?.status === 'paid' && Array.isArray(current.learning_courses) && current.learning_courses.map(course =>
        <div key={course.id}><Link className="cp-button" to={'/student/courses/' + course.id}>{language === 'ar' ? 'ابدأ التعلم' : 'Start learning'}{current.learning_courses.length > 1 ? ' · ' + course.title : ''}</Link></div>
      )}
      {valid && <button className="cp-button" disabled={orderStatus === 'loading'} onClick={() => dispatch(fetchOrder(orderId))}>{t("Refresh payment status")}</button>}
      <div className="checkout-links"><Link to="/purchase-history">{t("Purchase history")}</Link><Link to="/cart">{t("Back to cart")}</Link><Link to="/courses">{t("Browse courses")}</Link></div>
    </main>
  </div>
}
