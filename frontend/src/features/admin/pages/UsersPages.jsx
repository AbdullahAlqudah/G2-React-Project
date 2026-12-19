import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Mail, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import { Button, Field, LinkButton, Notice, Status } from '../../dev1/ui'
import { roleLabels } from '../../dev1/formatters'
import { useReadQuery } from '../../dev1/dataApi'
import { ListPage, EditFrame, QueryContent, Confirm, TextLink } from '../components/AdminUI'
import { choices, useAdminAction } from '../components/adminHelpers'
const base='/admin/users'
export function UsersPage(){
  const { t: trUi } = useUiLocale()
return <ListPage title={trUi("المستخدمون")} subtitle={trUi("أحدث الحسابات مع أدوارها وحالتها.")} url={base} action={<LinkButton to={base+'/new'} variant="primary"><Plus size={18}/>{trUi("إضافة مستخدم")}</LinkButton>} filters={[{name:'role',label:'الدور',options:choices(roleLabels)},{name:'status',label:'الحالة',options:choices({active:'نشط',blocked:'موقوف'})}]} columns={[{label:'المستخدم',render:r=>r.name},{label:'الدور',render:r=>trUi(roleLabels[r.role]||r.role)},{label:'الحالة',render:r=><Status value={r.status==='blocked'?'blocked':r.instructor_status==='pending'?'pending':r.status}/>},{label:'الإجراء',render:r=><TextLink to={r.instructor_status==='pending'?'/admin/instructors/'+r.id:base+'/'+r.id}> {r.instructor_status==='pending'?trUi("مراجعة الطلب"):trUi("تعديل")}</TextLink>}]}/>}
export function UserEditorPage(){const {id}=useParams();const query=useReadQuery({url:base+'/'+id},{skip:!id});return id?<QueryContent query={query}>{user=><UserForm key={id} user={user}/>}</QueryContent>:<UserForm/>}
function UserForm({user}){
  const { t: trUi } = useUiLocale()

  const edit=!!user, navigate=useNavigate(),action=useAdminAction(),[confirm,setConfirm]=useState('')
  const [v,setV]=useState({name:user?.name||'',email:user?.email||'',role:user?.role||'student',phone:user?.phone||'',bio:user?.bio||'',password:'',password_confirmation:''})
  const change=e=>setV(p=>({...p,[e.target.name]:e.target.value}))
  if(confirm)return <Confirm title={confirm==='delete'?trUi("حذف الحساب؟"):confirm==='block'?trUi("تعليق الحساب؟"):trUi("إعادة تفعيل الحساب؟")} detail={confirm==='delete'?'سيتم حذف الحساب وفق سياسة المنصة.':'سيتم تغيير حالة الحساب.'} positive={confirm==='unblock'} error={action.error} busy={action.busy} onCancel={()=>setConfirm('')} onConfirm={()=>action.run({url:base+'/'+user.id+(confirm==='delete'?'':'/'+confirm),method:confirm==='delete'?'DELETE':'PATCH'},()=>navigate(base))}/>
  const side=<>{edit&&user.role!=='admin'&&<><Button variant="secondary" onClick={()=>setConfirm(user.status==='blocked'?'unblock':'block')}>{user.status==='blocked'?trUi("إعادة تفعيل الحساب"):trUi("تعليق الحساب")}</Button><Button variant="danger" onClick={()=>setConfirm('delete')}><Trash2 size={18}/>{trUi("حذف الحساب")}</Button></>}<div className="cp-side-note"><ShieldCheck size={20}/><b>{trUi("صلاحيات المستخدم")}</b><p>{trUi("يحدد الدور ما يمكن للحساب تنفيذه.")}</p></div></>
  return <EditFrame title={edit?trUi("تعديل مستخدم"):trUi("إضافة مستخدم")} side={side}><form className="cp-stack" onSubmit={e=>{e.preventDefault();if(!edit&&v.password!==v.password_confirmation){action.setError({message:'كلمتا المرور غير متطابقتين.'});return}const data=edit?{name:v.name,phone:v.phone,bio:v.bio}:v;action.run({url:edit?base+'/'+user.id:base,method:edit?'PATCH':'POST',data},()=>navigate(base))}}>
    <Field label={trUi("الاسم")} name="name" value={v.name} required onChange={change} maxLength={255}/><Field label={trUi("البريد الإلكتروني")} type="email" name="email" value={v.email} icon={Mail} readOnly={edit} required onChange={change}/>
    <Field label={trUi("الدور")} name="role" value={v.role} onChange={change} options={edit?[{value:v.role,label:roleLabels[v.role]}]:[{value:'student',label:'طالب'},{value:'instructor',label:'مدرّب'}]} disabled={edit}/>
    <Field label={trUi("الحالة")} value={trUi(edit?(user.status==='blocked'?'موقوف':'نشط'):'نشط')} readOnly/>
    <Field label={trUi("الهاتف")} name="phone" value={v.phone} onChange={change} maxLength={20}/><Field label={trUi("النبذة")} name="bio" value={v.bio} onChange={change} type="textarea" maxLength={2000}/>
    {!edit&&<><Field label={trUi("كلمة المرور")} name="password" value={v.password} onChange={change} type="password" required minLength={8}/><Field label={trUi("تأكيد كلمة المرور")} name="password_confirmation" value={v.password_confirmation} onChange={change} type="password" required minLength={8}/></>}
    <Notice error={action.error}/><div className="cp-form-actions"><Button disabled={action.busy}>{trUi("حفظ المستخدم")}</Button><LinkButton to={base}>{trUi("إلغاء")}</LinkButton></div></form></EditFrame>
}
