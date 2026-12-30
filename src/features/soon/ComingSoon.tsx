import type { NavItem } from '@/app/nav'
import { Empty, PageHeader } from '@/ui/components'
import { useUi } from '@/ui/i18n'
export function ComingSoon({ item }: { item: NavItem }) {
  const { t, d } = useUi()
  return <><PageHeader title={t(item.label)} /><div className="card"><Empty title={t('soon.title')} help={`${t('soon.help')} ${t('soon.phase')} ${d(item.phase ?? '')}`} /></div></>
}
