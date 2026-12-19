import { useState } from 'react'
import { useSelector, useDispatch } from 'react-redux'
import {
  Link,
  Navigate,
  Outlet,
  useNavigate,
  useSearchParams,
  useLocation,
} from 'react-router-dom'
import { Mail, UserRound, GraduationCap, Presentation, Clock, ShieldCheck, CheckCircle2, Heart, ShoppingCart, Menu } from 'lucide-react'
import { authService } from '../authService'
import { login, logout, selectAuthInitialized, selectAuthLoading, selectCurrentUser, updateAuthUser } from '../authSlice'
import { homeForUser } from '../../../routes/homeForUser'
import { loginDestination, verificationPath } from '../../../routes/loginDestination'
import { Brand, Button, Field, LinkButton, Loading, Notice } from '../../dev1/ui'
import { roleLabels } from '../../dev1/formatters'
import careerMap from '../../../assets/dev1/career-map.png'
import '../../dev1/dev1.css'

// The public header is a local fallback until DEV 2 supplies the shared layout.
export function PublicAccountLayout() {
  const user = useSelector(selectCurrentUser)
  const [open, setOpen] = useState(false)
  return <div className="cp1 cp-public" dir="rtl">
    <header className="cp-public-header">
      <Brand /><button className="cp-mobile-menu" aria-label="القائمة" onClick={() => setOpen(!open)}><Menu /></button>
      <nav className={open ? 'cp-public-nav cp-open' : 'cp-public-nav'}>
        <Link to="/courses">الدورات</Link><Link to="/career-paths">المسارات المهنية</Link><Link to="/mock-interviews">مقابلة تدريبية</Link><Link to="/register?role=instructor">درّب معنا</Link>
      </nav>
      <div className="cp-public-actions">{user ? <><Link to="/wishlist" aria-label="المفضلة"><Heart /></Link><Link to="/cart" aria-label="السلة"><ShoppingCart /></Link><LinkButton to="/profile"><UserRound size={18}/>حسابي</LinkButton></> : <><Link to="/login">تسجيل الدخول</Link><LinkButton to="/register" variant="primary">ابدأ مجاناً</LinkButton></>}</div>
    </header>
    <main className="cp-public-main"><Outlet /></main>
    <footer className="cp-footer"><span>CareerPath AI / الحساب</span><Link to="/">الرئيسية</Link></footer>
  </div>
}

function AuthFrame({ title, subtitle, children, centered = false, centerIcon: Icon = Mail }) {
  if (centered) return <div className="cp-center-card"><Icon className="cp-big-icon"/><h1>{title}</h1><p className="cp-subtitle">{subtitle}</p>{children}</div>
  return <div className="cp-auth-grid">
    <section className="cp-auth-form"><h1>{title}</h1><p className="cp-subtitle">{subtitle}</p>{children}</section>
    <aside className="cp-auth-art"><img src={careerMap} alt="خريطة المسار المهني" /><h2>كل مهارة تقرّبك من هدفك</h2><p>احفظ تقدّمك وتابع من حيث توقّفت.</p></aside>
  </div>
}

function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  async function run(action) {
    setError(null); setBusy(true)
    try { return await action() }
    catch (e) { setError(e); return undefined }
    finally { setBusy(false) }
  }
  return { busy, error, run, setError }
}

function useFields(initial) {
  const [values, setValues] = useState(initial)
  const onChange = e => setValues(v => ({ ...v, [e.target.name]: e.target.value }))
  return { values, onChange, setValues }
}

function GuestOnly({ children }) {
  const initialized = useSelector(selectAuthInitialized)
  const user = useSelector(selectCurrentUser)
  if (!initialized) return <Loading />
  return user ? <Navigate to={homeForUser(user)} replace /> : children
}
// Separate entry pages share the existing Sanctum authentication flow.
const loginPortals = {
  student: { title:'تسجيل دخول الطالب', subtitle:'سجّل الدخول لمتابعة خطتك ودوراتك.', icon:GraduationCap },
  instructor: { title:'تسجيل دخول المدرّب', subtitle:'سجّل الدخول لإدارة دوراتك ومتابعة طلابك.', icon:Presentation },
  admin: { title:'تسجيل دخول مدير المنصة', subtitle:'سجّل الدخول لإدارة المنصة.', icon:ShieldCheck },
}

