import MarketplaceHeader from '../marketplace/theme/MarketplaceHeader'
import { useMarketplaceLocale } from '../marketplace/theme/languageContext'
import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { ChevronDown, Receipt, RefreshCw } from 'lucide-react'
import StudentSignIn from '../marketplace/StudentSignIn'
import { fetchPurchaseHistory } from './purchaseHistorySlice'
import './purchaseHistory.css'

const statuses = { pending: 'Pending', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled', refunded: 'Refunded' }
const sources = { stripe_test: 'Stripe Test Mode', development_fixture: 'Simulated development data', unspecified: 'Payment source unspecified' }
const dateLabel = (value, language) => value ? new Date(value).toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' }) : '—'

function OrderCard({ order }) {
  const { t, language } = useMarketplaceLocale()
  return <article className="history-order">
    <div className="history-order-head">
      <div><h2>{t("Order #")}{order.id}</h2><p>{dateLabel(order.created_at, language)}</p></div>
      <div className="history-amount"><strong>{order.currency} {order.total}</strong><span className={'history-status history-' + order.status}>{t(statuses[order.status] || order.status)}</span></div>
    </div>
    <p className="history-source">{t(sources[order.source] || sources.unspecified)}</p>
    {order.paid_at && <p className="history-date">{t("Paid:")} {dateLabel(order.paid_at, language)}</p>}
    {order.source === 'stripe_test' && ['failed', 'cancelled', 'pending', 'paid'].includes(order.status) && <Link className="history-payment-link" to={'/checkout/' + (order.status === 'failed' ? 'failed' : order.status === 'cancelled' ? 'cancel' : 'success') + '?order_id=' + order.id}>{t("View payment status")}</Link>}
    <details className="history-details">
      <summary><span>{order.items.length} {order.items.length === 1 ? t('course') : t('courses')} {t("\u00b7 Order details")}</span><ChevronDown size={18} /></summary>
      {!order.items.length ? <p>{t("No course items recorded.")}</p> : <ul>{order.items.map(item => <li key={item.id}>
        {item.course ? <Link to={'/courses/' + item.course.id}>{item.course.title}</Link> : <span>{t("Course unavailable")}</span>}
        <strong>{order.currency} {item.price}</strong>
      </li>)}</ul>}
      <p>{t("Prices reflect the original order.")}</p>
    </details>
  </article>
}

export default function PurchaseHistory() {
  const { t } = useMarketplaceLocale()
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
    <title>{t("Purchase History | CareerPath AI")}</title>
    <MarketplaceHeader />
    <main>
      <div className="wishlist-hero"><h1>{t("Purchase history")}</h1><p>{t("Review your orders and payment status.")}</p></div>
      {!ready || status === 'idle' || status === 'loading' ? <p className="cp-notice" role="status">{t("Loading purchase history\u2026")}</p> :
        status === 'guest' ? <StudentSignIn onSuccess={refresh} /> :
        status === 'error' ? <div role="alert" className="cp-notice">{t(error)} <button onClick={refresh}>{t("Try again")}</button></div> :
        <>
          <div className="history-controls">
            <label>{t("Payment status")}<select value={filter} onChange={e => { setFilter(e.target.value); setPage(1) }}><option value="">{t("All statuses")}</option>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
            <button className="history-refresh" type="button" onClick={refresh}><RefreshCw size={16} /> {t("Refresh")}</button>
          </div>
          {data.data.length ? <div className="history-list">{data.data.map(order => <OrderCard key={order.id} order={order} />)}</div> :
            <div className="wishlist-empty"><Receipt size={36} /><h2>{filter ? t('No matching orders') : t('No purchases yet')}</h2>{filter ? <button onClick={() => { setFilter(''); setPage(1) }}>{t("Clear filter")}</button> : <Link className="cp-button" to="/courses">{t("Browse courses")}</Link>}</div>}
          {data.meta.last_page > 1 && <div className="history-pagination"><button disabled={page <= 1} onClick={() => setPage(p => p - 1)}>{t("Previous")}</button><span>{t("Page")} {page} {t("of")} {data.meta.last_page}</span><button disabled={page >= data.meta.last_page} onClick={() => setPage(p => p + 1)}>{t("Next")}</button></div>}
        </>}
    </main>
    <footer><Link className="cp-brand" to="/"><span dir="ltr">CareerPath <b>AI</b></span></Link><Link to="/courses">{t("Browse courses")}</Link></footer>
  </div>
}
