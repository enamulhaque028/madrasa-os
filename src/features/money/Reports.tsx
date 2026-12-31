import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { FileSpreadsheet, Printer } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { report, totalOf } from '@/domain/ledger'
import type { Payment, WithId } from '@/domain/schemas'
import { whatFor } from '@/features/fees/ReceiptList'
import { DateRange, thisMonth } from '@/ui/DateRange'
import { Empty, Loading, PageHeader, Tag } from '@/ui/components'
import { isKey, useUi } from '@/ui/i18n'
import { usePaper } from '@/ui/paper'
import { ReportPaper, useWhat, type Block } from './paper'
import { useBalances, useMoney } from './useMoney'

/** Everything received and spent between two dates, and what each fund holds now. */
export function Reports() {
  const { t, n, taka, date, months } = useUi()
  const { source, can } = useSession()
  const what = useWhat()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const [range, setRange] = useState(thisMonth)
  const { from, to } = range
  const money = useMoney(range)
  const [fees, setFees] = useState<{ rows: WithId<Payment>[] | null; failed: boolean }>({ rows: null, failed: false })
  useEffect(() => {
    setFees({ rows: null, failed: false })
    if (!from || !to) return
    return source.watchPayments({ from, to }, (rows) => setFees({ rows, failed: false }), () => setFees({ rows: null, failed: true }))
  }, [source, from, to])
  const now = useBalances(money.rows)
  const ready = money.rows && fees.rows && now.rows
  const failed = money.failed || fees.failed || now.failed

  const build = () => {
    const long = (Date.parse(to) - Date.parse(from)) / 86_400_000 > 62
    const r = report(money.rows!, fees.rows!, now.feeFundId, long)
    const typeName = (id: string) => { const k = `led.type.${id}`; return isKey(k) ? t(k) : id }
    const amounts = (rows: { label: string; amount: number }[]) => rows.map((x) => [x.label, taka(x.amount)])
    const income = [...(r.fees ? [{ label: t('rep.fees'), amount: r.fees }] : []), ...(r.donations ? [{ label: t('led.tab.donations'), amount: r.donations }] : []), ...r.otherIncome.map((x) => ({ label: typeName(x.key), amount: x.amount }))]
    const some = (v: number) => (v ? taka(v) : '–')
    const loose = r.funds.get('')
    const blocks: Block[] = [
      { title: t('led.fund'), cols: [t('dash.income'), t('dash.expense'), t('rep.now')], wide: true,
        rows: [...now.rows!.map(({ fund, amount }) => { const f = r.funds.get(fund.id); return [fund.name, taka(f?.income ?? 0), taka(f?.expense ?? 0), taka(amount)] }), ...(loose || now.loose ? [[t('rep.loose'), taka(loose?.income ?? 0), taka(0), taka(now.loose)]] : [])],
        total: [t('fee.total'), taka(r.income), taka(r.expense), taka(now.rows!.reduce((sum, b) => sum + b.amount, now.loose))] },
      { title: t('dash.income'), cols: [t('fee.amount')], rows: amounts(income), total: [t('fee.total'), taka(r.income)] },
      { title: t('dash.expense'), cols: [t('fee.amount')], rows: amounts(r.expenses), total: [t('fee.total'), taka(r.expense)] },
      { title: t('rep.byClass'), cols: [t('fee.amount')], rows: amounts(r.byClass), total: [t('fee.total'), taka(r.fees)] },
      { title: t('rep.byStaff'), cols: [t('fee.receipts'), t('fee.amount')], rows: r.byStaff.map((x) => [x.label, n(x.count), taka(x.amount)]), total: [t('fee.total'), n(r.byStaff.reduce((sum, x) => sum + x.count, 0)), taka(r.fees)] },
      { title: t('led.type.opening'), cols: [t('fee.amount')], rows: amounts(r.opening), total: [t('fee.total'), taka(totalOf(r.opening))] },
      { title: t(long ? 'rep.byMonth' : 'rep.byDay'), cols: [t('rep.fees'), t('rep.otherIn'), t('dash.expense')], wide: true, rows: r.days.map((x) => [long ? months([x.day]) : date(x.day), some(x.fees), some(x.income), some(x.expense)]), total: [t('fee.total'), taka(r.fees), taka(r.income - r.fees), taka(r.expense)] },
    ]
    const left = r.income - r.expense
    return { blocks, facts: [[t('rep.income'), taka(r.income)], [t('rep.expense'), taka(r.expense)], [t(left < 0 ? 'rep.short' : 'rep.left'), taka(Math.abs(left))]] as [string, string][] }
  }
  const view = ready ? build() : null
  const excel = async () => {
    const { download, makeExcel } = await import('@/ui/excel')
    const name = (id: string) => now.rows!.find((b) => b.fund.id === id)?.fund.name ?? ''
    const lines = [
      ...fees.rows!.filter((p) => !p.cancelledOn).map((p) => ({ on: p.paidOn, cells: [p.id, t('rep.fees'), name(now.feeFundId), `${p.name} (${p.studentId})`, whatFor(p, months), p.amount, '', ''] })),
      ...money.rows!.filter((e) => !e.cancelledOn).map((e) => ({ on: e.on, cells: [e.id, what(e), e.fundName, e.name || (e.kind === 'donation' ? t('led.anonymous') : ''), e.note, ...(e.kind === 'expense' ? ['', e.amount, ''] : e.categoryId === 'opening' ? ['', '', e.amount] : [e.amount, '', ''])] })),
    ].sort((a, b) => a.on.localeCompare(b.on))
    download(makeExcel(t('nav.reports'), t('xl.lists'), [{ title: t('fee.date'), width: 13, kind: 'date' }, { title: t('rep.number'), width: 14 }, { title: t('led.head'), width: 26 }, { title: t('led.fund'), width: 20 }, { title: t('f.name'), width: 30 }, { title: t('led.note'), width: 42 }, { title: t('dash.income'), width: 12, kind: 'number' }, { title: t('dash.expense'), width: 12, kind: 'number' }, { title: t('led.type.opening'), width: 14, kind: 'number' }],
      lines.map((l) => [l.on, ...l.cells])), `${t('nav.reports')} ${from}_${to}.xlsx`)
  }
  return (
    <>
      <PageHeader title={t('nav.reports')} />
      <div className="mb-5 flex flex-wrap items-end gap-3">
        <DateRange value={range} onChange={setRange} quick={['fee.thisMonth', 'fee.lastMonth', 'fee.thisYear']} />
        {view && <div className="flex w-full gap-2 sm:ml-auto sm:w-auto"><button type="button" className="btn-quiet flex-1" onClick={() => print(<ReportPaper profile={profile} title={t('rep.title')} sub={from === to ? date(from) : `${date(from)} – ${date(to)}`} {...view} />)}><Printer size={18} aria-hidden />{t('ui.print')}</button><button type="button" className="btn-quiet flex-1" onClick={excel}><FileSpreadsheet size={18} aria-hidden />{t('xl.title')}</button></div>}
      </div>
      {failed ? <Empty title={t('err.load')} /> : !view ? <Loading /> : (
        <div className="space-y-5">
          {!now.feeFundId && <p className="rounded-xl bg-gold-tint px-4 py-3 text-gold-ink"><b>{t('rep.noFeeFund')}</b> {can('settings.write') && <Link to="/settings/funds" className="font-semibold underline underline-offset-4">{t('set.funds')}</Link>}</p>}
          <dl className="grid gap-3 sm:grid-cols-3 sm:gap-4">{view.facts.map(([k, v]) => <div key={k} className="card p-4 max-sm:flex max-sm:items-center max-sm:justify-between max-sm:gap-3 sm:p-5"><dt className="text-sm font-semibold text-soft">{k}</dt><dd className="text-[22px] font-bold leading-tight sm:mt-1 sm:text-[28px]">{v}</dd></div>)}</dl>
          <WideTable block={view.blocks[0]!} restricted={now.rows!.map((b) => b.fund.restricted)} />
          <div className="grid items-start gap-5 lg:grid-cols-2">{view.blocks.slice(1, 6).filter((b) => b.rows.length).map((b) => <Table key={b.title} block={b} />)}</div>
          {view.blocks[6]!.rows.length > 0 && <WideTable block={view.blocks[6]!} flat />}
          <p><Link to="/fees/dues" className="font-semibold text-brand underline-offset-4 hover:underline">{t('rep.dues')}</Link></p>
        </div>
      )}
      {paper}
    </>
  )
}

