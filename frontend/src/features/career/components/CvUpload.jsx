import { useMarketplaceLocale as useUiLocale } from '../../marketplace/theme/languageContext'
import { useState } from 'react'
import { FileText, UploadCloud, CheckCircle } from 'lucide-react'
import { uploadCv } from '../careerApi'
import { errorMessage } from '../aiHelpers'
import { ErrorNotice } from './AiUi'

export default function CvUpload({ hasCv, onUploaded, disabled, onBusyChange }) {
  const { t: trUi } = useUiLocale()

  const [file, setFile] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    if (loading || disabled) return
    setError('')
    setSuccess('')
    if (!file || !file.name.toLowerCase().endsWith('.pdf')) {
      setError('اختر ملف PDF صالحاً.')
      return
    }
    if (file.size > 5 * 1024 * 1024 || !file.size) {
      setError('يجب ألا يكون الملف فارغاً أو أكبر من 5 MB.')
      return
    }
    const form = event.currentTarget
    setLoading(true)
    onBusyChange(true)
    try {
      await uploadCv(file)
      setSuccess('تم رفع السيرة الذاتية بنجاح.')
      setFile(null)
      form.reset()
      onUploaded()
    } catch (failure) {
      setError(errorMessage(failure))
    } finally {
      setLoading(false)
      onBusyChange(false)
    }
  }

  return (
    <form className="cpai-card cpai-stack" onSubmit={handleSubmit}>
      <h2><FileText size={22} />{trUi(" السيرة الذاتية")}</h2>
      {hasCv && <p className="cpai-notice cpai-success"><CheckCircle size={18} />{trUi(" لديك سيرة ذاتية محفوظة")}</p>}
      <label className="cpai-upload" htmlFor="cv">
        <UploadCloud size={30} />
        <strong dir="auto">{file ? file.name : trUi("اختر ملف السيرة الذاتية")}</strong>
        <span>{trUi("PDF · حتى 5 MB")}</span>
      </label>
      <input id="cv" className="cpai-file" type="file" accept=".pdf,application/pdf" disabled={loading || disabled} onChange={(event) => { setFile(event.target.files[0] ?? null); setError(''); setSuccess('') }} />
      {file && hasCv && <p className="cpai-muted">{trUi("رفع ملف جديد سيستبدل الملف المحفوظ.")}</p>}
      <button className="cpai-button cpai-secondary" type="submit" disabled={loading || disabled || !file}>{loading ? trUi("جاري الرفع...") : hasCv ? trUi("استبدال الملف") : trUi("رفع الملف")}</button>
      <ErrorNotice message={error} />
      {success && <p className="cpai-notice cpai-success" role="status">{trUi(success)}</p>}
    </form>
  )
}