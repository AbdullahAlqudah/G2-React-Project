import { useState } from 'react'
import { useWriteMutation } from '../../dev1/dataApi'

export function useAdminAction(){
  const [write,info]=useWriteMutation(),[error,setError]=useState(null),[success,setSuccess]=useState('')
  async function run(args,onSuccess){setError(null);setSuccess('');try{const result=await write(args).unwrap();setSuccess('تم تنفيذ الإجراء بنجاح.');onSuccess?.(result);return result}catch(e){setError(e);return undefined}}
  return {run,busy:info.isLoading,error,success,setError}
}
export const choices = values => [{value:'',label:'الكل'},...Object.entries(values).map(([value,label])=>({value,label}))]
