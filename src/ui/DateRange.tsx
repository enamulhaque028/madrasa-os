import { ArrowRight } from 'lucide-react'
import { todayInDhaka } from '@/domain/format'
import { useUi } from './i18n'

export type Range = { from: string; to: string }
const QUICK = {
  'fee.today': (today: string): Range => ({ from: today, to: today }),
  'fee.thisMonth': (today: string): Range => ({ from: `${today.slice(0, 7)}-01`, to: today }),
  'fee.lastMonth': (today: string): Range => {
    const end = new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1, 0)).toISOString().slice(0, 10)
    return { from: `${end.slice(0, 7)}-01`, to: end }
  },
  'fee.thisYear': (today: string): Range => ({ from: `${today.slice(0, 4)}-01-01`, to: today }),
}
export const thisMonth = () => QUICK['fee.thisMonth'](todayInDhaka())

export function DateRange({ value: { from, to }, onChange, quick = ['fee.today', 'fee.thisMonth', 'fee.lastMonth'] }: { value: Range; onChange: (r: Range) => void; quick?: (keyof typeof QUICK)[] }) {
  const { t } = useUi()
  const today = todayInDhaka()
  const date = 'input min-w-0 flex-1 px-2 sm:w-40 sm:flex-none sm:px-3'
  return (
    <>
      <div className="flex w-full gap-1 sm:w-auto">{quick.map((label) => {
        const r = QUICK[label](today)
        const on = from === r.from && to === r.to
        return <button key={label} type="button" aria-pressed={on} className={`btn flex-1 whitespace-nowrap border px-3.5 ${on ? 'border-brand bg-brand-tint text-brand' : 'border-line bg-card text-soft hover:bg-sunk'}`} onClick={() => onChange(r)}>{t(label)}</button>
      })}</div>
      <div className="flex w-full items-center gap-2 sm:w-auto"><input type="date" className={date} aria-label={t('fee.from')} value={from} max={to} onChange={(e) => onChange({ from: e.target.value, to })} /><ArrowRight size={16} className="shrink-0 text-soft" aria-hidden /><input type="date" className={date} aria-label={t('fee.to')} value={to} min={from} onChange={(e) => onChange({ from, to: e.target.value })} /></div>
    </>
  )
}
