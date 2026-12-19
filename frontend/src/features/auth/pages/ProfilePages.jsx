import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useState } from 'react'
import { useDispatch } from 'react-redux'
import { UserRound, ShieldCheck, CheckCircle2, FileText, Camera, Mail, Lock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../../services/api'
import { updateAuthUser } from '../authSlice'
import { useReadQuery, useWriteMutation } from '../../dev1/dataApi'
import { Button, Field, LinkButton, Notice, Loading, Failure } from '../../dev1/ui'

function ProfileFrame({title, subtitle, sideTitle, icon: Icon, points, children}) {
  const { t: trUi } = useUiLocale()

  return <section className="cp-profile"><h1>{trUi(title)}</h1><p className="cp-subtitle">{trUi(subtitle)}</p>
    <div className="cp-profile-grid"><div className="cp-panel cp-profile-panel">{children}</div>
      <aside className="cp-profile-aside"><div className="cp-icon-tile"><Icon /></div><h2>{trUi(sideTitle)}</h2>
        {points.map(point => <p key={point}><CheckCircle2 size={18}/>{trUi(point)}</p>)}</aside></div>
  </section>
}
function useProfileAction() {
  const [write, mutation] = useWriteMutation()
  const [message, setMessage] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const dispatch = useDispatch()
  async function run(fn, success) {
    setError(null); setMessage(''); setBusy(true)
    try { const result = await fn(); setMessage(success || 'تم الحفظ بنجاح.'); return result }
    catch(e) { setError(e); return undefined }
    finally { setBusy(false) }
  }
  async function refreshUser() { const response = await api.get('/user'); dispatch(updateAuthUser(response.data.data)) }
  return { write, run, refreshUser, busy:busy || mutation.isLoading, message, error }
}
function FileField({ label, accept, disabled, onFile }) {
  const { t: trUi } = useUiLocale()

  return <label className="cp-field"><span>{trUi(label)}</span><input className="cp-file" type="file" accept={accept} disabled={disabled} onChange={e => { const file=e.target.files?.[0]; if(file) onFile(file); e.target.value='' }}/></label>
}
export function ProfilePage() {
  const { t: trUi } = useUiLocale()

  const query = useReadQuery({url:'/profile'})
  const user = query.data?.data
  const [draftName,setName] = useState(null)
  const [draftPhone,setPhone] = useState(null)
  const [draftBio,setBio] = useState(null)
  const action = useProfileAction()
  const name = draftName ?? user?.name ?? ''
  const phone = draftPhone ?? user?.phone ?? ''
  const bio = draftBio ?? user?.bio ?? ''
  if(query.isLoading) return <Loading/>
  if(query.error) return <Failure error={query.error} retry={query.refetch}/>
  if(!user) return <Failure error={trUi("تعذّر تحميل الحساب.")} retry={query.refetch}/>
  const upload = file => action.run(async () => {
    if(!file.size || file.size > 2*1024*1024) throw {message:'الحد الأقصى للصورة 2 MB.'}
    const data = new FormData(); data.append('avatar',file)
    await action.write({url:'/profile/avatar',method:'POST',data}).unwrap()
    await action.refreshUser()
  },'تم تحديث الصورة.')
  return <ProfileFrame title="الملف الشخصي" subtitle="حدّث معلوماتك وتحكّم بسيرتك الذاتية." sideTitle="ملفك الشخصي" icon={UserRound} points={['عدّل بياناتك من مكان واحد.','سيرتك الذاتية تبقى خاصة.','ارفع نسخة حديثة لتحليلها.']}>
    <form className="cp-stack" onSubmit={e=>{e.preventDefault();if(action.busy)return;action.run(async()=>{await action.write({url:'/profile',method:'PATCH',data:{name:name.trim(),phone:phone.trim()||null,bio:bio.trim()||null}}).unwrap();await action.refreshUser();setName(null);setPhone(null);setBio(null)})}}>
      <Field label="الاسم الكامل" value={name} onChange={e=>setName(e.target.value)} icon={UserRound} required maxLength={255}/>
      <Field label="البريد الإلكتروني" value={user.email} icon={Mail} readOnly/>
      <Field label="رقم الهاتف" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} maxLength={20}/>
      <Field label="نبذة عنك" type="textarea" value={bio} onChange={e=>setBio(e.target.value)} maxLength={2000}/>
      <div className="cp-avatar-row">{user.avatar_url && <img src={user.avatar_url} alt={trUi("الصورة الشخصية")}/>}<div><FileField label="الصورة الشخصية" accept="image/jpeg,image/png,image/webp" onFile={upload} disabled={action.busy}/>{user.avatar && <Button type="button" variant="secondary" disabled={action.busy} onClick={()=>action.run(async()=>{await action.write({url:'/profile/avatar',method:'DELETE'}).unwrap();await action.refreshUser()},'تم حذف الصورة.')}>{trUi('حذف الصورة')}</Button>}</div><Camera size={20}/></div>
      <label className="cp-field"><span>{trUi('السيرة الذاتية')}</span><LinkButton to="/profile/cv"><FileText size={18}/>{trUi(user.has_cv?'إدارة السيرة الذاتية':'رفع السيرة الذاتية')}</LinkButton></label>
      <Notice error={action.error} success={action.message}/><div className="cp-form-actions"><Button disabled={action.busy}>{trUi('حفظ التعديلات')}</Button><LinkButton to="/profile/settings">{trUi('إعدادات الحساب')}</LinkButton></div>
    </form>
  </ProfileFrame>
}
export function PasswordPage() {
  const { t: trUi } = useUiLocale()

  const [values,setValues] = useState({current_password:'',password:'',password_confirmation:''})
  const [validation,setValidation] = useState('')
  const action=useProfileAction()
  const onChange=e=>setValues(v=>({...v,[e.target.name]:e.target.value}))
  return <ProfileFrame title={trUi("إعدادات الحساب")} subtitle={trUi("غيّر كلمة المرور أو راجع بيانات ملفك الشخصي.")} sideTitle="حماية الحساب" icon={ShieldCheck} points={['استخدم كلمة مرور فريدة.','لا تشارك رمز التحقّق.','سجّل خروجك من الأجهزة العامة.']}>
    <form className="cp-stack" onSubmit={e=>{e.preventDefault();setValidation('');if(values.password!==values.password_confirmation){setValidation('كلمتا المرور غير متطابقتين.');return}action.run(async()=>{await action.write({url:'/profile/password',method:'PUT',data:values}).unwrap();setValues({current_password:'',password:'',password_confirmation:''})})}}>
      {Object.entries({current_password:'كلمة المرور الحالية',password:'كلمة المرور الجديدة',password_confirmation:'تأكيد كلمة المرور'}).map(([name,label])=><Field key={name} label={trUi(label)} name={name} value={values[name]} onChange={onChange} type="password" required minLength={name==='current_password'?undefined:8}/>)}
      <Notice error={validation||action.error} success={action.message}/><div className="cp-form-actions"><Button disabled={action.busy}>{trUi("حفظ التغييرات")}</Button><LinkButton to="/profile">{trUi("إلغاء")}</LinkButton></div>
    </form>
  </ProfileFrame>
}
export function CvPage() {
  const { t: trUi } = useUiLocale()

  const query=useReadQuery({url:'/profile'}), action=useProfileAction(), navigate=useNavigate()
  const [file,setFile]=useState(null), [confirm,setConfirm]=useState(false)
  const user=query.data?.data
  if(query.isLoading)return <Loading/>
  if(query.error)return <Failure error={query.error} retry={query.refetch}/>
  async function download() {
    await action.run(async()=>{const response=await api.get('/profile/cv',{responseType:'blob'});const url=URL.createObjectURL(response.data);const link=document.createElement('a');link.href=url;const header=response.headers['content-disposition']||'';const match=header.match(/filename="?([^";]+)"?/i);link.download=match?.[1]||'CV';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},'تم تجهيز الملف.')
  }
  return <ProfileFrame title="إدارة السيرة الذاتية" subtitle="حمّل ملفاً حديثاً أو احذف النسخة المحفوظة." sideTitle="السيرة الذاتية" icon={FileText} points={['الملفات المقبولة PDF فقط، بحجم أقصى 5 MB.','ملفك خاص ولا يظهر للعامة.','يمكنك حذف الملف في أي وقت.']}>
    <div className="cp-stack">
      <Field label="السيرة الحالية" value={trUi(user?.has_cv?'ملف محفوظ':'لا يوجد ملف')} icon={FileText} readOnly/>
      {user?.has_cv&&<Button variant="secondary" onClick={download} disabled={action.busy}>{trUi('تنزيل الملف')}</Button>}
      <FileField label="استبدال الملف" accept=".pdf" disabled={action.busy} onFile={setFile}/>{file&&<span>{file.name}</span>}
      <Field label="الخصوصية" value={trUi("خاص بحسابك فقط")} icon={Lock} readOnly/>
      <Notice error={action.error} success={action.message}/>
      {confirm?<div className="cp-confirm-inline"><p>{trUi('هل تريد حذف السيرة الذاتية؟')}</p><Button variant="danger" disabled={action.busy} onClick={()=>action.run(async()=>{await action.write({url:'/profile/cv',method:'DELETE'}).unwrap();await action.refreshUser();navigate('/profile/cv/deleted')})}>{trUi('تأكيد الحذف')}</Button><Button variant="secondary" onClick={()=>setConfirm(false)}>{trUi('إلغاء')}</Button></div>:<div className="cp-form-actions"><Button disabled={!file||action.busy} onClick={()=>action.run(async()=>{if(!file.size||file.size>5*1024*1024)throw {message:'الحد الأقصى 5 MB.'};const data=new FormData();data.append('cv',file);await action.write({url:'/profile/cv',method:'POST',data}).unwrap();await action.refreshUser();setFile(null)},'تم رفع الملف.')}>{trUi('حفظ النسخة الجديدة')}</Button><Button variant="secondary" disabled={!user?.has_cv||action.busy} onClick={()=>setConfirm(true)}>{trUi('حذف الملف')}</Button></div>}
    </div>
  </ProfileFrame>
}
export function CvDeletedPage(){
  const { t: trUi } = useUiLocale()
return <div className="cp-center-card"><CheckCircle2 className="cp-big-icon"/><h1>{trUi("حُذفت السيرة الذاتية")}</h1><p>{trUi("لم يعد في حسابك ملف محفوظ.")}</p><LinkButton to="/profile/cv" variant="primary">{trUi("رفع سيرة جديدة")}</LinkButton><LinkButton to="/profile">{trUi("العودة إلى حسابي")}</LinkButton></div>}
