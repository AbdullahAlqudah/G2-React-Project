import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { updateAuthUser } from '../auth/authSlice'
import { dev1Api } from '../dev1/dataApi'
import { Image, UserRound } from 'lucide-react'
import { useActionMutation } from './instructorApi'
import { Dialog, Field, Heading, LoadingButton, Problem } from './ui'

export function InstructorProfile({ user }) {
  const { t: trUi } = useUiLocale()

  const [action, request] = useActionMutation()
  const dispatch = useDispatch()
  const [busy, setBusy] = useState(false)
  const [photo, setPhoto] = useState(null)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  const [preview, setPreview] = useState(false)

  async function submit(event) {
    event.preventDefault()
    if (busy) return
    setError(null)
    setSaved(false)
    if (photo && (!photo.size || photo.size > 2 * 1024 * 1024)) {
      setError({ message: 'اختر صورة صالحة لا تتجاوز 2 MB.' })
      return
    }
    setBusy(true)
    const data = Object.fromEntries(new FormData(event.currentTarget))
    try {
      const updated = await action({ method: 'PATCH', url: '/profile', data }).unwrap()
      dispatch(updateAuthUser(updated.data))
      dispatch(dev1Api.util.invalidateTags(['Profile']))
      if (photo) {
        const avatar = new FormData()
        avatar.set('avatar', photo)
        const updatedAvatar = await action({ method: 'POST', url: '/profile/avatar', data: avatar }).unwrap()
        dispatch(updateAuthUser(updatedAvatar.data))
        dispatch(dev1Api.util.invalidateTags(['Profile']))
        setPhoto(null)
      }
      setSaved(true)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return <>
    <Heading title={trUi("ملف المدرّب")} description={trUi("راجع بياناتك قبل الحفظ.")} />
    <div className="iw-split">
      <form className="iw-panel iw-stack iw-editor-panel" onSubmit={submit}>
        <Field label={trUi("الاسم")}><input name="name" defaultValue={user.name} dir="auto" maxLength={255} required /></Field>
        <Field label={trUi("رقم الهاتف")}><input name="phone" type="tel" defaultValue={user.phone ?? ''} maxLength={20} /></Field>
        <Field label={trUi("نبذة")}><textarea name="bio" dir="auto" defaultValue={user.bio ?? ''} rows={4} maxLength={2000} /></Field>
        <label className="iw-field">
          <span>{trUi("الصورة")}</span>
          <span className="iw-form-file"><bdi>{photo?.name ?? (user.avatar ? user.avatar.split('/').at(-1) : trUi("اختر صورة"))}</bdi><Image size={18} />
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => {
              setPhoto(event.target.files[0] ?? null)
              event.target.value = ''
            }} />
          </span>
        </label>
        <Problem error={error} />
        {saved && <span role="status" className="iw-success">{trUi('تم حفظ الملف.')}</span>}
        <div className="iw-form-actions"><LoadingButton className="iw-primary" pending={busy || request.isLoading} type="submit">{trUi('حفظ الملف')}</LoadingButton>
          <Link className="iw-btn" to="/instructor">{trUi('إلغاء')}</Link>
        </div>
      </form>
      <aside className="iw-options"><h2>{trUi('خيارات إضافية')}</h2><Link to="/profile/settings">{trUi('تغيير كلمة المرور')}</Link><Link to="/profile">{trUi('إدارة الحساب')}</Link><button type="button" onClick={() => setPreview(true)}><UserRound size={17} />{trUi('معاينة الملف')}</button></aside>
    </div>
    {preview && <Dialog title={trUi("معاينة الملف")} onClose={() => setPreview(false)}>
      <div className="iw-stack"><strong dir="auto">{user.name}</strong><p className="iw-preline" dir="auto">{user.bio || trUi("لا توجد نبذة بعد.")}</p></div>
    </Dialog>}
  </>
}
