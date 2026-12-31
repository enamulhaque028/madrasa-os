import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Inbox, Loader2, X, XCircle } from 'lucide-react'
import { useUi } from './i18n'
import { ToastContext, type ToastKind } from './toast'

export function PageHeader({ title, sub, children }: { title: string; sub?: string; children?: ReactNode }) {
  return (
    <header className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="font-title text-2xl font-bold leading-snug sm:text-[28px]">{title}</h1>
        {sub && <p className="mt-0.5 text-soft">{sub}</p>}
      </div>
      {children}
    </header>
  )
}

/** Links between the parts of one page. The third value: only this exact address counts as open. */
export const Tabs = ({ label, tabs }: { label: string; tabs: [to: string, text: string, exact?: boolean][] }) => (
  <nav aria-label={label} className="flex w-full gap-1 rounded-xl bg-sunk p-1 sm:w-auto">
    {tabs.map(([to, text, exact]) => <NavLink key={to} to={to} end={exact} className={({ isActive }) => `flex min-h-[40px] flex-1 items-center justify-center whitespace-nowrap rounded-lg px-3 font-semibold sm:px-5 ${isActive ? 'bg-card text-brand shadow-sm' : 'text-soft hover:text-ink'}`}>{text}</NavLink>)}
  </nav>
)

/** Goes back to where the page was opened from, or to `to` when it was opened directly. */
export function BackButton({ to }: { to: string }) {
  const { t } = useUi()
  const navigate = useNavigate()
  return <button type="button" className="btn -ml-3 mb-2 px-3 text-soft hover:bg-sunk" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate(to, { replace: true }))}><ArrowLeft size={18} aria-hidden />{t('ui.back')}</button>
}

/** A button that opens a short list of links. Closes on a choice, Escape or a click elsewhere. */
export function Menu({ label, icon, children }: { label: string; icon: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); box.current?.querySelector('button')?.focus() } }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape) }
  }, [open])
  return (
    <div ref={box} className="relative">
      <button type="button" className="btn-quiet px-3.5" aria-expanded={open} onClick={() => setOpen(!open)}>{icon}{label}</button>
      {open && <div className="absolute right-0 top-full z-10 mt-2 w-60 space-y-1 rounded-2xl border border-line bg-card p-2 shadow-xl max-sm:left-0 max-sm:right-auto" onClick={() => setOpen(false)}>{children}</div>}
    </div>
  )
}

type Tone = 'brand' | 'gold' | 'bad' | 'plain'
const TONES: Record<Tone, string> = {
  brand: 'bg-brand-tint text-brand', gold: 'bg-gold-tint text-gold-ink', bad: 'bg-bad-tint text-bad', plain: 'bg-sunk text-soft',
}
export const Tag = ({ tone = 'plain', children }: { tone?: Tone; children: ReactNode }) => (
  <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[13px] font-semibold ${TONES[tone]}`}>{children}</span>
)

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: (p: { id: string; 'aria-invalid': boolean; 'aria-describedby'?: string }) => ReactNode }) {
  const id = useId()
  const note = error ?? hint
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-semibold">{label}</label>
      {children({ id, 'aria-invalid': !!error, 'aria-describedby': note ? `${id}-n` : undefined })}
      {note && <p id={`${id}-n`} className={`mt-1 text-sm ${error ? 'font-medium text-bad' : 'text-soft'}`}>{note}</p>}
    </div>
  )
}

export const Empty = ({ title, help, children }: { title: string; help?: string; children?: ReactNode }) => (
  <div className="flex flex-col items-center px-6 py-12 text-center">
    <span className="mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-sunk text-soft"><Inbox aria-hidden /></span>
    <p className="font-semibold">{title}</p>
    {help && <p className="mt-1 text-soft">{help}</p>}
    {children && <div className="mt-4">{children}</div>}
  </div>
)

export function Loading() {
  const { t } = useUi()
  return <div role="status" className="flex items-center justify-center gap-2 py-16 text-soft"><Loader2 className="animate-spin" size={20} aria-hidden />{t('ui.loading')}</div>
}

/** Native dialog: focus trap, Escape and screen-reader behaviour come from the browser. */
/** `light`: a click outside also closes it. Not for forms, where typed text would be lost. */
export function Modal({ title, onClose, children, wide, light }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; light?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  const { t } = useUi()
  useEffect(() => {
    const el = ref.current
    if (el && !el.open) el.showModal()
    return () => el?.close()
  }, [])
  return (
    <dialog ref={ref} aria-labelledby={id} onCancel={(e) => { e.preventDefault(); onClose() }} onClick={(e) => { if (light && e.target === e.currentTarget) onClose() }}
      className={`m-auto max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-2xl border border-line bg-card p-0 text-ink shadow-2xl backdrop:bg-black/50 ${wide ? 'max-w-2xl' : 'max-w-lg'}`}>
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-card py-2 pl-5 pr-2 print:hidden">
        <h2 id={id} className="text-lg font-bold">{title}</h2>
        <button type="button" className="btn-icon" onClick={onClose} aria-label={t('ui.close')}><X size={20} /></button>
      </div>
      <div className="p-5">{children}</div>
    </dialog>
  )
}

export function ToastHost({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; text: string; kind: ToastKind } | null>(null)
  const show = useCallback((text: string, kind: ToastKind = 'ok') => setToast({ id: Date.now(), text, kind }), [])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), toast.kind === 'ok' ? 3000 : 7000)
    return () => clearTimeout(timer)
  }, [toast])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8 print:hidden">
        {toast && (
          <div className="flex items-center gap-2 rounded-xl bg-ink px-4 py-3 font-semibold text-page shadow-xl">
            {toast.kind === 'ok' ? <CheckCircle2 size={20} aria-hidden /> : <XCircle size={20} aria-hidden />}{toast.text}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
