import { useDeferredValue, useMemo, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Check, ChevronRight, Plus, Search, Tag as TagIcon, UsersRound } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { ChangedError } from '@/data/source'
import { NO_ACCOUNT, inOrder, left, missingCharges, nextMonth, planOf, shareOut } from '@/domain/fees'
import { parseTaka, todayInDhaka } from '@/domain/format'
import { PAY_METHODS, type Charge, type ClassRoom, type FeeAccount, type FeePlan, type Payment, type Session, type Student, type WithId } from '@/domain/schemas'
import { findStudents } from '@/domain/students'
import { Avatar } from '@/features/students/Avatar'
import { Empty, Field, Loading } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'
import { DiscountModal } from './Discount'
import { useAccounts } from './MonthlyFees'
import { ReceiptModal } from './Receipt'

export function Collect() {
  const { t } = useUi()
  const [params, setParams] = useSearchParams()
  const students = useRows('students')
  const classes = useRows('classes').rows
  const plans = useRows('feePlans').rows
  const sessions = useRows('sessions').rows
  const { accounts, error } = useAccounts()
  if (students.error || error) return <Empty title={t('err.load')} />
  if (!students.rows || !classes || !accounts || !plans || !sessions) return <Loading />
  const student = students.rows.find((s) => s.id === params.get('student'))
  const pick = (id: string) => setParams(id ? { student: id } : {})
  if (!student) return <Find students={students.rows} classes={classes} accounts={accounts} />
  return <Take key={student.id} student={student} className={classes.find((c) => c.id === student.classId)?.name ?? '-'} account={accounts.get(student.id) ?? NO_ACCOUNT} plans={plans} sessions={sessions} onOther={() => pick('')} />
}

