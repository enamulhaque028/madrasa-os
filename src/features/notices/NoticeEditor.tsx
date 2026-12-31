import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Minus, Plus } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { hijriText } from '@/domain/calendars'
import { todayInDhaka } from '@/domain/format'
import { newestNotice, usualShift } from '@/domain/notices'
import { noticeSchema, type Notice, type WithId } from '@/domain/schemas'
import { BackButton, Empty, Field, Loading, PageHeader } from '@/ui/components'
import { isKey, useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'
import { useToast } from '@/ui/toast'

export function NoticeEditor() {
  const { id } = useParams()
  const { t } = useUi()
  const { can } = useSession()
  const { rows, error } = useRows('notices')
  // The form keeps the version it was opened with, so a newer one saved meanwhile is noticed.
  const [start, setStart] = useState<{ notice?: WithId<Notice>; blank: Omit<Notice, 'number'> } | null>(null)
  if (error) return <Empty title={t('err.load')} />
  if (!can('notices.write')) return <><BackButton to="/notices" /><div className="card"><Empty title={t('err.denied')} /></div></>
  if (!rows) return <Loading />
  if (!start) {
    const on = todayInDhaka()
    const notice = rows.find((r) => r.id === id)
    if (id && !notice) return <><BackButton to="/notices" /><div className="card"><Empty title={t('not.gone')} /></div></>
    setStart({ notice, blank: { title: '', body: '', on, hijriShift: usualShift(rows, on), signedBy: [...rows].sort(newestNotice)[0]?.signedBy ?? t('card.principal'), state: 'draft' } })
    return null
  }
  return <Form notice={start.notice} blank={start.blank} />
}

function Form({ notice, blank }: { notice?: WithId<Notice>; blank: Omit<Notice, 'number'> }) {
  const { t, date, lang } = useUi()
  const { source } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [v, setV] = useState(() => { const { title, body, on, hijriShift, signedBy, state } = notice ?? blank; return { title, body, on, hijriShift, signedBy, state } })
  const [errors, setErrors] = useState<Partial<Record<string, Key>>>({})
  const [failure, setFailure] = useState<Key | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (change: Partial<typeof v>) => { setV({ ...v, ...change }); setErrors((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !(k in change)))) }
  const say = (name: string) => { const k = errors[name]; return k && t(k) }
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(notice ? `/notices/${notice.id}` : '/notices', { replace: true }))
  const draft = v.state === 'draft'

  const save = async (state: Notice['state']) => {
    const parsed = noticeSchema.omit({ number: true }).safeParse({ ...v, state })
    if (!parsed.success) {
      const found: Record<string, Key> = {}
      for (const i of parsed.error.issues) found[String(i.path[0])] ??= isKey(i.message) ? i.message : 'err.save'
      setErrors(found)
      return document.querySelector<HTMLElement>(`main [name=${['title', 'body', 'on', 'signedBy'].find((n) => found[n])}]`)?.focus()
    }
    setBusy(true)
    setFailure(null)
    try {
      const id = await source.saveNotice(notice?.id ?? null, parsed.data, notice?.updatedAt)
      toast(t(draft && state === 'published' ? 'not.published' : 'ui.saved'))
      if (notice) back()
      else navigate(`/notices/${id}`, { replace: true })
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  const step = (by: number, label: Key, icon: typeof Plus) => {
    const Icon = icon
    return <button type="button" className="btn-icon border border-line" aria-label={t(label)} title={t(label)} disabled={Math.abs(v.hijriShift + by) > 2} onClick={() => set({ hijriShift: v.hijriShift + by })}><Icon size={18} /></button>
  }
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t(notice ? 'not.edit' : 'not.new')} />
      <form noValidate className="card space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); if (!busy) void save(v.state) }}>
        <Field label={`${t('not.subject')} *`} error={say('title')}>{(p) => <input {...p} name="title" className="input font-semibold" value={v.title} onChange={(e) => set({ title: e.target.value })} />}</Field>
        <Field label={`${t('not.body')} *`} error={say('body')} hint={t('not.bodyHelp')}>{(p) => <textarea {...p} name="body" rows={11} className="input resize-y leading-relaxed" value={v.body} onChange={(e) => set({ body: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('fee.date')} error={say('on')} hint={v.on && date(v.on)}>{(p) => <input {...p} type="date" name="on" className="input" value={v.on} onChange={(e) => set({ on: e.target.value })} />}</Field>
          <div role="group" aria-label={t('not.hijriDate')}>
            <p className="mb-1 text-sm font-semibold">{t('not.hijriDate')}</p>
            <div className="flex items-center gap-2">{step(-1, 'not.dayBefore', Minus)}<p aria-live="polite" className="min-w-0 flex-1 text-center font-semibold">{v.on ? hijriText(v.on, v.hijriShift, lang) : '-'}</p>{step(1, 'not.dayAfter', Plus)}</div>
            <p className="mt-1 text-sm text-soft">{t('not.moon')}</p>
          </div>
          <Field label={t('not.signedBy')} error={say('signedBy')}>{(p) => <input {...p} name="signedBy" className="input" value={v.signedBy} onChange={(e) => set({ signedBy: e.target.value })} />}</Field>
        </div>
        {failure && <p role="alert" className="rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
        <div className="flex flex-wrap justify-end gap-2 pt-2">
          <button type="button" className="btn-quiet max-sm:order-last max-sm:flex-1" onClick={back}>{t('ui.cancel')}</button>
          <button type="submit" className={`${draft ? 'btn-quiet' : 'btn-main min-w-[120px]'} max-sm:flex-1`} disabled={busy}>{t(draft ? 'not.saveDraft' : 'ui.save')}</button>
          {draft && <button type="button" className="btn-main max-sm:order-first max-sm:w-full" disabled={busy} onClick={() => save('published')}>{t('not.publish')}</button>}
        </div>
        {draft && <p className="text-right text-sm text-soft max-sm:text-left">{t('not.publishHelp')}</p>}
      </form>
    </div>
  )
}
