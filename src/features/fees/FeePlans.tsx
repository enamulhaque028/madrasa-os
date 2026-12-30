import { useState, type FormEvent } from 'react'
import { Pencil, Plus, PowerOff, Trash2 } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { ACCOUNTS_AT_ONCE } from '@/data/source'
import { chargesToAdd, chargesToDrop, monthsBetween, newPrices, owedFor, type AccountChange } from '@/domain/fees'
import { parseTaka, todayInDhaka } from '@/domain/format'
import { FEE_WHO, feePlanSchema, type ClassRoom, type FeePlan, type Session, type Student, type FeeAccount, type WithId } from '@/domain/schemas'
import { currentSession } from '@/domain/students'
import { Progress, useInParts } from '@/features/students/inParts'
import { Empty, Field, Loading, Modal, Tag } from '@/ui/components'
import { isKey, useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'
import { useToast } from '@/ui/toast'
import { useAccounts } from './MonthlyFees'

export function FeePlans() {
  const { t, taka, months } = useUi()
  const { can } = useSession()
  const plans = useRows('feePlans')
  const sessions = useRows('sessions').rows
  const classes = useRows('classes').rows
  const students = useRows('students').rows
  const { accounts } = useAccounts()
  const [open, setOpen] = useState<{ row: WithId<FeePlan> | null } | null>(null)
  const [deleting, setDeleting] = useState<WithId<FeePlan> | null>(null)
  if (plans.error) return <Empty title={t('err.load')} />
  if (!plans.rows || !sessions || !classes || !students || !accounts) return <Loading />
  const usable = classes.filter((c) => c.active).sort((a, b) => a.order - b.order)
  const groups = [...sessions].sort((a, b) => b.startsOn.localeCompare(a.startsOn)).map((s) => ({ session: s, rows: plans.rows!.filter((p) => p.sessionId === s.id).sort((a, b) => Number(b.active) - Number(a.active) || a.kind.localeCompare(b.kind) || a.month.localeCompare(b.month)) })).filter((g) => g.rows.length)
  const range = (p: FeePlan) => { const list = Object.values(p.rates).filter(Boolean); const [a, b] = [Math.min(...list), Math.max(...list)]; return !list.length ? '-' : a === b ? taka(a) : `${taka(a)} – ${taka(b)}` }
  return (
    <>
      {!groups.length && <Empty title={t('ui.none')} help={t('plan.nameHint')} />}
      {groups.map(({ session, rows }) => (
        <div key={session.id}>
          <h3 className="border-b border-line bg-sunk/60 px-5 py-2 text-sm font-semibold text-soft">{session.name}</h3>
          <ul className="divide-y divide-line border-b border-line last:border-0">{rows.map((p) => (
            <li key={p.id} className="flex min-h-[64px] items-center gap-3 px-5 py-2.5">
              <div className="min-w-0 flex-1"><p className={`font-semibold ${p.active ? '' : 'text-soft'}`}>{p.name}</p><p className="text-sm text-soft">{t(`plan.${p.kind}`)} · {months([p.month])} · {t(`plan.${p.who}`)}</p><p className="text-sm font-semibold">{range(p)}</p></div>
              {!p.active && <Tag>{t('ui.inactive')}</Tag>}
              {can('settings.write') && <button type="button" className="btn-icon" aria-label={`${t('ui.edit')}: ${p.name}`} onClick={() => setOpen({ row: p })}><Pencil size={18} /></button>}
              {can('records.delete') && <button type="button" className="btn-icon -ml-2 hover:text-bad" aria-label={`${t('ui.delete')}: ${p.name}`} onClick={() => setDeleting(p)}><Trash2 size={18} /></button>}
            </li>
          ))}</ul>
        </div>
      ))}
      {can('settings.write') && (sessions.length && usable.length
        ? <div className="p-4"><button type="button" className="btn-quiet w-full sm:w-auto" onClick={() => setOpen({ row: null })}><Plus size={19} aria-hidden />{t('ui.add')}</button></div>
        : <p className="p-5 text-soft">{t('stu.setup')}</p>)}
      {open && <PlanForm row={open.row} sessions={sessions} classes={usable} students={students} accounts={accounts} onClose={() => setOpen(null)} />}
      {deleting && <DeletePlan plan={deleting} accounts={accounts} onClose={() => setDeleting(null)} />}
    </>
  )
}

/** Delete is for a mistake: what is still unpaid goes too. A fee that has ended is only turned off, and old dues stay. */
function DeletePlan({ plan, accounts, onClose }: { plan: WithId<FeePlan>; accounts: ReadonlyMap<string, FeeAccount>; onClose: () => void }) {
  const { t, n, taka } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Key | null>(null)
  const [progress, run] = useInParts()
  const [owed] = useState(() => owedFor(accounts, plan.id))
  const work = async (job: () => Promise<Key | null | undefined>, done: Key) => {
    setBusy(true)
    setFailure(null)
    try {
      const failed = await job()
      if (failed === undefined) return
      if (failed) { setFailure(failed); return setBusy(false) }
      toast(t(done))
      onClose()
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  const remove = () => work(async () => {
    // The fee goes first, so no open computer can add its charges again.
    await source.setTrashed('feePlans', plan.id, true, plan.name)
    const result = await run(chargesToDrop(accounts, [plan.id]), ACCOUNTS_AT_ONCE, (part) => source.changeCharges(part, `${plan.name}, ${t('ui.delete')}: ${part.length}`))
    return result ? result.failed : undefined
  }, 'trash.done')
  const turnOff = () => work(async () => { await source.save('feePlans', plan.id, feePlanSchema.parse({ ...plan, active: false }), plan.name); return null }, 'ui.saved')
  return (
    <Modal title={t('trash.ask')} onClose={() => { if (!busy) onClose() }}>
      <p className="break-words text-lg font-bold">{plan.name}</p>
      <p className="mt-1 font-medium">{owed.students ? t('plan.dropped').replace('{a}', n(owed.students)).replace('{b}', taka(owed.total)) : t('plan.noneOwed')}</p>
      <p className="mt-1 text-soft">{t('plan.dropHelp')}</p>
      {plan.active && <div className="mt-4 rounded-xl bg-sunk p-4"><p>{t('plan.offHelp')}</p><button type="button" className="btn-quiet mt-3 w-full sm:w-auto" disabled={busy} onClick={turnOff}><PowerOff size={18} aria-hidden />{t('plan.off')}</button></div>}
      {progress && <div className="mt-4"><Progress state={progress} /></div>}
      {failure && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
      <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn-quiet" disabled={busy} onClick={onClose}>{t('ui.cancel')}</button><button type="button" className="btn-bad" disabled={busy} onClick={remove}><Trash2 size={18} aria-hidden />{t('ui.delete')}</button></div>
    </Modal>
  )
}

function PlanForm({ row, sessions, classes, students, accounts, onClose }: { row: WithId<FeePlan> | null; sessions: WithId<Session>[]; classes: WithId<ClassRoom>[]; students: WithId<Student>[]; accounts: ReadonlyMap<string, FeeAccount>; onClose: () => void }) {
  const { t, d, n, taka, months } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const today = todayInDhaka()
  const now = today.slice(0, 7)
  const monthsOf = (id: string) => { const s = sessions.find((x) => x.id === id); return s ? monthsBetween(s.startsOn.slice(0, 7), s.endsOn.slice(0, 7)) : [] }
  const startMonth = (id: string) => { const list = monthsOf(id); return list.includes(now) ? now : (list[0] ?? now) }
  const [form, setForm] = useState<Omit<FeePlan, 'rates'>>(() => {
    if (row) { const { id: _id, rates: _r, ...rest } = row; return rest }
    const sessionId = (currentSession(sessions, today) ?? sessions[0]!).id
    return { name: '', sessionId, kind: 'monthly', month: startMonth(sessionId), who: 'all', active: true }
  })
  const [rates, setRates] = useState<Record<string, string>>(() => Object.fromEntries(Object.entries(row?.rates ?? {}).map(([k, v]) => [k, v ? d(v) : ''])))
  const [tried, setTried] = useState(false)
  const [failure, setFailure] = useState<Key | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, run] = useInParts()
  const set = (part: Partial<typeof form>) => setForm((f) => ({ ...f, ...part }))

  // Rates of classes no longer in use are kept as they were.
  const numbers = { ...row?.rates, ...Object.fromEntries(classes.flatMap((c) => { const v = rates[c.id]?.trim(); return v ? [[c.id, parseTaka(v) ?? NaN]] : [[c.id, 0]] })) }
  const parsed = feePlanSchema.safeParse({ ...form, rates: numbers })
  const none = Object.values(numbers).every((v) => v === 0)
  const nameError = parsed.success ? undefined : parsed.error.issues.find((i) => i.path[0] === 'name')?.message
  // What saving will do, said before it is done.
  const effect = (() => {
    if (!parsed.success || none) return null
    const plan = { ...parsed.data, id: row?.id ?? 'new' }
    const add = chargesToAdd(students, accounts, [plan], sessions, now)
    const total = add.reduce((sum, a) => sum + Object.values(a.add).reduce((x, c) => x + c.amount, 0), 0)
    return { add: add.length, total, prices: row ? newPrices(students, accounts, row, plan) : ([] as AccountChange[]) }
  })()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (busy || !parsed.success || (none && !row)) return
    setBusy(true)
    setFailure(null)
    const plan = parsed.data
    // Prices first: if this stops half-way the old rate still stands, and saving again finishes the rest.
    const prices = row ? newPrices(students, accounts, row, plan) : []
    if (prices.length) {
      const result = await run(prices, ACCOUNTS_AT_ONCE, (part) => source.changeCharges(part, `${plan.name}: ${part.length}`))
      if (!result) return
      if (result.failed) { setFailure(result.failed); return setBusy(false) }
    }
    try {
      await source.save('feePlans', row?.id ?? null, plan, plan.name)
      toast(t('ui.saved'))
      onClose()
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  const choice = <T extends string>(label: Key, value: T, options: readonly T[], text: (v: T) => string, pick: (v: T) => void, disabled = false) => (
    <Field label={t(label)}>{(p) => <select {...p} className="input" disabled={disabled} value={value} onChange={(e) => pick(e.target.value as T)}>{options.map((o) => <option key={o} value={o}>{text(o)}</option>)}</select>}</Field>
  )
  const list = monthsOf(form.sessionId)
  return (
    <Modal title={`${t('set.feePlans')}: ${t(row ? 'ui.edit' : 'ui.add')}`} onClose={() => { if (!progress) onClose() }}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <Field label={t('f.name')} error={tried && nameError && isKey(nameError) ? t(nameError) : undefined} hint={t('plan.nameHint')}>{(p) => <input {...p} name="name" className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          {choice('f.session', form.sessionId, sessions.filter((s) => s.active || s.id === form.sessionId).map((s) => s.id), (id) => sessions.find((s) => s.id === id)?.name ?? '', (id) => set({ sessionId: id, month: startMonth(id) }), !!row)}
          {choice('plan.kind', form.kind, ['monthly', 'once'] as const, (k) => t(`plan.${k}`), (kind) => set({ kind }), !!row)}
          {choice(form.kind === 'monthly' ? 'plan.from' : 'plan.at', form.month, list.includes(form.month) ? list : [form.month, ...list], (m) => months([m]), (month) => set({ month }))}
          {choice('plan.who', form.who, FEE_WHO, (w) => t(`plan.${w}`), (who) => set({ who }))}
        </div>
        <fieldset className="rounded-xl border border-line p-4">
          <legend className="px-1 font-semibold">{t('plan.rates')}</legend>
          <label className="mb-3 flex items-center gap-3 border-b border-line pb-3"><span className="flex-1 text-soft">{t('plan.same')}</span><input className="input w-32 text-right" inputMode="numeric" autoComplete="off" placeholder="৳" onChange={(e) => setRates(Object.fromEntries(classes.map((c) => [c.id, e.target.value])))} /></label>
          <div className="space-y-2">{classes.map((c) => {
            const bad = !!rates[c.id]?.trim() && !((parseTaka(rates[c.id]!) ?? Infinity) <= 1_000_000)
            return <label key={c.id} className="flex items-center gap-3"><span className="min-w-0 flex-1 font-medium">{c.name}</span><input className="input w-32 text-right font-semibold" inputMode="numeric" autoComplete="off" placeholder="৳" aria-invalid={bad} value={rates[c.id] ?? ''} onChange={(e) => setRates((r) => ({ ...r, [c.id]: e.target.value }))} /></label>
          })}</div>
          <p className={`mt-3 text-sm ${tried && ((none && !row) || !parsed.success) ? 'font-medium text-bad' : 'text-soft'}`}>{t(tried && none && !row ? 'plan.noRate' : tried && Object.values(numbers).some((v) => !(v <= 1_000_000)) ? 'err.amount' : 'plan.empty')}</p>
        </fieldset>
        {row && <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--brand))]" checked={form.active} onChange={(e) => set({ active: e.target.checked })} />{t('f.active')}</label>}
        {!progress && !!effect?.add && <p className="rounded-xl bg-brand-tint px-4 py-3 font-medium text-brand">{t('plan.now').replace('{a}', n(effect.add)).replace('{b}', taka(effect.total))}</p>}
        {!progress && !!effect?.prices.length && <p className="rounded-xl bg-gold-tint px-4 py-3 font-medium text-gold-ink">{t('plan.change').replace('{a}', n(effect.prices.length))}</p>}
        {progress && <Progress state={progress} />}
        {failure && <p role="alert" className="rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-quiet" disabled={!!progress} onClick={onClose}>{t('ui.cancel')}</button><button type="submit" className="btn-main min-w-[120px]" disabled={busy}>{t(busy ? 'ui.saving' : 'ui.save')}</button></div>
      </form>
    </Modal>
  )
}
