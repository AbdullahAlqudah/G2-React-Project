import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { Button, Field, Failure, Loading, Notice, Pagination, Table, LinkButton } from '../../dev1/ui'
import { useReadQuery } from '../../dev1/dataApi'

export function Heading({title,subtitle,action}) {
  const { t: trUi } = useUiLocale()
return <div className="cp-page-heading"><div><h1>{trUi(title)}</h1>{subtitle&&<p className="cp-subtitle">{trUi(subtitle)}</p>}</div>{action}</div>}
export function TextLink({to,children}){return <Link className="cp-text-link" to={to}>{children}</Link>}
export function QueryContent({query,children}){if(query.error)return <Failure error={query.error} retry={query.refetch}/>;if(!query.currentData)return <Loading/>;return children(query.currentData.data,query.currentData)}
export function ListPage({title,subtitle,url,columns,action,filters=[],clientSearch=false,extra}) {
  const { t: trUi } = useUiLocale()

  const [search,setSearch]=useState(''),[values,setValues]=useState({}),[page,setPage]=useState(1)
  const [applied,setApplied]=useState({})
  const query=useReadQuery({url,params:clientSearch?undefined:{...applied,page}})
  return <><Heading title={trUi(title)} subtitle={trUi(subtitle)} action={action}/>
    <form className="cp-filters" onSubmit={e=>{e.preventDefault();setPage(1);setApplied(Object.fromEntries(Object.entries({...values,search}).filter(([,v])=>v!=='')))}}>
      <Field label={trUi("بحث")} value={search} onChange={e=>setSearch(e.target.value)} icon={Search} placeholder={trUi("بحث...")}/>
      {filters.map(f=><Field key={f.name} label={f.label} value={values[f.name]||''} onChange={e=>setValues(v=>({...v,[f.name]:e.target.value}))} options={f.options} type={f.type}/>)}
      <Button>{trUi("بحث")}</Button><Button type="button" variant="secondary" onClick={()=>{setSearch('');setValues({});setApplied({});setPage(1)}}>{trUi("إعادة ضبط")}</Button>
    </form>
    <QueryContent query={query}>{(data,raw)=>{const rows=Array.isArray(data)?data:[];const list=clientSearch?rows.filter(r=>String(r.name||r.title||'').toLowerCase().includes((applied.search||'').toLowerCase())):rows;return <><Table columns={columns} rows={list}/>{!clientSearch&&<Pagination meta={raw?.meta||raw} onPage={setPage}/>}</>}}</QueryContent>{extra}</>
}
export function EditFrame({title,subtitle='راجع البيانات قبل الحفظ. يمكنك الرجوع دون تسجيل أي تعديل.',children,side}){
  const { t: trUi } = useUiLocale()
return <><Heading title={trUi(title)} subtitle={trUi(subtitle)}/><div className="cp-edit-grid"><div className="cp-panel cp-edit-panel">{children}</div>{side&&<aside className="cp-edit-side"><h3>{trUi("خيارات إضافية")}</h3>{side}</aside>}</div></>}
export function Confirm({title,detail,onCancel,onConfirm,busy,error,positive=false,blocked=false}){
  const { t: trUi } = useUiLocale()
const Icon=positive?CheckCircle2:AlertTriangle;return <><Heading title={trUi(title)} subtitle={trUi("تأكيد القرار")}/><section className="cp-center-card cp-admin-confirm"><div className={'cp-confirm-icon '+(positive?'cp-positive':'')}><Icon/></div><h2>{trUi(title)}</h2><p>{trUi(detail)}</p><Notice error={error}/><div className="cp-form-actions"><Button variant={positive?'primary':'danger'} disabled={busy||blocked} onClick={onConfirm}>{trUi("تأكيد")}</Button><Button variant="secondary" disabled={busy} onClick={onCancel}>{trUi("عودة")}</Button></div></section></>}

export function Back({to}){
  const { t: trUi } = useUiLocale()
return <LinkButton to={to}>{trUi("عودة")}</LinkButton>}
