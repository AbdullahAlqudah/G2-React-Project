import { formatUiNumber, formatUiMonth } from '../../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { Users, UserRoundCheck, LibraryBig, Clock, Sparkles, BookOpenCheck, Flag, ChevronLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { useReadQuery } from '../../dev1/dataApi'
import { LinkButton, Empty } from '../../dev1/ui'
import { Heading, QueryContent } from '../components/AdminUI'
export function DashboardPage(){
  const { language, t: trUi } = useUiLocale()

  const query=useReadQuery({url:'/admin/dashboard'})
  return <><Heading title={trUi("إدارة المنصة")} subtitle={trUi("تابع إحصائيات المنصة وطلبات الانضمام وحالة الدورات.")} action={<LinkButton to="/admin/ai-insights" variant="primary"><Sparkles size={20}/>{trUi("تحليل الأداء")}</LinkButton>}/>
    <QueryContent query={query}>{data=>{
      const stats=data?.statistics||{},growth=(data?.user_growth||[]).slice(-6)
      return <><div className="cp-stat-grid">{[['المستخدمون','total_users',Users],['المدرّبون','total_instructors',UserRoundCheck],['دورات منشورة','published_courses',LibraryBig],['طلبات معلقة','pending_instructors',Clock]].map(([label,key,Icon])=><div className="cp-panel cp-stat" key={key}><div><span>{trUi(label)}</span><b>{stats[key] == null ? '—' : formatUiNumber(stats[key], language)}</b></div><div className="cp-icon-tile"><Icon size={20}/></div></div>)}</div>
        <div className="cp-dashboard-grid"><div className="cp-panel cp-chart"><h2>{trUi("مستخدمون جدد")}</h2><p className="cp-subtitle">{trUi("آخر 6 أشهر")}</p>{growth.length?<div dir="ltr"><ResponsiveContainer width="100%" height={285}><BarChart data={growth} margin={{top:20,right:8,left:0,bottom:0}}><CartesianGrid vertical={false} stroke="#e4e9f1"/><XAxis dataKey="month" reversed={language==='ar'} tickFormatter={value => formatUiMonth(value, language)} fontSize={12}/><YAxis allowDecimals={false} width={40} tickFormatter={value => formatUiNumber(value, language)}/><Tooltip labelFormatter={value => formatUiMonth(value, language)} formatter={value => formatUiNumber(value, language)}/><Bar dataKey="total" name={trUi("المستخدمون")} radius={[6,6,0,0]}>{growth.map((m,i)=><Cell key={m.month} fill={i===growth.length-1?'#2058E8':'#A6BFFF'}/>)}</Bar></BarChart></ResponsiveContainer></div>:<Empty/>}</div>
        <section className="cp-quick"><h2>{trUi("مهام سريعة")}</h2>{[['/admin/instructors','طلبات المدرّبين',UserRoundCheck,stats.pending_instructors==null?'':formatUiNumber(stats.pending_instructors, language)+' '+(language==='en' && stats.pending_instructors!==1?'applications under review':trUi('طلب قيد المراجعة'))],['/admin/courses','مراجعة الدورات',BookOpenCheck,'عرض الدورات'],['/admin/reviews','مراجعة التقييمات',Flag,'مراجعة المحتوى']].map(([to,label,Icon,sub])=><Link key={to} to={to} className="cp-panel cp-quick-link"><div className="cp-icon-tile"><Icon size={22}/></div><div><b>{trUi(label)}</b><small>{trUi(sub)}</small></div><ChevronLeft size={18}/></Link>)}</section></div></>
    }}</QueryContent></>
}
