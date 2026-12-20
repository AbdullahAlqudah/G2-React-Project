import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Button, Field, LinkButton, Notice, Status, Table } from '../../dev1/ui'
import { unknown, money, dateText } from '../../dev1/formatters'
import { useReadQuery } from '../../dev1/dataApi'
import { ListPage, EditFrame, QueryContent, Confirm, TextLink } from '../components/AdminUI'
import { choices, useAdminAction } from '../components/adminHelpers'
import { adminCourseActions, moderationRequest } from '../../../components/common/courseModeration.js'
const instructorBase='/admin/instructors',courseBase='/admin/courses',reviewBase='/admin/reviews',transactionBase='/admin/transactions'
export function InstructorsPage(){
  const { t: trUi } = useUiLocale()
return <ListPage title={trUi("طلبات المدرّبين")} subtitle={trUi("الطلبات الجديدة وقرارات الانضمام السابقة.")} url={instructorBase} filters={[{name:'status',label:'الحالة',options:choices({pending:'قيد المراجعة',approved:'مقبول',rejected:'مرفوض',suspended:'موقوف'})}]} columns={[{label:'الاسم',render:r=>r.name},{label:'البريد الإلكتروني',render:r=>r.email},{label:'الحالة',render:r=><Status value={r.instructor_status}/>},{label:'التفاصيل',render:r=><TextLink to={instructorBase+'/'+r.id}>{r.instructor_status==='pending'?trUi("مراجعة الطلب"):trUi("عرض الملف")}</TextLink>}]}/>}
export function InstructorDetail(){const {id}=useParams(),query=useReadQuery({url:instructorBase+'/'+id});return <QueryContent query={query}>{data=><InstructorForm user={data}/>}</QueryContent>}
function InstructorForm({user}){
  const { t: trUi } = useUiLocale()

  const action=useAdminAction(),navigate=useNavigate(),[mode,setMode]=useState(''),[reason,setReason]=useState('')
  const status=user.instructor_status,url=instructorBase+'/'+user.id
  const execute=()=>action.run({url:url+'/'+mode,method:'PATCH',data:mode==='reject'?{rejection_reason:reason}:undefined},()=>navigate(instructorBase))
  if(mode==='reject')return <EditFrame title={trUi("سبب رفض الطلب")} side={<Button variant="secondary" onClick={()=>setMode('')}>{trUi("عودة للمراجعة")}</Button>}><form className="cp-stack" onSubmit={e=>{e.preventDefault();execute()}}><Field type="textarea" label={trUi("الملاحظات")} value={reason} required minLength={5} maxLength={1000} onChange={e=>setReason(e.target.value)}/><Notice error={action.error}/><div className="cp-form-actions"><Button disabled={action.busy}>{trUi("تأكيد الرفض")}</Button><Button type="button" variant="secondary" onClick={()=>setMode('')}>{trUi("إلغاء")}</Button></div></form></EditFrame>
  if(mode)return <Confirm title={mode==='approve'?trUi("اعتماد ")+user.name+trUi(" كمدرّب؟"):mode==='suspend'?trUi("إيقاف المدرّب؟"):trUi("إعادة تفعيل المدرّب؟")} detail="سيتم تحديث حالة طلب المدرّب." positive={mode!=='suspend'} error={action.error} busy={action.busy} onCancel={()=>setMode('')} onConfirm={execute}/>
  return <EditFrame title={trUi("مراجعة طلب انضمام")} side={status==='pending'?<Button variant="secondary" onClick={()=>setMode('reject')}>{trUi("رفض مع توضيح")}</Button>:null}><div className="cp-stack"><Field label={trUi("مقدّم الطلب")} value={user.name} readOnly/><Field label={trUi("البريد الإلكتروني")} value={user.email} readOnly/><Field label={trUi("الهاتف")} value={unknown(user.phone)} readOnly/><Field label={trUi("النبذة")} type="textarea" value={unknown(user.bio)} readOnly/><div><Status value={status}/></div>{user.rejection_reason&&<Field label={trUi("سبب الرفض")} value={user.rejection_reason} readOnly/>}<Notice error={action.error}/><div className="cp-form-actions">{status==='pending'&&<Button onClick={()=>setMode('approve')} disabled={user.status!=='active'}>{trUi("قبول الطلب")}</Button>}{status==='approved'&&<Button variant="danger" onClick={()=>setMode('suspend')}>{trUi("إيقاف المدرّب")}</Button>}{status==='suspended'&&<Button onClick={()=>setMode('reactivate')} disabled={user.status!=='active'}>{trUi("إعادة التفعيل")}</Button>}<LinkButton to={instructorBase}>{trUi("عودة")}</LinkButton></div></div></EditFrame>
}
export function CoursesPage(){
  const { t: trUi } = useUiLocale()
return <ListPage title={trUi("مراجعة الدورات")} subtitle={trUi("تحقّق من الدروس والتصنيف والسعر وحالة النشر.")} url={courseBase} filters={[{name:'status',label:'الحالة',options:choices({draft:'مسودة',published:'منشورة',suspended:'موقوفة',pending_approval:'Pending approval'})},{name:'level',label:'المستوى',options:choices({beginner:'مبتدئ',intermediate:'متوسط',advanced:'متقدم'})}]} columns={[{label:'الدورة',render:r=>r.title},{label:'المدرّب',render:r=>unknown(r.instructor?.name)},{label:'الحالة',render:r=><Status value={r.status}/>},{label:'الإجراء',render:r=><TextLink to={courseBase+'/'+r.id}>{trUi("مراجعة")}</TextLink>}]}/>}
export function CourseDetail(){const {id}=useParams(),q=useReadQuery({url:courseBase+'/'+id},{refetchOnMountOrArgChange:true});return <QueryContent query={q}>{data=><CourseForm key={data.id} course={data}/>}</QueryContent>}
function CourseForm({course}){
  const { language, t: trUi } = useUiLocale()
  const action=useAdminAction(),navigate=useNavigate()
  const [mode,setMode]=useState('')
  const [reason,setReason]=useState('')
  const [access,setAccess]=useState('')
  const allowed=adminCourseActions(course.status)
  const start=next=>{action.setError(null);setReason('');setAccess('');setMode(next)}
  const cancel=()=>{action.setError(null);setMode('')}
  const submit=()=>{
    if(!allowed.includes(mode)||action.busy)return
    const request=moderationRequest(course.id, mode, reason, access)
    if(request)action.run(request,()=>navigate(courseBase))
  }

  if(mode==='approve'&&allowed.includes(mode))return <Confirm title="Approve and publish course?" detail="The course will be published again and access restrictions will be lifted." positive busy={action.busy} error={action.error} onCancel={cancel} onConfirm={submit}/>
  if((mode==='suspend'||mode==='reject')&&allowed.includes(mode)){
    const suspension=mode==='suspend'
    return <EditFrame title={suspension?'Suspend course':'Reject approval request'} subtitle={suspension?'The course will be hidden from the marketplace.':'The course will remain suspended until a new request is approved.'}>
      <form className="cp-stack" onSubmit={e=>{e.preventDefault();submit()}}>
        <Field label="الدورة" value={course.title} readOnly/>
        <Field label={suspension?'Suspension reason':'Rejection reason'} type="textarea" value={reason} onChange={e=>setReason(e.target.value)} required maxLength={2000} rows={5} disabled={action.busy}/>
        {suspension&&<Field label="Existing student access" value={access} required disabled={action.busy} onChange={e=>setAccess(e.target.value)} options={[
          {value:'',label:'Choose student access'},
          {value:'allow',label:'Allow existing students to continue learning'},
          {value:'block',label:'Block existing students from learning'},
        ]}/>}
        <Notice error={action.error}/>
        <div className="cp-form-actions">
          <Button variant="danger" disabled={action.busy||!moderationRequest(course.id,mode,reason,access)}>{trUi('تأكيد')}</Button>
          <Button type="button" variant="secondary" disabled={action.busy} onClick={cancel}>{trUi('إلغاء')}</Button>
        </div>
      </form>
    </EditFrame>
  }
  return <EditFrame title="مراجعة دورة"><div className="cp-stack">
    <Field label="الدورة" value={course.title} readOnly/><Field label="المدرّب" value={unknown(course.instructor?.name)} readOnly/><Field label="التصنيف" value={unknown(course.category?.name)} readOnly/><Field label="السعر" value={money(course.price,course.currency, language)} readOnly/><Field label="المحتوى" type="textarea" value={unknown(course.description)} readOnly/>
    <p>{trUi("الأقسام: ")}{course.sections_count??'—'}{trUi(" · التسجيلات: ")}{course.enrollments_count??'—'}</p>
    <ul>{(course.sections||[]).map(s=><li key={s.id}>{s.title}</li>)}</ul><div><Status value={course.status}/></div>
    {course.suspension_reason&&<Field label="Suspension reason" type="textarea" value={course.suspension_reason} readOnly/>}
    {course.approval_rejection_reason&&<Field label="Rejection reason" type="textarea" value={course.approval_rejection_reason} readOnly/>}
    {course.suspended_at&&<Field label="Suspended on" value={dateText(course.suspended_at,language)} readOnly/>}
    {course.approval_requested_at&&<Field label="Approval requested on" value={dateText(course.approval_requested_at,language)} readOnly/>}
    {['suspended','pending_approval'].includes(course.status)&&<Field label="Existing student access" value={trUi(course.block_existing_students?'Blocked':'Allowed')} readOnly/>}
    {course.status==='draft'&&<Notice>{trUi('ينشر المدرّب المسودة من مساحة المدرّب بعد إضافة المحتوى المطلوب.')}</Notice>}
    {course.status==='suspended'&&<Notice>{trUi('Waiting for the instructor to request re-approval.')}</Notice>}
    <Notice error={action.error}/>
    <div className="cp-form-actions">
      {allowed.includes('suspend')&&<Button variant="danger" onClick={()=>start('suspend')}>{trUi('Suspend course')}</Button>}
      {allowed.includes('approve')&&<Button onClick={()=>start('approve')}>{trUi('Approve and publish')}</Button>}
      {allowed.includes('reject')&&<Button variant="danger" onClick={()=>start('reject')}>{trUi('Reject approval request')}</Button>}
      <LinkButton to={courseBase}>{trUi('عودة')}</LinkButton>
    </div>
  </div></EditFrame>
}
export function TransactionsPage(){
  const { language, t: trUi } = useUiLocale()
return <ListPage title={trUi("المدفوعات")} subtitle={trUi("راجع حالات العمليات المؤكدة من بوابة الدفع.")} url={transactionBase} filters={[{name:'currency',label:'العملة',options:choices({JOD:'دينار أردني (JOD)',USD:'دولار أمريكي (USD)'})},{name:'status',label:'الحالة',options:choices({pending:'معلقة',paid:'مؤكدة',failed:'فشلت',cancelled:'ملغاة',refunded:'مستردة'})},{name:'from',label:'من تاريخ',type:'date'},{name:'to',label:'إلى تاريخ',type:'date'}]} columns={[{label:'رقم الطلب',render:r=>'#'+r.id},{label:'الطالب',render:r=>unknown(r.customer_name)},{label:'القيمة',render:r=>money(r.total,r.currency, language)},{label:'الحالة',render:r=><Status value={r.status}/>},{label:'التفاصيل',render:r=><TextLink to={transactionBase+'/'+r.id}>{trUi("عرض العملية")}</TextLink>}]} extra={<div className="cp-side-note"><b>{trUi("تفعيل التسجيل")}</b><p>{trUi("يعتمد على تأكيد الدفع في الخادم؛ لا يمكن تفعيله من هذه الصفحة.")}</p></div>}/>}
export function TransactionDetail(){
  const { language, t: trUi } = useUiLocale()
const {id}=useParams(),q=useReadQuery({url:transactionBase+'/'+id});return <QueryContent query={q}>{data=>{const t=data.transaction;return <EditFrame title={trUi("تفاصيل عملية الدفع")} side={<LinkButton to={transactionBase}>{trUi("رجوع للمدفوعات")}</LinkButton>}><div className="cp-stack"><Field label={trUi("رقم الطلب")} value={'#'+t.id} readOnly/><Field label={trUi("الطالب")} value={unknown(t.customer_name)} readOnly/><Field label={trUi("المبلغ")} value={money(t.total,t.currency, language)} readOnly/><Field label={trUi("تاريخ الدفع")} value={dateText(t.paid_at, language)} readOnly/><div><Status value={t.status}/></div><Table rows={data.items||[]} columns={[{label:'الدورة',render:r=>unknown(r.course_title)},{label:'السعر',render:r=>money(r.price,t.currency, language)}]}/><LinkButton to={transactionBase} variant="primary">{trUi("العودة للمدفوعات")}</LinkButton></div></EditFrame>}}</QueryContent>}
export function ReviewsPage(){
  const { t: trUi } = useUiLocale()
return <ListPage title={trUi("مراجعة التقييمات")} subtitle={trUi("تأكّد من نص التقييم قبل اتخاذ القرار.")} url={reviewBase} filters={[{name:'rating',label:'التقييم',options:choices({1:'1',2:'2',3:'3',4:'4',5:'5'})},{name:'is_hidden',label:'الحالة',options:choices({0:'ظاهر',1:'مخفي'})}]} columns={[{label:'الدورة',render:r=>unknown(r.course_title)},{label:'التقييم',render:r=>r.rating+' / 5'},{label:'الحالة',render:r=><Status value={Number(r.is_hidden)?'hidden':'visible'}/>},{label:'الإجراء',render:r=><TextLink to={reviewBase+'/'+r.id}>{trUi("مراجعة التقييم")}</TextLink>}]}/>}
export function ReviewDetail(){const {id}=useParams(),q=useReadQuery({url:reviewBase+'/'+id});return <QueryContent query={q}>{data=><ReviewForm review={data}/>}</QueryContent>}
function ReviewForm({review}){
  const { t: trUi } = useUiLocale()

  const action=useAdminAction(),navigate=useNavigate(),[confirm,setConfirm]=useState(false)
  if(confirm)return <Confirm title={review.is_hidden?trUi("إعادة إظهار التقييم؟"):trUi("إخفاء التقييم؟")} detail="سيتم تغيير ظهور التقييم دون حذفه." error={action.error} busy={action.busy} positive={!!review.is_hidden} onCancel={()=>setConfirm(false)} onConfirm={()=>action.run({url:reviewBase+'/'+review.id+'/'+(review.is_hidden?'restore':'hide'),method:'PATCH'},()=>navigate(reviewBase))}/>
  return <EditFrame title={trUi("مراجعة التقييم")} side={<Button variant={review.is_hidden?'secondary':'danger'} onClick={()=>setConfirm(true)}>{review.is_hidden?trUi("إظهار التقييم"):trUi("إخفاء التقييم")}</Button>}><div className="cp-stack"><Field label={trUi("رقم التقييم")} value={String(review.id)} readOnly/><Field label={trUi("رقم الدورة")} value={unknown(review.course_id)} readOnly/><Field label={trUi("التقييم")} value={review.rating+' / 5'} readOnly/><Field label={trUi("نص التقييم")} type="textarea" value={unknown(review.comment)} readOnly/><div><Status value={review.is_hidden?'hidden':'visible'}/></div><LinkButton to={reviewBase}>{trUi("عودة")}</LinkButton></div></EditFrame>
}
