import { useState } from 'react'
import { monthShort } from '@/domain/format'
import { Empty } from '@/ui/components'
import { useUi } from '@/ui/i18n'

type Row = { /** YYYY-MM */ month: string; income: number; expense: number }

/** A round top for the axis, close above the highest column, whose half is a whole number too. */
const roundUp = (v: number) => { const unit = 10 ** Math.floor(Math.log10(Math.max(v, 100))); return ([1, 1.2, 1.6, 2, 3, 4, 5, 6, 8].find((s) => s * unit >= v) ?? 10) * unit }

/** Paired columns. Each month is one focusable target that shows both values. */
export function IncomeChart({ rows }: { rows: Row[] }) {
  const { t, n, taka, lang, months } = useUi()
  const [table, setTable] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const most = Math.max(...rows.flatMap((r) => [r.income, r.expense]))
  const max = roundUp(most)
  const thousands = max >= 10_000
  const ticks = [max, max / 2, 0]

  return (
    <section className="card p-5" aria-labelledby="chart-title">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div><h2 id="chart-title" className="text-lg font-bold">{t('dash.chart')}</h2><p className="text-sm text-soft">{t('dash.chartSub')}{thousands && !table && `, ${t('dash.thousand')}`}</p></div>
        <div className="flex items-center gap-4 text-sm">
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-series-income" />{t('dash.income')}</span>
          <span className="flex items-center gap-1.5"><i className="h-3 w-3 rounded-sm bg-series-expense" />{t('dash.expense')}</span>
          {most > 0 && <button type="button" className="min-h-[32px] font-semibold text-brand underline-offset-4 hover:underline" onClick={() => setTable(!table)}>{t(table ? 'dash.asChart' : 'dash.table')}</button>}
        </div>
      </div>
      {most === 0 ? <Empty title={t('dash.noMoney')} /> : table ? (
        <table className="w-full">
          <thead><tr className="border-b border-line"><th className="th">{t('dash.monthCol')}</th><th className="th text-right">{t('dash.income')}</th><th className="th text-right">{t('dash.expense')}</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.month} className="border-b border-line last:border-0"><td className="td">{months([r.month])}</td><td className="td text-right">{taka(r.income)}</td><td className="td text-right">{taka(r.expense)}</td></tr>)}</tbody>
        </table>
      ) : (
        <div className="flex gap-2">
          <div className="relative h-52 w-8 text-right text-xs text-soft" aria-hidden>{ticks.map((v) => <span key={v} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - (v / max) * 100}%` }}>{n(thousands ? v / 1000 : v)}</span>)}</div>
          <div className="relative flex-1">
            <div className="absolute inset-x-0 top-0 h-52" aria-hidden>{ticks.map((v) => <i key={v} className="absolute inset-x-0 border-t border-line" style={{ top: `${100 - (v / max) * 100}%` }} />)}</div>
            <div className="relative grid grid-cols-6">
              {rows.map((r, i) => (
                <button key={r.month} type="button" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  aria-label={`${months([r.month])}: ${t('dash.income')} ${taka(r.income)}, ${t('dash.expense')} ${taka(r.expense)}`}
                  className={`relative rounded-lg ${hover === i ? 'bg-sunk/70' : ''}`}>
                  <span className="flex h-52 items-end justify-center gap-[2px]">
                    <i className="w-3 rounded-t bg-series-income sm:w-5" style={{ height: `${(r.income / max) * 100}%` }} />
                    <i className="w-3 rounded-t bg-series-expense sm:w-5" style={{ height: `${(r.expense / max) * 100}%` }} />
                  </span>
                  <span className="block truncate py-1.5 text-[13px] text-soft">{monthShort(Number(r.month.slice(5)), lang)}</span>
                  {hover === i && (
                    <span className={`pointer-events-none absolute top-0 z-10 w-max rounded-xl border border-line bg-card px-3 py-2 text-left text-sm shadow-xl ${i > 2 ? 'right-full mr-1' : 'left-full ml-1'}`}>
                      <b className="block">{months([r.month])}</b>
                      <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-series-income" />{t('dash.income')} {taka(r.income)}</span>
                      <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-series-expense" />{t('dash.expense')} {taka(r.expense)}</span>
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
