import { Link, Navigate, NavLink, Route, Routes } from 'react-router-dom'
import { useRows, useSession } from '@/app/session'
import { Empty, Loading, PageHeader } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { Collect } from './Collect'
import { Dues } from './Dues'
import { Receipts } from './Receipts'

export function Fees() {
  const { t } = useUi()
  const { can } = useSession()
  const plans = useRows('feePlans')
  const take = can('money.write')
  const tabs = [...(take ? [['/fees', 'fee.collect'] as const] : []), ['/fees/dues', 'fee.dues'] as const, ['/fees/receipts', 'fee.receipts'] as const]
  if (plans.error) return <Empty title={t('err.load')} />
  if (!plans.rows) return <Loading />
  return (
    <>
      <PageHeader title={t('nav.fees')}>
        <nav aria-label={t('nav.fees')} className="flex w-full gap-1 rounded-xl bg-sunk p-1 sm:w-auto">
          {tabs.map(([to, label]) => <NavLink key={to} to={to} end className={({ isActive }) => `flex min-h-[40px] flex-1 items-center justify-center whitespace-nowrap rounded-lg px-5 font-semibold ${isActive ? 'bg-card text-brand shadow-sm' : 'text-soft hover:text-ink'}`}>{t(label)}</NavLink>)}
        </nav>
      </PageHeader>
      {plans.rows.length === 0 ? (
        <div className="card"><Empty title={t('fee.notSetUp')} help={t(can('settings.write') ? 'fee.notSetUpHelp' : 'fee.askAdmin')}>{can('settings.write') && <Link to="/settings/feePlans" className="btn-main">{t('set.feePlans')}</Link>}</Empty></div>
      ) : (
        <Routes>
          <Route index element={take ? <Collect /> : <Navigate to="/fees/dues" replace />} />
          <Route path="dues" element={<Dues />} />
          <Route path="receipts" element={<Receipts />} />
          <Route path="*" element={<Navigate to="/fees" replace />} />
        </Routes>
      )}
    </>
  )
}
