import { groupLines } from '@/domain/fees'
import type { Payment, WithId } from '@/domain/schemas'
import { Tag } from '@/ui/components'
import { useUi } from '@/ui/i18n'

export const whatFor = (p: Payment, months: (m: string[]) => string) => groupLines(p.lines).map((g) => g.name + (g.months.length ? ` (${months(g.months)})` : '')).join(', ')

export function ReceiptList({ rows, onOpen, named = true }: { rows: WithId<Payment>[]; onOpen: (id: string) => void; named?: boolean }) {
  const { t, d, taka, date, months } = useUi()
  return (
    <ul className="divide-y divide-line">{rows.map((p) => (
      <li key={p.id}><button type="button" className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-sunk/60 sm:px-5" onClick={() => onOpen(p.id)}>
        <span className="min-w-0 flex-1">{named && <span className="block font-semibold">{p.name}</span>}<span className={`block text-sm ${named ? 'text-soft' : 'font-medium'}`}>{whatFor(p, months)}</span><span className="block text-sm text-soft">{d(p.id)} · {date(p.paidOn)}{named && ` · ${t(`fee.${p.method}`)}`}</span></span>
        <span className="flex flex-col items-end gap-1"><b className={p.cancelledOn ? 'text-soft line-through' : ''}>{taka(p.amount)}</b>{p.cancelledOn && <Tag tone="bad">{t('fee.cancelled')}</Tag>}</span>
      </button></li>
    ))}</ul>
  )
}
