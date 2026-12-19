import { SiteFooter } from '../../../components/common/SiteShell'
import WorkspaceSidebar, { WorkspaceMenuButton } from '../../../components/common/WorkspaceSidebar'
import { useWorkspaceMenu } from '../../../components/common/useWorkspaceMenu'
import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useDispatch, useSelector } from 'react-redux'
import { LayoutDashboard, Users, UserRoundCheck, BookOpenCheck, Tags, Route, Wallet, MessagesSquare, ChartNoAxesCombined, LogOut, Home } from 'lucide-react'
import { Button, Notice } from '../../dev1/ui'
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
  const menu = useWorkspaceMenu()
  const { t: trUi } = useUiLocale()

  const user=useSelector(selectCurrentUser), dispatch=useDispatch(), navigate=useNavigate(), location=useLocation()
  const [busy,setBusy]=useState(false),[error,setError]=useState(null)
  const section=links.slice(1).find(([path])=>location.pathname.startsWith(path))?.[1] || (location.pathname.startsWith('/admin/skills')?'المهارات':'إدارة المنصة')
  async function signOut(){setError(null);setBusy(true);try{await dispatch(logout()).unwrap();dispatch(dev1Api.util.resetApiState());navigate('/login',{replace:true})}catch(e){setError(e)}finally{setBusy(false)}}
  return <div className="cp1 cp-admin">
    <WorkspaceSidebar menu={menu} title="مدير المنصة" footer={<>
      <Link to="/"><Home size={19}/>{trUi("الصفحة الرئيسية")}</Link>
      <Button variant="secondary" disabled={busy} onClick={signOut}><LogOut size={19}/>{trUi("تسجيل الخروج")}</Button>
      <Notice error={error}/>
    </>}>
      {links.map(([path,label,Icon])=><NavLink key={path} to={path} end={path==='/admin'} className={({isActive})=>isActive||(path==='/admin/career-paths'&&location.pathname.startsWith('/admin/skills'))?'cp-nav-active':''}><Icon size={20}/>{trUi(label)}</NavLink>)}
    </WorkspaceSidebar>
    <div className="cp-admin-body workspace-stage" tabIndex={0}><header className="cp-admin-header"><div className="workspace-header-start"><WorkspaceMenuButton menu={menu}/><span>{trUi("مدير المنصة / ")}{trUi(section)}</span></div><div className="cp-admin-identity"><span>{user?.name}</span><span className="cp-avatar-initial">{user?.name?.charAt(0)||'م'}</span></div></header>
      <main className="cp-admin-main"><Outlet/></main>
          <SiteFooter /></div>
  </div>
}
