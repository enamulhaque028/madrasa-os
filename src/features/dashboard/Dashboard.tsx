import { Link } from 'react-router-dom'
import { BadgeDollarSign, CheckCircle2, ChevronRight, Circle } from 'lucide-react'
import { todayInDhaka } from '@/domain/format'
import type { CollectionName } from '@/domain/schemas'
import { useRows, useSession } from '@/app/session'
import { PageHeader, Tag } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { fundBalances, months, receipts, totals } from '@/features/preview/sample'
import { IncomeChart } from './IncomeChart'

export function Dashboard() {
  const { source, member, can } = useSession()
  const { t, date } = useUi()
  return (
    <>
      <PageHeader title={`${t('dash.hello')}, ${member.name}`} sub={date(todayInDhaka())}>
        {can('money.write') && <Link to="/fees" className="btn-main"><BadgeDollarSign size={20} aria-hidden />{t('dash.takeFee')}</Link>}
      </PageHeader>
      {source.demo ? <Overview /> : <SetupSteps />}
    </>
  )
}

function Tile({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="card p-4 sm:p-5"><p className="text-sm font-semibold text-soft">{label}</p><p className="mt-1 text-[22px] font-bold leading-tight sm:text-[28px]">{value}</p><p className="mt-1 text-sm text-soft">{note}</p></div>
}

function Overview() {
  const { t, n, d, taka, lang } = useUi()
  const funds = useRows('funds').rows ?? []
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <Tile label={t('dash.today')} value={taka(totals.today)} note={`${n(totals.receiptsToday)}${lang === 'bn' ? '' : ' '}${t('dash.receipts')}`} />
        <Tile label={t('dash.month')} value={taka(totals.month)} note={t('dash.ofExpected').replace('{p}', d(Math.round((totals.month / totals.monthTarget) * 100)))} />
        <Tile label={t('dash.due')} value={taka(totals.due)} note={`${n(totals.dueStudents)} ${t('dash.dueFrom')}`} />
        <Tile label={t('dash.students')} value={n(totals.students)} note={`${n(totals.newStudents)} ${t('dash.new')}`} />
      </div>
      <div className="grid gap-5 lg:grid-cols-[1.700fr_1fr]">
        <IncomeChart rows={months} />
        <section className="card p-5">
          <h2 className="mb-2 text-lg font-bold">{t('dash.funds')}</h2>
          <ul className="divide-y divide-line">
            {fundBalances.map((b) => {
              const fund = funds.find((f) => f.id === b.id)
              return fund && (
                <li key={b.id} className="flex items-center justify-between gap-3 py-3">
                  <span className="min-w-0"><span className="block font-medium">{fund.name}</span>{fund.restricted && <Tag tone="gold">{t('f.restricted.tag')}</Tag>}</span>
                  <span className="text-lg font-bold">{taka(b.amount)}</span>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
      <section className="card p-5">
        <h2 className="mb-1 text-lg font-bold">{t('dash.recent')}</h2>
        <ul className="divide-y divide-line">
          {receipts.map((r) => (
            <li key={r.no} className="flex items-center gap-4 py-3">
              <span className="hidden w-24 text-sm text-soft sm:block">{d(r.no)}</span>
              <span className="min-w-0 flex-1"><span className="block truncate font-medium">{r.who}</span><span className="block truncate text-sm text-soft">{r.what}</span></span>
              <span className="font-bold">{taka(r.amount)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

const STEPS: { name: CollectionName; label: Key; tab: string }[] = [
  { name: 'settings', label: 'set.profile', tab: 'profile' }, { name: 'sessions', label: 'set.sessions', tab: 'sessions' },
  { name: 'classes', label: 'set.classes', tab: 'classes' }, { name: 'feePlans', label: 'set.feePlans', tab: 'feePlans' },
  { name: 'funds', label: 'set.funds', tab: 'funds' },
  { name: 'expenseCategories', label: 'set.expenseCategories', tab: 'expenseCategories' },
]
function SetupSteps() {
  const { t } = useUi()
  return (
    <section className="card max-w-2xl p-5">
      <h2 className="text-lg font-bold">{t('dash.setup')}</h2><p className="mb-3 text-soft">{t('dash.setupHelp')}</p>
      <ul className="divide-y divide-line">{STEPS.map((s) => <Step key={s.name} {...s} />)}</ul>
    </section>
  )
}
function Step({ name, label, tab }: (typeof STEPS)[number]) {
  const { t, n } = useUi()
  const { rows } = useRows(name)
  const done = !!rows?.length
  return (
    <li><Link to={`/settings/${tab}`} className="flex min-h-[52px] items-center gap-3 rounded-lg hover:bg-sunk">
      {done ? <CheckCircle2 className="text-brand" aria-hidden /> : <Circle className="text-soft" aria-hidden />}
      <span className="flex-1 font-medium">{t(label)}</span>{done && name !== 'settings' && <span className="text-soft">{n(rows.length)}</span>}<ChevronRight size={18} className="text-soft" aria-hidden />
    </Link></li>
  )
}
