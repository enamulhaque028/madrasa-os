import { useState, type ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'
import { Pattern, Star } from '@/ui/Logo'
import { useUi, type Key } from '@/ui/i18n'

const GoogleMark = () => <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z" /><path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.800 47 24.500z" /><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600l8-6.200z" /><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z" /></svg>

export function Gate({ children }: { children: ReactNode }) {
  const { t, lang, setLang } = useUi()
  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-rail px-4 py-10">
      <Pattern />
      <div className="relative w-full max-w-md">
        <div className="mb-6 text-center text-white"><Star className="mx-auto mb-3 h-16 w-16 text-gold" /><h1 className="font-title text-3xl font-bold leading-snug">{t('app.name')}</h1><p className="mt-1 text-rail-ink">{t('app.tagline')}</p></div>
        <div className="card p-6 sm:p-7">{children}</div>
        <button type="button" className="mx-auto mt-4 block min-h-[44px] px-4 font-semibold text-rail-ink hover:text-white" onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}>{t('ui.lang')}</button>
      </div>
    </main>
  )
}

export function SignIn({ onGoogle, onDemo }: { onGoogle: (() => Promise<void>) | null; onDemo: () => void }) {
  const { t } = useUi()
  const [error, setError] = useState<Key | null>(null)
  const [busy, setBusy] = useState(false)
  const go = async () => {
    if (!onGoogle) return
    setBusy(true); setError(null)
    try { await onGoogle() } catch (e) {
      const code = (e as { code?: string }).code
      if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') setError(code === 'auth/popup-blocked' ? 'auth.popup' : code === 'auth/network-request-failed' ? 'auth.connection' : 'auth.failed')
    } finally { setBusy(false) }
  }
  return (
    <Gate>
      {onGoogle
        ? <><button type="button" className="btn-quiet min-h-[52px] w-full text-base" disabled={busy} onClick={go}><GoogleMark />{t('auth.google')}</button><p className="mt-3 flex items-center justify-center gap-1.5 text-sm text-soft"><ShieldCheck size={16} aria-hidden />{t('auth.staffOnly')}</p></>
        : <p className="rounded-xl bg-gold-tint px-4 py-3 text-center font-medium text-gold-ink">{t('auth.notConfigured')}</p>}
      {error && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 text-center font-semibold text-bad">{t(error)}</p>}
      <div className="mt-5 border-t border-line pt-5 text-center"><button type="button" className={`${onGoogle ? 'btn-quiet' : 'btn-main'} w-full`} onClick={onDemo}>{t('auth.demo')}</button><p className="mt-2 text-sm text-soft">{t('auth.demoHint')}</p></div>
    </Gate>
  )
}

export function NotMember({ email, onSignOut }: { email: string; onSignOut: () => void }) {
  const { t } = useUi()
  return <Gate><div className="text-center"><h2 className="text-xl font-bold">{t('auth.notMember')}</h2><p className="mt-2 text-soft">{t('auth.notMemberHelp')}</p><p className="my-4 break-all rounded-xl bg-sunk px-4 py-3 font-semibold">{email}</p><button type="button" className="btn-main w-full" onClick={onSignOut}>{t('auth.other')}</button></div></Gate>
}
/** With an account signed in there is a way to change it, so that nobody is stuck on this screen. */
export function ConnectionError({ onSignOut }: { onSignOut: (() => void) | null }) {
  const { t } = useUi()
  return <Gate><div className="text-center"><p role="alert" className="mb-4 font-semibold">{t('auth.connection')}</p><button type="button" className="btn-main w-full" onClick={() => location.reload()}>{t('ui.retry')}</button>{onSignOut && <button type="button" className="btn-quiet mt-3 w-full" onClick={onSignOut}>{t('auth.other')}</button>}</div></Gate>
}
