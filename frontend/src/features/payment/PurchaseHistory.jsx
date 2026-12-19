import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronDown, Receipt, RefreshCw } from 'lucide-react'
import StudentSignIn from '../marketplace/StudentSignIn'
import { fetchPurchaseHistory } from './purchaseHistorySlice'
import './purchaseHistory.css'

const statuses = { pending: 'Pending', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled', refunded: 'Refunded' }
const sources = { stripe_test: 'Stripe Test Mode', development_fixture: 'Simulated development data', unspecified: 'Payment source unspecified' }
const dateLabel = value => value ? new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '—'

function OrderCard({ order }) {
  return <article className="history-order">
    <div className="history-order-head">
      <div><h2>Order #{order.id}</h2><p>{dateLabel(order.created_at)}</p></div>
      <div className="history-amount"><strong>{order.currency} {order.total}</strong><span className={'history-status history-' + order.status}>{statuses[order.status] || order.status}</span></div>
    </div>
    <p className="history-source">{sources[order.source] || sources.unspecified}</p>
    {order.paid_at && <p className="history-date">Paid: {dateLabel(order.paid_at)}</p>}
    {order.source === 'stripe_test' && ['failed', 'cancelled', 'pending', 'paid'].includes(order.status) && <Link className="history-payment-link" to={'/checkout/' + (order.status === 'failed' ? 'failed' : order.status === 'cancelled' ? 'cancel' : 'success') + '?order_id=' + order.id}>View payment status</Link>}
    <details className="history-details">
      <summary><span>{order.items.length} {order.items.length === 1 ? 'course' : 'courses'} · Order details</span><ChevronDown size={18} /></summary>
      {!order.items.length ? <p>No course items recorded.</p> : <ul>{order.items.map(item => <li key={item.id}>
        {item.course ? <Link to={'/courses/' + item.course.id}>{item.course.title}</Link> : <span>Course unavailable</span>}
        <strong>{order.currency} {item.price}</strong>
      </li>)}</ul>}
      <p>Prices reflect the original order.</p>
    </details>
  </article>
}

export default function PurchaseHistory() {
  const dispatch = useDispatch()
  const [filter, setFilter] = useState('')
  const [page, setPage] = useState(1)
  const [ready, setReady] = useState(false)
  const { data, status, error } = useSelector(state => state.purchaseHistory)
  const refresh = () => dispatch(fetchPurchaseHistory({ status: filter, page }))
  useEffect(() => {
    let active = true
    const request = dispatch(fetchPurchaseHistory({ status: filter, page }))
    request.finally(() => { if (active) setReady(true) })
    return () => { active = false; request.abort() }
  }, [dispatch, filter, page])
  return <div className="market-landing history-page">
    <title>Purchase History | CareerPath AI</title>
    <header className="cp-header"><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link><Link to="/cart"><ArrowLeft size={17} /> Shopping cart</Link></header>
    <main>
      <div className="wishlist-hero"><h1>Purchase history</h1><p>Review your orders and payment status.</p></div>
      {!ready || status === 'idle' || status === 'loading' ? <p className="cp-notice" role="status">Loading purchase history…</p> :
        status === 'guest' ? <StudentSignIn onSuccess={refresh} /> :
        status === 'error' ? <div role="alert" className="cp-notice">{error} <button onClick={refresh}>Try again</button></div> :
        <>
          <div className="history-controls">
            <label>Payment status<select value={filter} onChange={e => { setFilter(e.target.value); setPage(1) }}><option value="">All statuses</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <button className="history-refresh" type="button" onClick={refresh}><RefreshCw size={16} /> Refresh</button>
          </div>
          {data.data.length ? <div className="history-list">{data.data.map(order => <OrderCard key={order.id} order={order} />)}</div> :
            <div className="wishlist-empty"><Receipt size={36} /><h2>{filter ? 'No matching orders' : 'No purchases yet'}</h2>{filter ? <button onClick={() => { setFilter(''); setPage(1) }}>Clear filter</button> : <Link className="cp-button" to="/courses">Browse courses</Link>}</div>}
          {data.meta.last_page > 1 && <div className="history-pagination"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button><span>Page {page} of {data.meta.last_page}</span><button disabled={page >= data.meta.last_page} onClick={() => setPage(p => p + 1)}>Next</button></div>}
        </>}
    </main>
    <footer><Link className="cp-brand" to="/">CareerPath <b>AI</b></Link><Link to="/courses">Browse courses</Link></footer>
  </div>
}
