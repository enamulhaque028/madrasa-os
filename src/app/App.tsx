import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { firebaseConfig } from '@/config/firebase'
import { DEMO_EMAIL, createDemoSource } from '@/data/demo'
import type { AuthState } from '@/data/source'
import type { Lang } from '@/domain/format'
import { can } from '@/domain/roles'
import { ConnectionError, Gate, NotMember, SignIn } from '@/features/auth/SignIn'
import { Dashboard } from '@/features/dashboard/Dashboard'
import { Fees } from '@/features/fees/Fees'
import { MonthlyFees } from '@/features/fees/MonthlyFees'
import { Donations, Expenses } from '@/features/money/Money'
import { Reports } from '@/features/money/Reports'
import { Settings } from '@/features/settings/Settings'
import { ComingSoon } from '@/features/soon/ComingSoon'
import { StudentEditor } from '@/features/students/StudentEditor'
import { StudentProfile } from '@/features/students/StudentProfile'
import { IdCards } from '@/features/id-cards/IdCards'
import { Promote } from '@/features/students/Promote'
import { StudentsExcel } from '@/features/students/StudentsExcel'
import { Students } from '@/features/students/Students'
import { Loading, ToastHost } from '@/ui/components'
import { UiContext } from '@/ui/i18n'
import { ALL_ITEMS } from './nav'
import { SessionContext, type Ready } from './session'
import { Shell } from './Shell'

/** Small device preferences only. Madrasa data is never kept in localStorage. */
function usePref<T extends string>(key: string, start: () => T, allowed: readonly T[]) {
  const [value, set] = useState<T>(() => { try { const v = localStorage.getItem(key) as T; return allowed.includes(v) ? v : start() } catch { return start() } })
  const save = useCallback((v: T) => { set(v); try { localStorage.setItem(key, v) } catch { /* private mode: keep for this visit */ } }, [key])
  return [value, save] as const
}

export function App() {
  const [lang, setLang] = usePref<Lang>('mos.lang', () => 'bn', ['bn', 'en'])
  const [theme, setTheme] = usePref('mos.theme', () => (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), ['light', 'dark'] as const)
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dataset.theme = theme }, [lang, theme])
  const ui = useMemo(() => ({ lang, setLang, theme, setTheme }), [lang, setLang, theme, setTheme])
  return <UiContext.Provider value={ui}><ToastHost><Access /></ToastHost></UiContext.Provider>
}

function Access() {
  const [state, setState] = useState<AuthState>({ status: firebaseConfig ? 'loading' : 'signedOut' })
  const [demo, setDemo] = useState<Ready | null>(null)
  const firebase = useRef<ReturnType<typeof import('@/data/firebase').startFirebase> | null>(null)

  useEffect(() => {
    if (!firebaseConfig || firebase.current) return
    const config = firebaseConfig
    import('@/data/firebase').then(
      (m) => { firebase.current ??= m.startFirebase(config, setState) },
      () => setState({ status: 'error', account: null, message: 'load' }),
    )
  }, [])

  const signOut = useCallback(() => void firebase.current?.signOut(), [])
  const openDemo = () => {
    const account = { email: DEMO_EMAIL, name: '', photo: null }
    setDemo({ status: 'ready', account, member: { id: DEMO_EMAIL, email: DEMO_EMAIL, name: 'নমুনা অ্যাডমিন', role: 'admin', active: true }, source: createDemoSource(), signOut: () => setDemo(null) })
  }

  const session = useMemo(() => demo ?? (state.status === 'ready' ? { ...state, signOut } : null), [demo, state, signOut])
  if (session) return <SessionContext.Provider value={session}><Screens member={session.member} /></SessionContext.Provider>
  if (state.status === 'loading') return <Gate><Loading /></Gate>
  if (state.status === 'notMember') return <NotMember email={state.account.email} onSignOut={signOut} />
  if (state.status === 'error') return <ConnectionError />
  return <SignIn onGoogle={firebaseConfig ? () => firebase.current?.signIn() ?? Promise.reject(new Error('not ready')) : null} onDemo={openDemo} />
}

function Screens({ member }: Pick<Ready, 'member'>) {
  return (
    // Without transitions: filters live in the address, and a delayed update loses the first of two quick changes.
    <HashRouter useTransitions={false}>
      {can(member.role, 'money.write') && <MonthlyFees />}
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Dashboard />} />
          <Route path="students" element={<Students />} />
          <Route path="students/new" element={<StudentEditor />} />
          <Route path="students/promote" element={<Promote />} />
          <Route path="id-cards" element={<IdCards />} />
          <Route path="students/excel" element={<StudentsExcel />} />
          <Route path="students/:id" element={<StudentProfile />} />
          <Route path="students/:id/edit" element={<StudentEditor />} />
          <Route path="settings/:tab?" element={<Settings />} />
          <Route path="fees/*" element={<Fees />} />
          <Route path="donations/*" element={<Donations />} />
          <Route path="expenses" element={<Expenses />} />
          <Route path="reports" element={<Reports />} />
          {ALL_ITEMS.filter((i) => i.phase).map((i) => <Route key={i.path} path={i.path} element={<ComingSoon item={i} />} />)}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
