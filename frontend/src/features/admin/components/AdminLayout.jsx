import { useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { LayoutDashboard, Users, UserRoundCheck, BookOpenCheck, Tags, Route, Wallet, MessagesSquare, ChartNoAxesCombined, LogOut, Menu } from 'lucide-react'
import { Brand, Button, Notice } from '../../dev1/ui'
import { logout, selectCurrentUser } from '../../auth/authSlice'
import { dev1Api } from '../../dev1/dataApi'
import '../../dev1/dev1.css'

const links = [
  ['/admin','نظرة عامة',LayoutDashboard], ['/admin/users','المستخدمون',Users],
  ['/admin/instructors','طلبات المدرّبين',UserRoundCheck], ['/admin/courses','مراجعة الدورات',BookOpenCheck],
  ['/admin/categories','التصنيفات',Tags], ['/admin/career-paths','المسارات والمهارات',Route],
  ['/admin/transactions','المدفوعات',Wallet], ['/admin/reviews','مراجعة التقييمات',MessagesSquare],
  ['/admin/ai-insights','تحليل الأداء',ChartNoAxesCombined],
]
export default function AdminLayout() {
  const user=useSelector(selectCurrentUser), dispatch=useDispatch(), navigate=useNavigate(), location=useLocation()
  const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(null)
  const section=links.slice(1).find(([path])=>location.pathname.startsWith(path))?.[1] || (location.pathname.startsWith('/admin/skills')?'المهارات':'إدارة المنصة')
  async function signOut(){setError(null);setBusy(true);try{await dispatch(logout()).unwrap();dispatch(dev1Api.util.resetApiState());navigate('/login',{replace:true})}catch(e){setError(e)}finally{setBusy(false)}}
  return <div className="cp1 cp-admin" dir="rtl">
    <aside className={'cp-admin-sidebar'+(open?' cp-open':'')}><Brand/><p className="cp-sidebar-label">مدير المنصة</p><nav>{links.map(([path,label,Icon])=><NavLink key={path} to={path} end={path==='/admin'} onClick={()=>setOpen(false)} className={({isActive})=>isActive||(path==='/admin/career-paths'&&location.pathname.startsWith('/admin/skills'))?'cp-nav-active':''}><Icon size={20}/>{label}</NavLink>)}</nav><div className="cp-sidebar-bottom"><Button variant="secondary" disabled={busy} onClick={signOut}><LogOut size={19}/>تسجيل الخروج</Button><Notice error={error}/></div></aside>
    <div className="cp-admin-body"><header className="cp-admin-header"><button className="cp-mobile-menu" onClick={()=>setOpen(!open)} aria-label="القائمة"><Menu/></button><span>مدير المنصة / {section}</span><div className="cp-admin-identity"><span>{user?.name}</span><span className="cp-avatar-initial">{user?.name?.charAt(0)||'م'}</span></div></header>
      <main className="cp-admin-main"><Outlet/></main></div>
  </div>
}
