import { Navigate, Route, Routes } from 'react-router-dom'
import { PageHeader, Tabs } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { DonorPage, Donors } from './Donors'
import { Ledger } from './Ledger'

export function Donations() {
  const { t } = useUi()
  return (
    <>
      <PageHeader title={t('nav.donations')}><Tabs label={t('nav.donations')} tabs={[['/donations', t('led.tab.donations'), true], ['/donations/income', t('led.tab.income')], ['/donations/donors', t('led.donors')]]} /></PageHeader>
      <Routes>
        <Route index element={<Ledger key="donation" kind="donation" />} />
        <Route path="income" element={<Ledger key="income" kind="income" />} />
        <Route path="donors" element={<Donors />} />
        <Route path="donors/:id" element={<DonorPage />} />
        <Route path="*" element={<Navigate to="/donations" replace />} />
      </Routes>
    </>
  )
}

export function Expenses() {
  const { t } = useUi()
  return <><PageHeader title={t('nav.expenses')} /><Ledger kind="expense" /></>
}