function Find({ students, classes, accounts }: { students: WithId<Student>[]; classes: WithId<ClassRoom>[]; accounts: ReadonlyMap<string, FeeAccount> }) {
  const { t, d, taka } = useUi()
  const [text, setText] = useState('')
  const typed = useDeferredValue(text)
  const found = useMemo(() => {
    const all = (show: 'now' | 'left') => findStudents(students, classes, { text: typed, classId: '', show })
    // Someone who has left can still pay what they owe.
    return [...all('now'), ...all('left').filter((s) => accounts.get(s.id)?.due)]
  }, [students, classes, typed, accounts])
  return (
    <section className="mx-auto max-w-2xl">
      <label className="mb-3 block"><span className="mb-2 block text-lg font-bold">{t('fee.who')}</span>
        <span className="relative block"><Search size={20} className="absolute left-3.5 top-3.5 text-soft" aria-hidden /><input type="search" className="input min-h-[48px] pl-11 text-base" autoFocus={matchMedia('(pointer: fine)').matches} placeholder={t('stu.search')} aria-label={t('stu.search')} value={text} onChange={(e) => setText(e.target.value)} /></span></label>
      <div className="card overflow-hidden">
        {!found.length ? <Empty title={t('stu.none')} help={t('stu.noneHelp')} /> : (
          <ul className="divide-y divide-line">
            {found.slice(0, 25).map((s) => {
              const due = accounts.get(s.id)?.due ?? 0
              return (
                <li key={s.id}><Link to={`/fees?student=${s.id}`} className="flex min-h-[64px] items-center gap-3 px-4 py-2 hover:bg-sunk/60">
                  <Avatar student={s} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.nameBn}</span><span className="block truncate text-sm text-soft">{classes.find((c) => c.id === s.classId)?.name ?? '-'} · {t('stu.roll')} {d(s.roll)} · {d(s.id)}</span></span>
                  {due ? <b className="text-bad">{taka(due)}</b> : <span className="text-sm text-soft">{t('fee.paidUp')}</span>}
                  <ChevronRight size={18} className="shrink-0 text-soft" aria-hidden />
                </Link></li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}

function Take({ student: s, className, account, plans, sessions, onOther }: { student: WithId<Student>; className: string; account: FeeAccount; plans: WithId<FeePlan>[]; sessions: WithId<Session>[]; onOther: () => void }) {
  const { t, d, n, taka, months } = useUi()
  const { source, can, member, account: me } = useSession()
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [ahead, setAhead] = useState<string | null>(null)
  const [typed, setTyped] = useState<string | null>(null)
  const [method, setMethod] = useState<Payment['method']>('cash')
  const [reference, setReference] = useState('')
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Key | null>(null)
  const [receipt, setReceipt] = useState<WithId<Payment> | null>(null)
  const [reducing, setReducing] = useState<[string, Charge] | null>(null)

  const now = todayInDhaka().slice(0, 7)
  const until = ahead ?? now
  const extra = useMemo(() => missingCharges(s, account, plans, sessions, until), [s, account, plans, sessions, until])
  const rows = inOrder({ ...extra, ...account.charges }).filter(([, c]) => left(c) > 0)
  const session = sessions.find((x) => x.id === s.sessionId)
  const sessionEnd = session?.endsOn.slice(0, 7) ?? now
  const hasRates = plans.some((p) => p.active && p.sessionId === s.sessionId)
  // The next month that brings something new, skipping months already paid.
  const following = useMemo(() => {
    if (s.leftOn) return null
    for (let m = nextMonth(until); m <= sessionEnd; m = nextMonth(m)) if (Object.keys(missingCharges(s, account, plans, sessions, m)).length > Object.keys(extra).length) return m
    return null
  }, [s, account, plans, sessions, until, sessionEnd, extra])

  const chosen = rows.filter(([key]) => !off.has(key))
  const total = chosen.reduce((sum, [, c]) => sum + left(c), 0)
  const amount = typed === null ? total : parseTaka(typed)
  const wrong: Key | null = typed === null || typed === '' ? null : amount === null || amount === 0 ? 'fee.badAmount' : amount > total ? 'fee.tooMuch' : null
  const ready = !!amount && !wrong && chosen.length > 0
  const toggle = (key: string) => { const next = new Set(off); if (!next.delete(key)) next.add(key); setOff(next); setTyped(null) }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!ready || busy) return
    setBusy(true)
    setFailure(null)
    try {
      const paid = await source.takePayment({ studentId: s.id, name: s.nameBn, className, roll: s.roll, method, reference: method === 'cash' ? '' : reference.trim(), byName: member.name || me.name, lines: shareOut(amount, chosen), advance: extra })
      setReceipt(paid)
      setTyped(null); setOff(new Set()); setAhead(null); setReference(''); setMethod('cash')
    } catch (err) {
      setFailure(err instanceof ChangedError ? 'fee.changed' : saveError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
    <form onSubmit={submit} noValidate className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
      <div className="card min-w-0">
        <div className="flex items-center gap-3 border-b border-line p-4 sm:p-5">
          <Avatar student={s} />
          <div className="min-w-0 flex-1"><Link to={`/students/${s.id}`} className="block break-words text-lg font-bold leading-snug underline-offset-4 hover:underline">{s.nameBn}</Link><p className="text-sm text-soft">{className} · {t('stu.roll')} {d(s.roll)} · {t(s.residential ? 'stu.residential' : 'stu.day')}</p></div>
          <button type="button" className="btn-quiet shrink-0 px-3" onClick={onOther} aria-label={t('fee.other')}><UsersRound size={18} aria-hidden /><span className="max-sm:hidden">{t('fee.other')}</span></button>
        </div>
        <div className="space-y-3 p-4 sm:p-5">
          {!rows.length ? <p className="rounded-xl bg-brand-tint px-4 py-3 font-semibold text-brand">{t('fee.clear')}</p> : (
            <fieldset><legend className="mb-2 font-semibold">{t('fee.months')}</legend>
              <ul className="space-y-2">{rows.map(([key, c]) => {
                const on = !off.has(key)
                const reduced = c.full - c.amount + c.off
                return (
                  <li key={key} className="flex items-center gap-1">
                    <label className={`flex min-h-[56px] min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${on ? 'border-brand bg-brand-tint' : 'border-line hover:bg-sunk'}`}>
                      <input type="checkbox" className="sr-only" checked={on} onChange={() => toggle(key)} />
                      <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 ${on ? 'border-brand bg-brand text-brand-ink' : 'border-soft/50'}`}>{on && <Check size={16} strokeWidth={3} />}</span>
                      <span className="min-w-0 flex-1 font-medium leading-snug">{c.name}<span className="block text-sm font-normal text-soft">{months([c.month])}{c.paid > 0 && ` · ${t('fee.partPaid').replace('{a}', taka(c.paid))}`}{reduced > 0 && ` · ${t('fee.lessOff').replace('{a}', taka(reduced))}`}</span></span>
                      <b>{taka(left(c))}</b>
                    </label>
                    {can('money.discount') && account.charges[key] && <button type="button" className="btn-icon shrink-0" aria-label={`${t('fee.discount')}: ${c.name}, ${months([c.month])}`} title={t('fee.discount')} onClick={() => setReducing([key, c])}><TagIcon size={18} /></button>}
                  </li>
                )
              })}</ul>
            </fieldset>
          )}
          {following && <button type="button" className="btn-quiet w-full" onClick={() => { setAhead(following); setTyped(null) }}><Plus size={18} aria-hidden />{t('fee.next')} ({months([following])})</button>}
          {!following && !rows.length && !s.leftOn && <p className="text-sm text-soft">{hasRates ? t('fee.nothingNext') : t('fee.noRates').replace('{a}', session?.name ?? '')}</p>}
        </div>
      </div>
      {rows.length > 0 && (
        <aside className="card space-y-4 p-4 sm:p-5 lg:sticky lg:top-28">
          <div><p className="text-sm font-semibold text-soft">{t('fee.total')}</p><p aria-live="polite" className="text-4xl font-bold">{taka(total)}</p></div>
          <Field label={t('fee.given')} error={wrong ? t(wrong) : undefined} hint={t('fee.givenHelp')}>{(p) => <input {...p} className="input text-lg font-bold" inputMode="numeric" autoComplete="off" value={typed ?? n(total)} onFocus={(e) => e.target.select()} onChange={(e) => setTyped(e.target.value)} />}</Field>
          <fieldset><legend className="mb-2 text-sm font-semibold">{t('fee.method')}</legend>
            <div className="grid grid-cols-2 gap-2">{PAY_METHODS.map((m) => <label key={m} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${method === m ? 'border-brand bg-brand-tint text-brand' : 'border-line text-soft hover:bg-sunk'}`}><input type="radio" name="method" className="sr-only" checked={method === m} onChange={() => setMethod(m)} />{t(`fee.${m}`)}</label>)}</div>
          </fieldset>
          {method !== 'cash' && <Field label={t('fee.reference')}>{(p) => <input {...p} className="input" maxLength={60} autoComplete="off" value={reference} onChange={(e) => setReference(e.target.value)} />}</Field>}
          {failure && <p role="alert" className="rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
          <button type="submit" className="btn-main min-h-[50px] w-full text-base" disabled={!ready || busy}>{busy ? t('fee.taking') : t('fee.take').replace('{a}', taka(wrong ? 0 : (amount ?? 0)))}</button>
          {!chosen.length && <p className="text-sm text-soft">{t('fee.none')}</p>}
        </aside>
      )}
    </form>
      {receipt && <ReceiptModal payment={receipt} title={t('fee.taken')} onClose={() => setReceipt(null)} />}
      {reducing && <DiscountModal studentId={s.id} name={s.nameBn} chargeKey={reducing[0]} charge={reducing[1]} standing={account.discounts[planOf(reducing[0])]?.reason} onClose={() => setReducing(null)} />}
    </>
  )
}
