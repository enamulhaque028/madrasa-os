import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { BadgeDollarSign, CheckCircle2, ChevronRight, Circle } from 'lucide-react'
import { todayInDhaka } from '@/domain/format'
import { latestReceipts, monthTotals, report } from '@/domain/ledger'
import { newestNotice } from '@/domain/notices'
import type { CollectionName, Entry, Payment, WithId } from '@/domain/schemas'
import { useRows, useSession } from '@/app/session'
import { useAccounts } from '@/features/fees/MonthlyFees'
import { ReceiptModal } from '@/features/fees/Receipt'
import { whatFor } from '@/features/fees/ReceiptList'
import { EntryModal } from '@/features/money/EntryModal'
import { useWhat } from '@/features/money/paper'
import { useBalances, useMoney, usePayments } from '@/features/money/useMoney'
import { NoticeRows } from '@/features/notices/Notices'
import { Empty, Loading, PageHeader, Tag } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { IncomeChart } from './IncomeChart'

export function Dashboard() {
  const { member, can } = useSession()
  const { t, date } = useUi()
  return (
    <>
      <PageHeader title={`${t('dash.hello')}, ${member.name}`} sub={date(todayInDhaka())}>
        {can('money.write') && <Link to="/fees" className="btn-main"><BadgeDollarSign size={20} aria-hidden />{t('dash.takeFee')}</Link>}
      </PageHeader>
      {can('settings.write') && <SetupSteps />}
      <Overview />
    </>
  )
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="card p-4 sm:p-5"><p className="text-sm font-semibold text-soft">{label}</p><p className="mt-1 text-[22px] font-bold leading-tight sm:text-[28px]">{value}</p><p className="mt-1 text-sm text-soft">{note}</p></div>
}

/** The month `back` months before this one, as YYYY-MM. */
const monthBefore = (month: string, back: number) => new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1 - back, 1)).toISOString().slice(0, 7)

function Overview() {
  const { t, n, taka, lang } = useUi()
  const today = todayInDhaka()
  const month = today.slice(0, 7)
  const range = { from: `${month}-01`, to: today }
  const fees = usePayments(range)
  const money = useMoney(range)
  const students = useRows('students')
  const { accounts, error } = useAccounts()
  const now = useMemo(() => fees.rows && money.rows && {
    month: report(money.rows, fees.rows, ''),
    today: latestReceipts(money.rows, fees.rows, Infinity).filter((r) => r.on === today),
  }, [fees.rows, money.rows, today])
  if (students.error || error || fees.failed || money.failed) return <div className="card"><Empty title={t('err.load')} /></div>
  if (!students.rows || !accounts || !now) return <Loading />
  const here = students.rows.filter((s) => !s.leftOn)
  // The same people as in the dues list: those in the Trash are left out.
  const owing = students.rows.map((s) => accounts.get(s.id)?.due ?? 0).filter((due) => due > 0)
  const space = lang === 'bn' ? '' : ' '
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Tile label={t('dash.today')} value={taka(now.today.reduce((sum, r) => sum + r.amount, 0))} note={`${n(now.today.length)}${space}${t('dash.receipts')}`} />
        <Tile label={t('dash.month')} value={taka(now.month.income)} note={t('dash.split').replace('{f}', taka(now.month.fees)).replace('{o}', taka(now.month.income - now.month.fees))} />
        <Tile label={t('dash.due')} value={taka(owing.reduce((sum, due) => sum + due, 0))} note={`${n(owing.length)} ${t('dash.dueFrom')}`} />
        <Tile label={t('dash.students')} value={n(here.length)} note={`${n(here.filter((s) => s.admittedOn.startsWith(month)).length)} ${t('dash.new')}`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.700fr_1fr]">
        <History month={month} entries={money.rows!} payments={fees.rows!} />
        <Funds when={`${now.month.income} ${now.month.expense} ${money.rows!.length}`} />
        <Recent entries={money.rows!} payments={fees.rows!} />
        <RecentNotices />
      </div>
    </div>
  )
}

/** Five months gone by, read once, and this month as it happens. */
function History({ month, entries, payments }: { month: string; entries: WithId<Entry>[]; payments: WithId<Payment>[] }) {
  const { t } = useUi()
  const { source } = useSession()
  const [past, setPast] = useState<{ entries: Entry[]; payments: Payment[] } | 'failed' | null>(null)
  useEffect(() => {
    let live = true
    setPast(null)
    source.pastMoney(`${monthBefore(month, 5)}-01`, `${monthBefore(month, 1)}-31`).then((rows) => live && setPast(rows), () => live && setPast('failed'))
    return () => { live = false }
  }, [source, month])
  const rows = useMemo(() => past && past !== 'failed' && monthTotals([...past.entries, ...entries], [...past.payments, ...payments], [5, 4, 3, 2, 1, 0].map((back) => monthBefore(month, back))), [past, entries, payments, month])
  return rows ? <IncomeChart rows={rows} /> : <section className="card">{past === 'failed' ? <Empty title={t('err.load')} /> : <Loading />}</section>
}

function Panel({ title, link, children }: { title: string; link?: [to: string, text: string]; children: ReactNode }) {
  return (
    <section className="card min-w-0 overflow-hidden">
      <div className="flex min-h-[56px] items-center justify-between gap-3 px-4 pt-2 sm:px-5"><h2 className="text-lg font-bold">{title}</h2>{link && <Link to={link[0]} className="flex min-h-[44px] items-center whitespace-nowrap font-semibold text-brand underline-offset-4 hover:underline">{link[1]}</Link>}</div>
      {children}
    </section>
  )
}

