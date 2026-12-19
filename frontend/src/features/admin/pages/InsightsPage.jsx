import { useState } from 'react'
import { Sparkles, Wallet } from 'lucide-react'
import { useReadQuery } from '../../dev1/dataApi'
import { Button, LinkButton, Notice, Table, Status, Pagination, Empty } from '../../dev1/ui'
import { dateText } from '../../dev1/formatters'
import { Heading, QueryContent } from '../components/AdminUI'
import { useAdminAction } from '../components/adminHelpers'
export function InsightsPage(){
  const metrics=useReadQuery({url:'/admin/ai-insights/metrics'}),[page,setPage]=useState(1),[selected,setSelected]=useState(null)
  const reports=useReadQuery({url:'/admin/ai-insights/reports',params:{page}}),detail=useReadQuery({url:'/admin/ai-insights/reports/'+selected},{skip:!selected}),action=useAdminAction()
  return <><Heading title="تحليل الأداء" subtitle="قراءة مقترحة بالذكاء الاصطناعي من بيانات المنصة." action={<LinkButton to="/admin/transactions" variant="primary"><Wallet size={18}/>المدفوعات</LinkButton>}/>
    <QueryContent query={metrics}>{m=>{const rate=m?.enrollments?.completion_rate;return <div className="cp-dashboard-grid"><div className="cp-panel cp-chart"><h2>نسبة إكمال الدورات</h2><p className="cp-subtitle">النسبة الحالية حسب التسجيلات المؤهلة</p>{rate==null?<Empty>لا توجد بيانات كافية.</Empty>:<><div className="cp-rate">{rate}%</div><div className="cp-progress"><div style={{width:Math.min(100,Math.max(0,Number(rate)))+'%'}}/></div></>}<p>التسجيلات المكتملة: {m?.enrollments?.completed_enrollments??'—'}</p><p>التسجيلات النشطة: {m?.enrollments?.active_enrollments??'—'}</p></div><div className="cp-quick"><div className="cp-side-note"><b>نشاط المتعلمين</b><p>{m?.students?.students_with_recent_learning_activity??'—'} طالب</p></div><div className="cp-side-note"><b>مؤشر عدم النشاط</b><p>{m?.enrollments?.potential_dropout_count??'—'} تسجيل محتمل الانقطاع، وليس انقطاعاً مؤكداً.</p></div><div className="cp-side-note"><b>تحليل بالذكاء الاصطناعي</b><p>يعتمد على مؤشرات المنصة فقط.</p></div></div></div>}}</QueryContent>
    <div className="cp-report-actions"><Button disabled={action.busy} onClick={()=>action.run({url:'/admin/ai-insights/generate',method:'POST'},r=>setSelected(r.data.id))}><Sparkles size={20}/>{action.busy?'جارٍ التحليل...':'إنشاء تقرير AI'}</Button><Notice error={action.error} success={action.success}/></div>
    {selected&&<QueryContent query={detail}>{report=><div className="cp-panel cp-report"><h2>تقرير #{report?.id}</h2><Status value={report?.status}/>{report?.result?<ReportBody report={report.result}/>:<Empty>لا يوجد تقرير مكتمل.</Empty>}<Button variant="secondary" onClick={()=>setSelected(null)}>إغلاق التقرير</Button></div>}</QueryContent>}
    <h2 className="cp-section-title">التقارير السابقة</h2><QueryContent query={reports}>{(items,raw)=><><Table rows={items||[]} columns={[{label:'التقرير',render:r=>'#'+r.id},{label:'التاريخ',render:r=>dateText(r.created_at)},{label:'الحالة',render:r=><Status value={r.status}/>},{label:'الإجراء',render:r=><Button variant="secondary" onClick={()=>setSelected(r.id)}>عرض</Button>}]}/><Pagination meta={raw} onPage={setPage}/></>}</QueryContent>
    <div className="cp-form-actions cp-bottom-action"><LinkButton to="/admin/courses">مراجعة الدورات</LinkButton><LinkButton to="/admin/instructors">طلبات المدرّبين</LinkButton><LinkButton to="/admin/skills">إدارة المهارات</LinkButton></div></>
}
function ReportBody({report}){
  const labels={summary:'الملخص',revenue_analysis:'تحليل الإيرادات',student_analysis:'تحليل الطلاب',course_performance:'أداء الدورات',dropout_analysis:'تحليل عدم النشاط',recommendations:'التوصيات',demanded_skills:'المهارات المطلوبة',course_suggestions:'مقترحات الدورات',limitations:'القيود'}
  return <>{Object.entries(labels).map(([key,label])=>report[key]!=null&&<section key={key}><h3>{label}</h3>{Array.isArray(report[key])?<ul>{report[key].map((item,i)=><li key={i}>{typeof item==='object'?<><b>{item.title}</b> — {item.reason} ({item.priority})</>:String(item)}</li>)}</ul>:<p dir="auto">{String(report[key])}</p>}</section>)}</>
}
