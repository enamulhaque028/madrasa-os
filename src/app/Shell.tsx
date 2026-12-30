import { useEffect, useRef, useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { Languages, LogOut, Menu, Moon, Sun, WifiOff } from 'lucide-react'
import { Modal } from '@/ui/components'
import { Pattern, Star } from '@/ui/Logo'
import { useUi } from '@/ui/i18n'
import { ALL_ITEMS, NAV, PHONE_TABS, type NavItem } from './nav'
import { useOnline, useRows, useSession } from './session'

function Item({ item, onClick, rail }: { item: NavItem; onClick?: () => void; rail?: boolean }) {
  const { t } = useUi()
  const look = rail
    ? ['text-rail-ink hover:bg-white/10', 'bg-white/15 text-white shadow-[inset_3px_0_0_rgb(var(--gold))]']
    : ['text-ink hover:bg-sunk', 'bg-brand-tint text-brand']
  return (
    <NavLink to={item.path} end={item.path === '/'} onClick={onClick}
      className={({ isActive }) => `flex min-h-[44px] items-center gap-3 rounded-xl px-3 font-medium transition-colors ${look[isActive ? 1 : 0]}`}>
      <item.icon size={20} aria-hidden className="shrink-0" />{t(item.label)}
    </NavLink>
  )
}

function Tools() {
  const { t, lang, setLang, theme, setTheme } = useUi()
  const dark = theme === 'dark'
  return (
    <>
      <button type="button" className="btn-icon w-auto gap-1.5 px-3 text-sm font-semibold" onClick={() => setLang(lang === 'bn' ? 'en' : 'bn')}><Languages size={18} aria-hidden />{t('ui.lang')}</button>
      <button type="button" className="btn-icon" aria-label={t(dark ? 'ui.theme.light' : 'ui.theme.dark')} title={t(dark ? 'ui.theme.light' : 'ui.theme.dark')} onClick={() => setTheme(dark ? 'light' : 'dark')}>{dark ? <Sun size={20} /> : <Moon size={20} />}</button>
    </>
  )
}

export function Shell() {
  const { t, lang } = useUi()
  const { member, signOut, source } = useSession()
  const profile = useRows('settings').rows?.[0]
  const online = useOnline()
  const { pathname } = useLocation()
  const [more, setMore] = useState(false)
  const main = useRef<HTMLElement>(null)
  const name = (lang === 'bn' ? profile?.nameBn : profile?.nameEn || profile?.nameBn) || t('app.name')

  // Only when the page changes: `t` is new on every draw, so it must not be listed here.
  useEffect(() => {
    setMore(false)
    window.scrollTo(0, 0)
  }, [pathname])
  const item = ALL_ITEMS.find((i) => (i.path === '/' ? pathname === '/' : pathname.startsWith(i.path)))
  const title = item ? `${t(item.label)} · ${name}` : name
  useEffect(() => { document.title = title }, [title])

  return (
    <div className="min-h-dvh lg:pl-64">
      <a href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }} className="sr-only z-50 rounded-xl bg-card px-4 py-3 font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">{t('ui.skip')}</a>

      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col overflow-hidden bg-rail text-rail-ink lg:flex print:hidden">
        <Pattern />
        <div className="relative flex items-center gap-3 px-5 pb-4 pt-6">
          <Star className="h-11 w-11 shrink-0 text-gold" />
          <p className="font-title text-[17px] font-bold leading-snug text-white">{name}</p>
        </div>
        <nav aria-label={t('nav.main')} className="relative flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {NAV.map((g) => (
            <div key={g.group ?? 'top'} className="space-y-1">
              {g.group && <p className="px-3 text-[13px] font-semibold text-rail-ink/70">{t(g.group)}</p>}
              {g.items.map((i) => <Item key={i.path} item={i} rail />)}
            </div>
          ))}
        </nav>
        <div className="relative flex items-center gap-2 border-t border-white/10 py-3 pl-5 pr-2">
          <div className="min-w-0 flex-1"><p className="truncate font-semibold text-white">{member.name}</p><p className="text-sm">{t(`role.${member.role}`)}</p></div>
          <button type="button" onClick={signOut} aria-label={t('auth.signOut')} title={t('auth.signOut')} className="inline-flex h-11 w-11 items-center justify-center rounded-xl hover:bg-white/10"><LogOut size={19} /></button>
        </div>
      </aside>

      <div className="sticky top-0 z-10 border-b border-line bg-page/95 print:hidden">
        <div className="flex h-14 items-center gap-2 px-4 sm:px-6">
          <Star className="h-8 w-8 shrink-0 text-brand lg:hidden" />
          <p className="min-w-0 flex-1 truncate font-title font-bold lg:invisible">{name}</p>
          <Tools />
        </div>
        {source.demo && <p className="bg-gold-tint px-4 py-1.5 text-center text-sm font-semibold text-gold-ink">{t('ui.demo')}</p>}
        {!online && <p role="status" className="flex items-center justify-center gap-2 bg-bad-tint px-4 py-1.5 text-center text-sm font-semibold text-bad"><WifiOff size={16} className="shrink-0" aria-hidden />{t('ui.offline')}</p>}
      </div>

      <main id="main" ref={main} tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-28 pt-6 outline-none sm:px-6 lg:pb-12"><Outlet /></main>

      <nav aria-label={t('nav.main')} className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        {PHONE_TABS.map((p) => ALL_ITEMS.find((i) => i.path === p)!).map((i) => (
          <NavLink key={i.path} to={i.path} end={i.path === '/'} className={({ isActive }) => `flex min-h-[60px] flex-col items-center justify-center gap-0.5 px-1 text-center text-[12px] font-semibold leading-tight ${isActive ? 'text-brand' : 'text-soft'}`}><i.icon size={21} aria-hidden />{t(i.short ?? i.label)}</NavLink>
        ))}
        <button type="button" onClick={() => setMore(true)} aria-haspopup="dialog" className={`flex min-h-[60px] flex-col items-center justify-center gap-0.5 text-[12px] font-semibold ${PHONE_TABS.some((p) => pathname === p || (p !== '/' && pathname.startsWith(`${p}/`))) ? 'text-soft' : 'text-brand'}`}><Menu size={21} aria-hidden />{t('nav.more')}</button>
      </nav>
      {more && (
        <Modal title={t('nav.more')} light onClose={() => setMore(false)}>
          <nav aria-label={t('nav.more')} className="space-y-1">{ALL_ITEMS.filter((i) => !PHONE_TABS.includes(i.path)).map((i) => <Item key={i.path} item={i} onClick={() => setMore(false)} />)}</nav>
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
            <div className="min-w-0"><p className="truncate font-semibold">{member.name}</p><p className="text-sm text-soft">{t(`role.${member.role}`)}</p></div>
            <button type="button" className="btn-quiet" onClick={signOut}><LogOut size={18} aria-hidden />{t('auth.signOut')}</button>
          </div>
        </Modal>
      )}
    </div>
  )
}
