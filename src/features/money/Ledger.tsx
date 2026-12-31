import { useState } from 'react'
import { FileSpreadsheet, Plus, Printer, Search } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { searchKey } from '@/domain/format'
import { sumBy, totalOf } from '@/domain/ledger'
import type { Entry, EntryKind, WithId } from '@/domain/schemas'
import { ListPaper } from '@/features/fees/paper'
import { DateRange, thisMonth } from '@/ui/DateRange'
import { Empty, Loading, Tag } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { latest } from '@/ui/latest'
import { usePaper } from '@/ui/paper'
import { EntryForm } from './EntryForm'
import { EntryModal } from './EntryModal'
import { useWhat } from './paper'
import { useMoney } from './useMoney'

export function EntryList({ rows, onOpen, named = true }: { rows: WithId<Entry>[]; onOpen: (id: string) => void; named?: boolean }) {
  const { t, d, taka, date } = useUi()
  const what = useWhat()
  return (
    <ul className="divide-y divide-line">{rows.map((e) => {
      const gave = e.kind === 'donation'
      const title = gave ? (named ? e.name || t('led.anonymous') : e.fundName) : what(e)
      const rest = [gave ? named && e.fundName : e.name, e.note, !gave && e.fundName].filter(Boolean).join(' · ')
      return (
        <li key={e.id}><button type="button" className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-sunk/60 sm:px-5" onClick={() => onOpen(e.id)}>
          <span className="min-w-0 flex-1 break-words"><span className="block font-semibold">{title}</span>{rest && <span className="block text-sm text-soft">{rest}</span>}<span className="block text-sm text-soft">{d(e.id)} · {date(e.on)} · {t(`fee.${e.method}`)}</span></span>
          <span className="flex flex-col items-end gap-1"><b className={e.cancelledOn ? 'text-soft line-through' : ''}>{taka(e.amount)}</b>{e.cancelledOn && <Tag tone="bad">{t('fee.cancelled')}</Tag>}</span>
        </button></li>
      )
    })}</ul>
  )
}

/** All donations, other income or expenses between two dates, with a button to add one. */
export function Ledger({ kind }: { kind: EntryKind }) {
  const { t, d, n, taka, date } = useUi()
  const { can } = useSession()
  const what = useWhat()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const [range, setRange] = useState(thisMonth)
  const all = useMoney(range)
  const [text, setText] = useState('')
  const [fund, setFund] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [saved, setSaved] = useState<WithId<Entry> | null>(null)

  const spent = kind === 'expense'
  const mine = all.rows?.filter((e) => e.kind === kind)
  const funds = sumBy(mine ?? [], (e) => [e.fundId, e.fundName])
  const key = searchKey(text)
  const rows = mine?.filter((e) => (!fund || e.fundId === fund) && (!key || searchKey(`${e.name} ${what(e)} ${e.note} ${e.id} ${e.reference}`).includes(key)))
  const good = rows?.filter((e) => !e.cancelledOn) ?? []
  const total = totalOf(good)
  const parts = sumBy(good, (e) => (kind === 'donation' ? [e.fundId, e.fundName] : [e.categoryId, what(e)]))
  const title = t(`led.list.${kind}`)
  const who = t(spent ? 'led.paidTo' : kind === 'donation' ? 'led.donor' : 'led.from')
  const number = t(spent ? 'led.voucherNo' : 'fee.receiptNo')
  const nameOf = (e: Entry) => e.name || (kind === 'donation' ? t('led.anonymous') : '')
  const shown = rows?.find((e) => e.id === open)

  const list = () => print(<ListPaper profile={profile} title={title} sub={range.from === range.to ? date(range.from) : `${date(range.from)} – ${date(range.to)}`} total={taka(total)}
    cols={[{ title: number }, { title: t('fee.date') }, ...(kind === 'donation' ? [] : [{ title: t('led.head') }]), { title: who }, { title: t('led.fund') }, { title: t('led.note') }, { title: t('fee.amount'), right: true }]}
    rows={rows!.map((e) => [d(e.id), date(e.on), ...(kind === 'donation' ? [] : [what(e)]), nameOf(e), e.fundName, e.note, e.cancelledOn ? t('fee.cancelled') : n(e.amount)])} />)
  const excel = async () => {
    const { download, makeExcel } = await latest(import('@/ui/excel'))
    download(makeExcel(title, t('xl.lists'), [{ title: number, width: 14 }, { title: t('fee.date'), width: 13, kind: 'date' }, { title: t('led.head'), width: 26 }, { title: who, width: 28 }, { title: t('led.fund'), width: 20 }, { title: t('led.note'), width: 32 }, { title: t('fee.method'), width: 12 }, { title: t('fee.reference'), width: 20 }, { title: t('fee.amount'), width: 12, kind: 'number' }, { title: t('fee.cancelled'), width: 30 }],
      rows!.map((e) => [e.id, e.on, what(e), nameOf(e), e.fundName, e.note, t(`fee.${e.method}`), e.reference, e.cancelledOn ? 0 : e.amount, e.cancelReason ?? ''])), `${title} ${range.from}_${range.to}.xlsx`)
  }
  const add = (where: string) => can('money.write') && <button type="button" className={`btn-main ${where}`} onClick={() => setAdding(true)}><Plus size={19} aria-hidden />{t(`led.new.${kind}`)}</button>
  return (
    <>
      {add('mb-3 w-full sm:hidden')}
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <DateRange value={range} onChange={setRange} />
        {funds.length > 1 && <select className="input w-full sm:w-52" aria-label={t('led.fund')} value={fund} onChange={(e) => setFund(e.target.value)}><option value="">{t('led.allFunds')}</option>{funds.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</select>}
        <label className="relative w-full sm:w-auto sm:min-w-[200px] sm:flex-1"><Search size={19} className="absolute left-3.5 top-3 text-soft" aria-hidden /><input type="search" className="input pl-11" placeholder={t('led.search')} aria-label={t('led.search')} value={text} onChange={(e) => setText(e.target.value)} /></label>
      </div>
      {all.failed ? <Empty title={t('err.load')} /> : !rows ? <Loading /> : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0"><p className="text-sm font-semibold text-soft">{t(`led.total.${kind}`)}</p><p className="text-3xl font-bold">{taka(total)}</p>{parts.length > 1 && <p className="text-soft">{parts.map((p) => `${p.label} ${taka(p.amount)}`).join(' · ')}</p>}</div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              {rows.length > 0 && <><button type="button" className="btn-quiet flex-1" onClick={list}><Printer size={18} aria-hidden />{t('ui.print')}</button><button type="button" className="btn-quiet flex-1" onClick={excel}><FileSpreadsheet size={18} aria-hidden />{t('xl.title')}</button></>}
              {add('max-sm:hidden')}
            </div>
          </div>
          <div className="card overflow-hidden">{rows.length ? <EntryList rows={rows} onOpen={setOpen} /> : <Empty title={t('led.none')} />}</div>
        </>
      )}
      {adding && <EntryForm kind={kind} onClose={() => setAdding(false)} onSaved={(e) => { setAdding(false); setSaved(e) }} />}
      {saved && <EntryModal entry={saved} title={t(spent ? 'led.savedOut' : 'fee.taken')} onClose={() => setSaved(null)} />}
      {shown && <EntryModal entry={shown} onClose={() => setOpen(null)} />}
      {paper}
    </>
  )
}