function Funds({ when }: { when: string }) {
  const { t, taka } = useUi()
  const { rows, loose, failed } = useBalances(when)
  return (
    <Panel title={t('dash.funds')} link={['/reports', t('nav.reports')]}>
      {failed ? <Empty title={t('err.load')} /> : !rows ? <Loading /> : !rows.length ? <Empty title={t('ui.none')} /> : (
        <ul className="divide-y divide-line px-4 pb-2 sm:px-5">
          {rows.map(({ fund, amount }) => (
            <li key={fund.id} className="flex items-center justify-between gap-3 py-3">
              <span className="min-w-0 break-words"><span className="block font-medium">{fund.name}</span>{fund.restricted && <Tag tone="gold">{t('f.restricted.tag')}</Tag>}</span>
              <span className={`whitespace-nowrap text-lg font-bold ${amount < 0 ? 'text-bad' : ''}`}>{taka(amount)}</span>
            </li>
          ))}
          {loose > 0 && <li className="flex items-center justify-between gap-3 py-3"><span className="font-medium">{t('rep.loose')}</span><span className="text-lg font-bold">{taka(loose)}</span></li>}
        </ul>
      )}
    </Panel>
  )
}

function Recent({ entries, payments }: { entries: WithId<Entry>[]; payments: WithId<Payment>[] }) {
  const { t, d, taka, date, months } = useUi()
  const what = useWhat()
  const [open, setOpen] = useState<string | null>(null)
  const rows = latestReceipts(entries, payments, 5)
  const payment = payments.find((p) => p.id === open)
  const entry = entries.find((e) => e.id === open)
  const words = (r: (typeof rows)[number]): [string, string] => {
    if ('payment' in r) return [r.payment.name, whatFor(r.payment, months)]
    const e = r.entry
    return e.kind === 'donation' ? [e.name || t('led.anonymous'), e.fundName] : [what(e), [e.name, e.fundName].filter(Boolean).join(' · ')]
  }
  return (
    <Panel title={t('dash.recent')} link={['/fees/receipts', t('dash.allReceipts')]}>
      {rows.length ? (
        <ul className="divide-y divide-line">{rows.map((r) => {
          const [who, about] = words(r)
          return (
            <li key={r.id}><button type="button" className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-sunk/60 sm:px-5" onClick={() => setOpen(r.id)}>
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{who}</span><span className="block truncate text-sm text-soft">{about}</span><span className="block text-sm text-soft">{d(r.id)} · {date(r.on)}</span></span>
              <b>{taka(r.amount)}</b>
            </button></li>
          )
        })}</ul>
      ) : <Empty title={t('dash.noReceipts')} />}
      {payment && <ReceiptModal payment={payment} onClose={() => setOpen(null)} />}
      {entry && <EntryModal entry={entry} onClose={() => setOpen(null)} />}
    </Panel>
  )
}

function RecentNotices() {
  const { t } = useUi()
  const { rows, error } = useRows('notices')
  const latest = rows?.filter((r) => r.state === 'published').sort(newestNotice).slice(0, 3)
  return (
    <Panel title={t('dash.notices')} link={['/notices', t('dash.allNotices')]}>
      {error ? <Empty title={t('err.load')} /> : !latest ? <Loading /> : latest.length ? <NoticeRows rows={latest} /> : <Empty title={t('not.none.published')} />}
    </Panel>
  )
}

const STEPS: { name: CollectionName; label: Key; tab: string }[] = [
  { name: 'settings', label: 'set.profile', tab: 'profile' }, { name: 'sessions', label: 'set.sessions', tab: 'sessions' },
  { name: 'classes', label: 'set.classes', tab: 'classes' }, { name: 'feePlans', label: 'set.feePlans', tab: 'feePlans' },
  { name: 'funds', label: 'set.funds', tab: 'funds' },
  { name: 'expenseCategories', label: 'set.expenseCategories', tab: 'expenseCategories' },
]
/** Shown to admins until every part of the set-up has something in it. */
function SetupSteps() {
  const { t, n } = useUi()
  const lists = [useRows('settings').rows, useRows('sessions').rows, useRows('classes').rows, useRows('feePlans').rows, useRows('funds').rows, useRows('expenseCategories').rows]
  if (lists.some((l) => !l) || lists.every((l) => l!.length)) return null
  return (
    <section className="card mb-5 p-5">
      <h2 className="text-lg font-bold">{t('dash.setup')}</h2><p className="mb-3 text-soft">{t('dash.setupHelp')}</p>
      <ul className="divide-y divide-line">{STEPS.map(({ name, label, tab }, i) => {
        const many = lists[i]!.length
        return (
          <li key={name}><Link to={`/settings/${tab}`} className="flex min-h-[52px] items-center gap-3 rounded-lg hover:bg-sunk">
            {many ? <CheckCircle2 className="text-brand" aria-hidden /> : <Circle className="text-soft" aria-hidden />}
            <span className="flex-1 font-medium">{t(label)}</span>{many > 0 && name !== 'settings' && <span className="text-soft">{n(many)}</span>}<ChevronRight size={18} className="text-soft" aria-hidden />
          </Link></li>
        )
      })}</ul>
    </section>
  )
}
