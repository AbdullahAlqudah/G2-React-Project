<<<<<<< Updated upstream
import { useId, useState } from 'react'
import { formatUiNumber, formatUiMonth, formatUiDate } from '../../../components/common/displayFormats'
import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { Users, UserRoundCheck, LibraryBig, Clock, Sparkles, BookOpenCheck, Flag, ChevronLeft, GraduationCap, ShieldOff, BookOpen, CirclePause, ClipboardList, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts'
import { useReadQuery } from '../../dev1/dataApi'
import { money, unknown } from '../../dev1/formatters'
import { LinkButton, Empty, Status, Table } from '../../dev1/ui'
import { Heading, QueryContent, TextLink } from '../components/AdminUI'
import { revenueByCurrency, revenueCurrencies, monthlyRevenueFor, monthlyUserGrowth, activityDetails } from './dashboardData'
import './dashboard.css'

const userMetrics = [
  ['Users', 'total_users', Users],
  ['Students', 'total_students', GraduationCap],
  ['Instructors', 'total_instructors', UserRoundCheck],
  ['Approved instructors', 'approved_instructors', UserRoundCheck],
  ['Pending instructor applications', 'pending_instructors', Clock],
  ['Blocked users', 'blocked_users', ShieldOff],
]
const courseMetrics = [
  ['Total courses', 'total_courses', LibraryBig],
  ['Published courses', 'published_courses', BookOpenCheck],
  ['Suspended courses', 'suspended_courses', CirclePause],
  ['Total enrollments', 'total_enrollments', ClipboardList],
]

function MetricCards({ title, metrics, stats }) {
  const { language, t } = useUiLocale()
  return <section className="cp-dashboard-section">
    <h2>{t(title)}</h2>
    <div className="cp-stat-grid cp-dashboard-metrics">
      {metrics.map(([label, key, Icon]) => <div className="cp-panel cp-stat" key={key}>
        <div><span>{t(label)}</span><b>{stats[key] == null ? '—' : formatUiNumber(stats[key], language)}</b></div>
        <div className="cp-icon-tile"><Icon size={20} aria-hidden="true"/></div>
      </div>)}
    </div>
  </section>
}

function UserGrowth({ data }) {
  const { language, t } = useUiLocale()
  const chart = monthlyUserGrowth(data)
  const id = useId()
  const [mode, setMode] = useState('total')
  const series = mode === 'roles'
    ? [['students', 'Students', '#2058e8'], ['instructors', 'Instructors', '#0d9488']]
    : [['total', 'Users', '#2058e8']]
  return <section className="cp-panel cp-chart cp-dashboard-chart">
    <div className="cp-dashboard-chart-heading"><div><h2>{t('New users')}</h2><p className="cp-subtitle">{t('Monthly registrations · last 12 months')}</p></div>
      <div className="cp-dashboard-select"><label htmlFor={id}>{t('Show')}</label><select id={id} value={mode} onChange={e => setMode(e.target.value)}>
        <option value="total">{t('All users')}</option><option value="roles">{t('Students and instructors')}</option>
      </select></div>
    </div>
    {chart.length && chart.some(row => series.some(([key]) => row[key] != null)) ? <div dir="ltr" className="cp-dashboard-chart-body">
      <ResponsiveContainer width="100%" height={270}><BarChart data={chart} margin={{top:8,right:8,left:0,bottom:4}}>
        <CartesianGrid vertical={false} stroke="var(--theme-border)"/>
        <XAxis tick={{fill:"var(--theme-muted)"}} dataKey="month" reversed={language==='ar'} tickFormatter={value => formatUiMonth(value, language)} fontSize={12} minTickGap={12}/>
        <YAxis tick={{fill:"var(--theme-muted)"}} allowDecimals={false} width={48} tickFormatter={value => formatUiNumber(value, language)}/>
        <Tooltip labelFormatter={value => formatUiDate(value + '-15T12:00:00', language, {month:'long',year:'numeric'})} formatter={value => formatUiNumber(value, language)}/>
        {mode === 'roles' && <Legend/>}
        {series.map(([key,label,color]) => <Bar key={key} dataKey={key} name={t(label)} fill={color} radius={[5,5,0,0]}/>)}
      </BarChart></ResponsiveContainer>
    </div> : <Empty/>}
  </section>
}

function Revenue({ totals, months }) {
  const { language, t } = useUiLocale()
  const currencies = revenueCurrencies(totals, months)
  const [selected, setSelected] = useState('')
  const currency = currencies.includes(selected) ? selected : currencies[0]
  const chart = monthlyRevenueFor(months, currency)
  const totalRows = revenueByCurrency(totals)
  const id = useId()
  return <section className="cp-panel cp-chart cp-dashboard-chart">
    <div className="cp-dashboard-chart-heading"><div><h2>{t('Revenue')}</h2><p className="cp-subtitle">{t('Paid order totals, separated by currency')}</p></div><div className="cp-icon-tile"><Wallet size={20} aria-hidden="true"/></div></div>
    <div className="cp-dashboard-revenue">
      {totalRows.map(row => <div key={row.currency}><span>{row.currency}</span><b>{money(row.total,row.currency,language)}</b></div>)}
      {!totalRows.length && <p className="cp-subtitle">{t(Array.isArray(totals) ? 'No paid orders yet.' : 'Revenue data unavailable.')}</p>}
    </div>
    <div className="cp-dashboard-chart-heading"><h3>{t('Monthly revenue · last 12 months')}</h3>
      {currencies.length > 0 && <div className="cp-dashboard-select"><label htmlFor={id}>{t('Currency')}</label><select id={id} value={currency} onChange={e => setSelected(e.target.value)}>{currencies.map(code => <option key={code}>{code}</option>)}</select></div>}
    </div>
    {chart.length && chart.some(row => row.total != null) ? <div dir="ltr" className="cp-dashboard-chart-body">
      <ResponsiveContainer width="100%" height={235}><BarChart data={chart} margin={{top:8,right:8,left:0,bottom:4}}>
        <CartesianGrid vertical={false} stroke="var(--theme-border)"/>
        <XAxis tick={{fill:"var(--theme-muted)"}} dataKey="month" reversed={language==='ar'} tickFormatter={value => formatUiMonth(value, language)} fontSize={12} minTickGap={12}/>
        <YAxis tick={{fill:"var(--theme-muted)"}} width={64} tickFormatter={value => formatUiNumber(value, language, {notation:'compact'})}/>
        <Tooltip labelFormatter={value => formatUiDate(value + '-15T12:00:00', language, {month:'long',year:'numeric'})} formatter={value => money(value,currency,language)}/>
        <Bar dataKey="total" name={currency} radius={[5,5,0,0]}>{chart.map(row => <Cell key={row.month} fill="var(--theme-accent)"/>)}</Bar>
      </BarChart></ResponsiveContainer>
    </div> : <Empty>{t('No revenue history to display.')}</Empty>}
  </section>
}

function Rankings({ courses, instructors }) {
  const { language, t } = useUiLocale()
  const number = value => value == null ? '—' : formatUiNumber(value, language)
  return <div className="cp-dashboard-grid cp-dashboard-equal">
    <section className="cp-panel cp-chart cp-dashboard-chart">
      <h2>{t('Top courses by enrollments')}</h2>
      <Table rows={Array.isArray(courses) ? courses : []} columns={[
        {label:'Course',render:row=><TextLink to={'/admin/courses/'+row.id}>{row.title}</TextLink>},
        {label:'Instructor',render:row=>unknown(row.instructor?.name)},
        {label:'Status',render:row=><Status value={row.status}/>},
        {label:'Enrollments',render:row=>number(row.enrollments_count)},
      ]}/>
    </section>
    <section className="cp-panel cp-chart cp-dashboard-chart">
      <h2>{t('Top instructors by enrollments')}</h2>
      <Table rows={Array.isArray(instructors) ? instructors : []} columns={[
        {label:'Instructor',render:row=><TextLink to={'/admin/instructors/'+row.id}>{row.name}</TextLink>},
        {label:'Courses',render:row=>number(row.courses_count)},
        {label:'Enrollments',render:row=>number(row.enrollments_count)},
      ]}/>
    </section>
  </div>
}

function RecentActivities({ rows }) {
  const { language, t } = useUiLocale()
  return <section className="cp-panel cp-chart cp-dashboard-chart">
    <h2>{t('Recent activity')}</h2>
    {Array.isArray(rows) && rows.length ? <ul className="cp-dashboard-activity">
      {rows.map((item,index) => {
        const info = activityDetails(item)
        return <li key={item.type+'-'+item.reference_id+'-'+index}>
          <div className="cp-icon-tile"><Clock size={18} aria-hidden="true"/></div>
          <div><strong>{t(info.label)}</strong>{info.to ? <TextLink to={info.to}>{info.text}</TextLink> : <span dir="auto">{info.text}</span>}</div>
          <time dateTime={item.created_at || undefined}>{formatUiDate(item.created_at, language)}</time>
        </li>
      })}
    </ul> : <Empty/>}
  </section>
}

function QuickTasks({ stats }) {
  const { language, t } = useUiLocale()
  return <section className="cp-quick"><h2>{t('مهام سريعة')}</h2>
    {[['/admin/instructors','طلبات المدرّبين',UserRoundCheck,stats.pending_instructors==null?'':formatUiNumber(stats.pending_instructors, language)+' '+t('Pending applications')],
      ['/admin/courses','مراجعة الدورات',BookOpen,'عرض الدورات'],['/admin/reviews','مراجعة التقييمات',Flag,'مراجعة المحتوى'],
      ['/admin/transactions','المدفوعات',Wallet,'View transactions']].map(([to,label,Icon,sub])=><Link key={to} to={to} className="cp-panel cp-quick-link"><div className="cp-icon-tile"><Icon size={22}/></div><div><b>{t(label)}</b><small>{t(sub)}</small></div><ChevronLeft size={18}/></Link>)}
  </section>
}

export function DashboardPage() {
  const { t } = useUiLocale()
  const query=useReadQuery({url:'/admin/dashboard'}, {refetchOnMountOrArgChange:true})
  return <><Heading title="إدارة المنصة" subtitle="تابع إحصائيات المنصة وطلبات الانضمام وحالة الدورات." action={<LinkButton to="/admin/ai-insights" variant="primary"><Sparkles size={20}/>{t('تحليل الأداء')}</LinkButton>}/>
    <QueryContent query={query}>{data=>{
      const stats=data?.statistics||{}
      return <div className="cp-admin-dashboard">
        <MetricCards title="User statistics" metrics={userMetrics} stats={stats}/>
        <MetricCards title="Course statistics" metrics={courseMetrics} stats={stats}/>
        <div className="cp-dashboard-grid cp-dashboard-equal"><UserGrowth data={data?.user_growth}/><Revenue totals={stats.total_revenue} months={data?.monthly_revenue}/></div>
        <Rankings courses={data?.top_courses} instructors={data?.top_instructors}/>
        <div className="cp-dashboard-grid"><RecentActivities rows={data?.recent_activities}/><QuickTasks stats={stats}/></div>
      </div>
    }}</QueryContent>
  </>
=======
import {
  formatUiNumber,
  formatUiMonth,
} from "../../../components/common/displayFormats";
import { useMarketplaceLocale as useUiLocale } from "../../marketplace/theme/languageContext";
import {
  Users,
  UserRoundCheck,
  LibraryBig,
  Clock,
  Sparkles,
  BookOpenCheck,
  Flag,
  ChevronLeft,
} from "lucide-react";
import { Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { useReadQuery } from "../../dev1/dataApi";
import { LinkButton, Empty } from "../../dev1/ui";
import { Heading, QueryContent } from "../components/AdminUI";
export function DashboardPage() {
  const { language, t: trUi } = useUiLocale();

  const query = useReadQuery({ url: "/admin/dashboard" });
  return (
    <>
      <Heading
        title={trUi("إدارة المنصة")}
        subtitle={trUi("تابع إحصائيات المنصة وطلبات الانضمام وحالة الدورات.")}
        action={
          <LinkButton to="/admin/ai-insights" variant="primary">
            <Sparkles size={20} />
            {trUi("تحليل الأداء")}
          </LinkButton>
        }
      />
      <QueryContent query={query}>
        {(data) => {
          const stats = data?.statistics || {},
            growth = (data?.user_growth || []).slice(-6);
          return (
            <>
              <div className="cp-stat-grid">
                {[
                  ["المستخدمون", "total_users", Users],
                  ["المدرّبون", "total_instructors", UserRoundCheck],
                  ["دورات منشورة", "published_courses", LibraryBig],
                  ["طلبات معلقة", "pending_instructors", Clock],
                ].map(([label, key, Icon]) => (
                  <div className="cp-panel cp-stat" key={key}>
                    <div>
                      <span>{trUi(label)}</span>
                      <b>
                        {stats[key] == null
                          ? "—"
                          : formatUiNumber(stats[key], language)}
                      </b>
                    </div>
                    <div className="cp-icon-tile">
                      <Icon size={20} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="cp-dashboard-grid">
                <div className="cp-panel cp-chart">
                  <h2>{trUi("مستخدمون جدد")}</h2>
                  <p className="cp-subtitle">{trUi("آخر 6 أشهر")}</p>
                  {growth.length ? (
                    <div dir="ltr">
                      <ResponsiveContainer width="100%" height={285}>
                        <BarChart
                          data={growth}
                          margin={{ top: 20, right: 8, left: 0, bottom: 0 }}
                        >
                          <CartesianGrid vertical={false} stroke="#e4e9f1" />
                          <XAxis
                            dataKey="month"
                            reversed={language === "ar"}
                            tickFormatter={(value) =>
                              formatUiMonth(value, language)
                            }
                            fontSize={12}
                          />
                          <YAxis
                            allowDecimals={false}
                            width={40}
                            tickFormatter={(value) =>
                              formatUiNumber(value, language)
                            }
                          />
                          <Tooltip
                            labelFormatter={(value) =>
                              formatUiMonth(value, language)
                            }
                            formatter={(value) =>
                              formatUiNumber(value, language)
                            }
                          />
                          <Bar
                            dataKey="total"
                            name={trUi("المستخدمون")}
                            radius={[6, 6, 0, 0]}
                          >
                            {growth.map((m, i) => (
                              <Cell
                                key={m.month}
                                fill={
                                  i === growth.length - 1
                                    ? "#2058E8"
                                    : "#A6BFFF"
                                }
                              />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  ) : (
                    <Empty />
                  )}
                </div>
                <section className="cp-quick">
                  <h2>{trUi("مهام سريعة")}</h2>
                  {[
                    [
                      "/admin/instructors",
                      "طلبات المدرّبين",
                      UserRoundCheck,
                      stats.pending_instructors == null
                        ? ""
                        : formatUiNumber(stats.pending_instructors, language) +
                          " " +
                          (language === "en" && stats.pending_instructors !== 1
                            ? "applications under review"
                            : trUi("طلب قيد المراجعة")),
                    ],
                    [
                      "/admin/courses",
                      "مراجعة الدورات",
                      BookOpenCheck,
                      "عرض الدورات",
                    ],
                    [
                      "/admin/reviews",
                      "مراجعة التقييمات",
                      Flag,
                      "مراجعة المحتوى",
                    ],
                  ].map(([to, label, Icon, sub]) => (
                    <Link key={to} to={to} className="cp-panel cp-quick-link">
                      <div className="cp-icon-tile">
                        <Icon size={22} />
                      </div>
                      <div>
                        <b>{trUi(label)}</b>
                        <small>{trUi(sub)}</small>
                      </div>
                      <ChevronLeft size={18} />
                    </Link>
                  ))}
                </section>
              </div>
            </>
          );
        }}
      </QueryContent>
    </>
  );
>>>>>>> Stashed changes
}
