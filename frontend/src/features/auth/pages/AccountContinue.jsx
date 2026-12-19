import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useDispatch, useSelector } from 'react-redux'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { logout, selectCurrentUser } from '../authSlice'
import { Button, LinkButton, Notice } from '../../dev1/ui'
export default function AccountContinue() {
  const { t: trUi } = useUiLocale()

  const user=useSelector(selectCurrentUser), dispatch=useDispatch(), navigate=useNavigate()
  const [error,setError]=useState(null),[busy,setBusy]=useState(false)
  return <div className="cp-center-card"><h1>{trUi("أهلاً ")}{user?.name}</h1><p>{trUi("حسابك جاهز. صفحة لوحة التحكم يديرها فريق التطبيق.")}</p><Notice error={error}/><LinkButton to="/profile" variant="primary">{trUi("الملف الشخصي")}</LinkButton><LinkButton to="/">{trUi("الرئيسية")}</LinkButton><Button variant="secondary" disabled={busy} onClick={async()=>{setBusy(true);try{await dispatch(logout()).unwrap();navigate('/login')}catch(e){setError(e)}finally{setBusy(false)}}}>{trUi("تسجيل الخروج")}</Button></div>
}