export function LoginChoicePage() {
  const location = useLocation()
  return <GuestOnly><AuthFrame title="تسجيل الدخول" subtitle="اختر بوابة تسجيل الدخول المناسبة لحسابك.">
    <div className="cp-stack">
      {Object.entries(loginPortals).filter(([role]) => role !== 'admin').map(([role, portal]) => {
        const Icon = portal.icon
        return <LinkButton key={role} to={'/login/'+role} state={location.state} variant="secondary"><Icon size={20}/>{portal.title}</LinkButton>
      })}
      <LinkButton to="/register" variant="primary">إنشاء حساب جديد</LinkButton>
    </div>
  </AuthFrame></GuestOnly>
}
export function LoginPage({ role = 'student' }) {
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const location = useLocation()

  const user = useSelector(selectCurrentUser)
  const initialized = useSelector(selectAuthInitialized)
  const loading = useSelector(selectAuthLoading)

  const { values, onChange } = useFields({
    email: '',
    password: '',
  })

  const action = useAction()
  const portal = loginPortals[role]

  function destinationFor(account) {
    return loginDestination(account, location.state?.from)
  }

  async function submit(e) {
    e.preventDefault()
    if (loading || action.busy) return

    await action.run(async () => {
      const authenticated = await dispatch(login(values)).unwrap()

      if (authenticated.role === role) {
        navigate(destinationFor(authenticated), {
          replace: true,
          state: location.state,
        })
      }
    })
  }

  async function handleLogout() {
    await action.run(async () => {
      await dispatch(logout()).unwrap()

      navigate('/login/' + role, {
        replace: true,
        state: location.state,
      })
    })
  }

  if (!initialized) {
    return <Loading />
  }

  if (user?.role === role) {
    return <Navigate to={destinationFor(user)} state={location.state} replace />
  }

  if (user) {
    return (
      <AuthFrame
        title={portal.title}
        subtitle="نوع الحساب لا يتطابق مع بوابة تسجيل الدخول."
      >
        <div className="cp-stack">
          <Notice
            error={
              'أنت مسجّل دخول بحساب ' +
              (roleLabels[user.role] || user.role) +
              '. لا يمكنك استخدام هذه البوابة بصلاحيات مختلفة.'
            }
          />

          <LinkButton
            to={homeForUser(user)}
            variant="primary"
          >
            متابعة إلى حسابي
          </LinkButton>

          <Notice error={action.error} />

          <Button
            variant="secondary"
            disabled={action.busy || loading}
            onClick={handleLogout}
          >
            تسجيل الخروج لتبديل الحساب
          </Button>
        </div>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame
      title={portal.title}
      subtitle={portal.subtitle}
    >
      <form onSubmit={submit} className="cp-stack">

        <Field
          label="البريد الإلكتروني"
          name="email"
          type="email"
          icon={Mail}
          value={values.email}
          onChange={onChange}
          required
          autoComplete="email"
          error={action.error?.errors?.email}
        />

        <Field
          label="كلمة المرور"
          name="password"
          type="password"
          value={values.password}
          onChange={onChange}
          required
          autoComplete="current-password"
        />

        <Link
          className="cp-forgot"
          to={'/forgot-password?role=' + role}
        >
          نسيت كلمة المرور؟
        </Link>

        <Notice error={action.error} />
        {action.error?.errors?.email?.includes('Please verify your email address before signing in.') && (
          <LinkButton to={verificationPath(values.email)} state={location.state}>
            تفعيل البريد الإلكتروني
          </LinkButton>
        )}

        <Button disabled={loading || action.busy}>
          {portal.title}
        </Button>

        {role !== 'admin' && (
          <LinkButton to={'/register?role=' + role}>
            إنشاء حساب جديد
          </LinkButton>
        )}

        <LinkButton to="/login" state={location.state}>
          اختيار بوابة دخول أخرى
        </LinkButton>

      </form>
    </AuthFrame>
  )
}

export function RegisterPage() {
  const [params] = useSearchParams()
  const [role, setRole] = useState(params.get('role') === 'instructor' ? 'instructor' : 'student')
  const { values, onChange } = useFields({ name:'', email:'', password:'', password_confirmation:'' })
  const action = useAction(), navigate = useNavigate()
  async function submit(e) {
    e.preventDefault()

    if (values.password !== values.password_confirmation) {
      action.setError({ message: 'كلمتا المرور غير متطابقتين.' })
      return
    }

    await action.run(async () => {
      await authService.register({ ...values, role })

      navigate(
        '/verify-email?email=' + encodeURIComponent(values.email),
        { replace: true }
      )
    })
  }
  return <GuestOnly><AuthFrame title={role === 'instructor' ? 'انضم كمدرّب' : 'أنشئ حسابك'} subtitle={role === 'instructor' ? 'يراجع فريق المنصة طلبك قبل بدء التدريس.' : 'اختر نوع الحساب ثم أدخل بياناتك.'}>
    <form className="cp-stack" onSubmit={submit}>
      <div className="cp-role-tabs"><Button type="button" variant={role === 'student' ? 'primary' : 'secondary'} onClick={() => setRole('student')}><GraduationCap size={18}/>طالب</Button><Button type="button" variant={role === 'instructor' ? 'primary' : 'secondary'} onClick={() => setRole('instructor')}><Presentation size={18}/>مدرّب</Button></div>
      <Field label="الاسم الكامل" name="name" icon={UserRound} value={values.name} onChange={onChange} required maxLength={255} autoComplete="name"/>
      <Field label="البريد الإلكتروني" name="email" type="email" icon={Mail} value={values.email} onChange={onChange} required maxLength={255} autoComplete="email"/>
      <Field label="كلمة المرور" name="password" type="password" value={values.password} onChange={onChange} minLength={8} required autoComplete="new-password"/>
      <Field label="تأكيد كلمة المرور" name="password_confirmation" type="password" value={values.password_confirmation} onChange={onChange} minLength={8} required autoComplete="new-password"/>
      {role === 'instructor' && <Notice>يحتاج حساب المدرّب إلى موافقة مدير المنصة.</Notice>}
      <Notice error={action.error}/><Button disabled={action.busy}>{role === 'student' ? 'إنشاء حساب طالب' : 'إرسال طلب الانضمام'}</Button><LinkButton to={'/login/'+role}>لديّ حساب بالفعل</LinkButton>
    </form>
  </AuthFrame></GuestOnly>
}

export function ForgotPasswordPage() {
  const [params] = useSearchParams()
  const role = params.get('role')
  const loginPath = Object.hasOwn(loginPortals, role) ? '/login/'+role : '/login'
  const { values, onChange } = useFields({ email:'' })
  const action = useAction(), [sent,setSent] = useState(false)
  async function submit(e) { e.preventDefault(); await action.run(async () => { await authService.forgotPassword(values.email); setSent(true) }) }
  return <AuthFrame centered={sent} centerIcon={CheckCircle2} title={sent ? 'أرسلنا رابط الاسترجاع' : 'استرجاع كلمة المرور'} subtitle={sent ? 'تحقّق من صندوق بريدك إذا كان الحساب موجوداً.' : 'أدخل البريد الإلكتروني المرتبط بحسابك.'}>
    {sent ? <div className="cp-stack"><LinkButton to={loginPath} variant="primary">العودة لتسجيل الدخول</LinkButton><Button variant="secondary" disabled={action.busy} onClick={() => setSent(false)}>إعادة المحاولة</Button></div> : <form className="cp-stack" onSubmit={submit}>
      <Field label="البريد الإلكتروني" name="email" type="email" icon={Mail} value={values.email} onChange={onChange} required/><Notice error={action.error}/>
      <Button disabled={action.busy}>إرسال رابط الاسترجاع</Button><LinkButton to={loginPath}>العودة لتسجيل الدخول</LinkButton>
    </form>}
  </AuthFrame>
}

export function ResetPasswordPage() {
  const [params] = useSearchParams(), navigate = useNavigate(), action = useAction()
  const { values, onChange } = useFields({ email:params.get('email') || '', password:'', password_confirmation:'' })
  async function submit(e) {
    e.preventDefault()
    if (values.password !== values.password_confirmation) { action.setError({ message:'كلمتا المرور غير متطابقتين.' }); return }
    await action.run(async () => { await authService.resetPassword({ ...values, token:params.get('token') }); navigate('/login', { replace:true }) })
  }
  return <AuthFrame title="تعيين كلمة مرور جديدة" subtitle="استخدم كلمة مرور قوية لحماية حسابك.">
    {!params.get('token') ? <><Notice error="رابط الاسترجاع غير صالح."/><LinkButton to="/forgot-password">طلب رابط جديد</LinkButton></> : <form className="cp-stack" onSubmit={submit}>
      <Field label="البريد الإلكتروني" name="email" type="email" value={values.email} onChange={onChange} required/>
      <Field label="كلمة المرور الجديدة" name="password" type="password" minLength={8} value={values.password} onChange={onChange} required/>
      <Field label="تأكيد كلمة المرور" name="password_confirmation" type="password" minLength={8} value={values.password_confirmation} onChange={onChange} required/><Notice error={action.error}/><Button disabled={action.busy}>حفظ كلمة المرور</Button>
    </form>}
  </AuthFrame>
}

export function VerifyEmailPage() {
  const [params] = useSearchParams()
  const location = useLocation()
  const user = useSelector(selectCurrentUser)
  const dispatch = useDispatch()
  const initialized = useSelector(selectAuthInitialized)
  const { values, onChange } = useFields({ email: params.get('email') || '', code: '' })
  const email = user?.email || values.email.trim()
  const action = useAction()
  const [message, setMessage] = useState('')
  const [verified, setVerified] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setMessage('')
    if (!/^\d{6}$/.test(values.code)) {
      action.setError({ message: 'أدخل رمز التحقق المكوّن من ستة أرقام.' })
      return
    }
    await action.run(async () => {
      await authService.verifyEmailOtp({ email, code: values.code })
      setVerified(true)
      if (user) dispatch(updateAuthUser(await authService.getCurrentUser()))
    })
  }

  async function resend() {
    setMessage('')
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
      action.setError({ message: 'أدخل بريداً إلكترونياً صالحاً.' })
      return
    }
    await action.run(async () => {
      await authService.resendEmailOtp(email)
      setMessage('إذا كان الحساب بحاجة إلى التحقق فسيُرسل رمز جديد إلى بريدك.')
    })
  }

  if (!initialized) return <Loading />
  if (user?.email_verified) return <Navigate to={loginDestination(user, location.state?.from)} replace />
  if (verified) {
    return <AuthFrame centered centerIcon={CheckCircle2} title="تم تفعيل البريد الإلكتروني"
      subtitle="يمكنك الآن تسجيل الدخول والمتابعة.">
      <LinkButton to={user ? '/profile' : '/login'} state={location.state} variant="primary">
        المتابعة إلى حسابي
      </LinkButton>
      {user && <Button variant="secondary" disabled={action.busy} onClick={() => action.run(async () => dispatch(updateAuthUser(await authService.getCurrentUser())))}>تحديث حالة الحساب</Button>}
      <Notice error={action.error} />
    </AuthFrame>
  }

  return <AuthFrame centered title="تفعيل البريد الإلكتروني" subtitle="أدخل الرمز المكوّن من ستة أرقام المرسل إلى بريدك.">
    <form className="cp-stack" onSubmit={submit}>
      <Field label="البريد الإلكتروني" name="email" type="email" value={email} onChange={onChange} readOnly={!!user} required autoComplete="email" />
      <Field label="رمز التحقق" name="code" type="text" value={values.code} onChange={onChange}
        required maxLength={6} inputMode="numeric" autoComplete="one-time-code" dir="ltr" />
      <Notice error={action.error} success={message} />
      <Button disabled={action.busy}>تفعيل البريد الإلكتروني</Button>
      <Button type="button" variant="secondary" disabled={action.busy} onClick={resend}>إعادة إرسال الرمز</Button>
      {user ? <>
        <Button type="button" variant="secondary" disabled={action.busy} onClick={() => action.run(async () => dispatch(updateAuthUser(await authService.getCurrentUser())))}>تحديث حالة التفعيل</Button>
        <Button type="button" variant="secondary" disabled={action.busy} onClick={() => action.run(() => dispatch(logout()).unwrap())}>تسجيل الخروج</Button>
      </> : <LinkButton to="/login" state={location.state}>العودة لتسجيل الدخول</LinkButton>}
    </form>
  </AuthFrame>
}

