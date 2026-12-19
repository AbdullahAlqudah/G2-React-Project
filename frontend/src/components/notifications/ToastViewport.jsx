import { useEffect, useState, useSyncExternalStore } from 'react'
import { CheckCircle, AlertCircle, X } from 'lucide-react'
import { useMarketplaceLocale } from '../../features/marketplace/theme/languageContext'
import { toastStore } from './toastStore'
import { toastText } from './toastMessages'
import './toast.css'

function ToastItem({ item, language }) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (hovered || focused) return
    const timer = setTimeout(() => toastStore.dismiss(item.id), item.kind === 'error' ? 7000 : 5000)
    return () => clearTimeout(timer)
  }, [hovered, focused, item.id, item.kind])
  const Icon = item.kind === 'error' ? AlertCircle : CheckCircle
  return <div className={'cp-global-toast cp-global-toast--' + item.kind}
    onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
    onFocus={() => setFocused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false) }}>
    <Icon size={22} aria-hidden="true" />
    <span role={item.kind === 'error' ? 'alert' : 'status'}>{toastText(item.key, language)}</span>
    <button type="button" aria-label={toastText('dismiss', language)} onClick={() => toastStore.dismiss(item.id)}><X size={18} aria-hidden="true" /></button>
  </div>
}

export default function ToastViewport() {
  const items = useSyncExternalStore(toastStore.subscribe, toastStore.getSnapshot)
  const { language } = useMarketplaceLocale()
  return <div className="cp-global-toasts" dir={language === 'ar' ? 'rtl' : 'ltr'}>
    {items.map(item => <ToastItem key={item.id} item={item} language={language} />)}
  </div>
}
