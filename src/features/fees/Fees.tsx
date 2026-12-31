import { Link, Navigate, Route, Routes } from 'react-router-dom'
import { useRows, useSession } from '@/app/session'
import { Empty, Loading, PageHeader, Tabs } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { Collect } from './Collect'
import { Dues } from './Dues'
import { Receipts } from './Receipts'

export function Fees() {
  const { t } = useUi()
  const { can } = useSession()
  const plans = useRows('feePlans')
  const take = can('money.write')
  const tabs: [string, string, boolean?][] = [...(take ? [['/fees', t('fee.collect'), true] as [string, string, boolean]] : []), ['/fees/dues', t('fee.dues')], ['/fees/receipts', t('fee.receipts')]]
  if (plans.error) return <Empty title={t('err.load')} />
  if (!plans.rows) return <Loading />
  return (
    <>
      <PageHeader title={t('nav.fees')}>
        <Tabs label={t('nav.fees')} tabs={tabs} />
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