export function InstructorStatusPage() {
  const user = useSelector(selectCurrentUser), dispatch = useDispatch(), navigate = useNavigate(), action = useAction()
  if (user?.role !== 'instructor' || user?.instructor_status === 'approved') return <Navigate to={homeForUser(user)} replace />
  const title = { pending:'طلبك قيد المراجعة', rejected:'لم تتم الموافقة على الطلب', suspended:'حساب المدرّب موقوف' }[user?.instructor_status] || 'طلب الانضمام'
  return <AuthFrame centered centerIcon={Clock} title={title} subtitle="يراجع فريق المنصة طلبات المدرّبين.">
    <div className="cp-stack">{user?.rejection_reason && <Notice>{user.rejection_reason}</Notice>}<Notice error={action.error}/>
      <Button disabled={action.busy} onClick={() => action.run(async () => { const updated = await authService.getCurrentUser(); dispatch(updateAuthUser(updated)); if (updated.instructor_status === 'approved') navigate(homeForUser(updated)) })}>تحديث حالة الطلب</Button>
      <LinkButton to="/profile">حسابي</LinkButton><Button variant="secondary" disabled={action.busy} onClick={() => action.run(async () => { await dispatch(logout()).unwrap(); navigate('/login') })}>تسجيل الخروج</Button>
    </div>
  </AuthFrame>
}
export function AccountUnavailablePage() {
  const user = useSelector(selectCurrentUser)
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const action = useAction()
  return <AuthFrame title="الحساب غير متاح" subtitle="تواصل مع إدارة المنصة.">
    <ShieldCheck className="cp-big-icon" />
    <Notice error={action.error} />
    {user ? <Button disabled={action.busy} onClick={() => action.run(async () => {
      await dispatch(logout()).unwrap()
      navigate('/login', { replace: true })
    })}>تسجيل الخروج</Button> : <LinkButton to="/login">تسجيل الدخول</LinkButton>}
  </AuthFrame>
}
