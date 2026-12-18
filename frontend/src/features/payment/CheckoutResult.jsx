import { useEffect } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useSearchParams } from 'react-router-dom'
import { fetchOrder } from './checkoutSlice'
import './checkout.css'

export default function CheckoutResult({ cancelled = false }) {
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
  const current = String(order?.id) === orderId ? order : null

  return <div className="market-landing checkout-page">
    <title>Payment status | CareerPath AI</title>
    <header className="cp-header"><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link><Link to="/cart">Shopping cart</Link></header>
    <main className="checkout-result">
      <p className="checkout-test">Stripe Test Mode</p>
      <h1>{current?.status === 'paid' ? 'Payment confirmed' : 'Payment status'}</h1>
      {!valid ? <p role="alert">Invalid order reference.</p> :
        orderStatus === 'error' ? <p role="alert">{orderError}</p> :
        !current ? <p role="status">Checking payment status…</p> :
        <div role="status">
          <p>Order #{current.id} · {current.currency} {current.total}</p>
          {current.status === 'paid' ? <p>Your Enrollment is confirmed.</p> :
            current.status === 'pending' ? <p>{cancelled ? 'You returned from checkout. ' : ''}Your payment is awaiting server confirmation. No course access is unlocked yet.</p> :
            <p>Payment status: {current.status}. No new Enrollment is confirmed by this page.</p>}
        </div>}
      {valid && <button className="cp-button" disabled={orderStatus === 'loading'} onClick={() => dispatch(fetchOrder(orderId))}>Refresh payment status</button>}
      <div className="checkout-links"><Link to="/purchase-history">Purchase history</Link><Link to="/cart">Back to cart</Link><Link to="/courses">Browse courses</Link></div>
    </main>
  </div>
}