const cell = (i: number) => `px-3 py-2.5 sm:px-5 ${i ? 'whitespace-nowrap text-right' : 'break-words'}`
function Table({ block: b, mark }: { block: Block; mark?: (row: number) => ReactNode }) {
  return (
    <section className="card overflow-x-auto"><table className="w-full max-sm:text-sm">
      <thead><tr className="border-b border-line bg-sunk/60">{[b.title, ...b.cols].map((c, i) => <th key={i} className={`${cell(i)} ${i ? 'text-sm font-semibold text-soft' : 'text-left text-base font-bold'}`}>{c}</th>)}</tr></thead>
      <tbody>{b.rows.map((r, n) => <tr key={n} className="border-b border-line">{r.map((v, i) => <td key={i} className={`${cell(i)} ${i === r.length - 1 ? 'font-semibold' : ''}`}>{v}{i === 0 && mark?.(n)}</td>)}</tr>)}</tbody>
      {b.total && <tfoot><tr className="font-bold">{b.total.map((v, i) => <td key={i} className={cell(i)}>{v}</td>)}</tr></tfoot>}
    </table></section>
  )
}

/** Four columns do not fit a phone: there each row is a short card. `flat`: no column stands out, so all go below the title. */
function WideTable({ block: b, restricted = [], flat }: { block: Block; restricted?: boolean[]; flat?: boolean }) {
  const { t } = useUi()
  const tag = (i: number) => restricted[i] && <span className="ml-2 inline-block"><Tag tone="gold">{t('f.restricted.tag')}</Tag></span>
  const parts = (r: ReactNode[]) => b.cols.slice(0, flat ? 3 : 2).flatMap((c, i) => (r[i + 1] === '–' ? [] : [`${c} ${r[i + 1]}`])).join(' · ')
  return (
    <>
      <div className="max-sm:hidden"><Table block={b} mark={tag} /></div>
      <section className="card sm:hidden">
        <h2 className="border-b border-line bg-sunk/60 px-4 py-2.5 font-bold">{b.title}</h2>
        <ul className="divide-y divide-line">{[...b.rows, b.total!].map((r, i) => (
          <li key={i} className="px-4 py-2.5"><p className="flex items-start justify-between gap-3 font-semibold"><span className="min-w-0 break-words">{r[0]}{tag(i)}</span>{!flat && <span className="whitespace-nowrap">{r[3]}</span>}</p><p className="text-sm text-soft">{parts(r)}</p></li>
        ))}</ul>
      </section>
    </>
  )
}
