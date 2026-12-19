import { useMarketplaceLocale as useUiLocale } from '../marketplace/theme/languageContext'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Image, UserRound } from 'lucide-react'
import { useActionMutation } from './instructorApi'
import { Dialog, Field, Heading, LoadingButton, Problem } from './ui'

export function InstructorProfile({ user }) {
  const { t: trUi } = useUiLocale()

  const [action, request] = useActionMutation()
  const [photo, setPhoto] = useState(null)
  const [error, setError] = useState(null)
  const [saved, setSaved] = useState(false)
  const [preview, setPreview] = useState(false)

  async function submit(event) {
    event.preventDefault()
    setError(null)
    setSaved(false)
    const data = Object.fromEntries(new FormData(event.currentTarget))
    try {
      await action({ method: 'PATCH', url: '/profile', data, tags: ['Session'] }).unwrap()
      if (photo) {
        const avatar = new FormData()
        avatar.set('avatar', photo)
        await action({ method: 'POST', url: '/profile/avatar', data: avatar, tags: ['Session'] }).unwrap()
        setPhoto(null)
      }
      setSaved(true)
    } catch (failure) {
      setError(failure)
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
        {saved && <span role="status" className="iw-success">{trUi("تم حفظ الملف.")}</span>}
        <div className="iw-form-actions"><LoadingButton className="iw-primary" pending={request.isLoading} type="submit">{trUi("حفظ الملف")}</LoadingButton>
          <Link className="iw-btn" to="/instructor">{trUi("إلغاء")}</Link>
        </div>
      </form>
      <aside className="iw-options"><h2>{trUi("خيارات إضافية")}</h2><button type="button" onClick={() => setPreview(true)}><UserRound size={17} />{trUi("معاينة الملف")}</button></aside>
    </div>
    {preview && <Dialog title={trUi("معاينة الملف")} onClose={() => setPreview(false)}>
      <div className="iw-stack"><strong dir="auto">{user.name}</strong><p className="iw-preline" dir="auto">{user.bio || trUi("لا توجد نبذة بعد.")}</p></div>
    </Dialog>}
  </>
}
