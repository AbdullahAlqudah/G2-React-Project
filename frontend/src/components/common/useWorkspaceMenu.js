import { useId, useRef, useState, useSyncExternalStore } from 'react'

const mobileQuery = '(max-width: 960px)'
function subscribe(callback) {
  const media = window.matchMedia(mobileQuery)
  media.addEventListener('change', callback)
  return () => media.removeEventListener('change', callback)
}
const isMobile = () => window.matchMedia(mobileQuery).matches

export function useWorkspaceMenu() {
  const mobile = useSyncExternalStore(subscribe, isMobile, () => false)
  const [desktopOpen, setDesktopOpen] = useState(true)
  const [mobileOpen, setMobileOpen] = useState(false)
  const id = useId()
  const trigger = useRef(null)
  const expanded = mobile ? mobileOpen : desktopOpen
  function toggle() {
    if (mobile) setMobileOpen(value => !value)
    else setDesktopOpen(value => !value)
  }
  function close() {
    if (mobile) setMobileOpen(false)
    else setDesktopOpen(false)
    trigger.current?.focus()
  }
  return { id, trigger, expanded, mobile, toggle, close }
}
