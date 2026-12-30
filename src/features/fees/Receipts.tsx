import { useEffect, useState } from 'react'
import { ArrowRight, CircleCheck, FileSpreadsheet, Printer, Scale, Search } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { checkAccounts, type Mismatch } from '@/domain/fees'
import { searchKey, todayInDhaka } from '@/domain/format'
import { PAY_METHODS, type Payment, type WithId } from '@/domain/schemas'
import { Empty, Loading, Modal } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { usePaper } from '@/ui/paper'
import { ReceiptModal } from './Receipt'
import { ReceiptList, whatFor } from './ReceiptList'
import { ListPaper } from './paper'

type Range = { from: string; to: string }


export function Receipts() {
  const { t, d, n, taka, date, months } = useUi()
  const { source, can } = useSession()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const today = todayInDhaka()
  const month = today.slice(0, 7)
  const before = new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 0)).toISOString().slice(0, 10)
  const quick = [['fee.today', today, today], ['fee.thisMonth', `${month}-01`, today], ['fee.lastMonth', `${before.slice(0, 7)}-01`, before]] as const
  const [{ from, to }, setRange] = useState<Range>({ from: `${month}-01`, to: today })
  const [state, setState] = useState<{ rows: WithId<Payment>[] | null; failed: boolean }>({ rows: null, failed: false })
  const [text, setText] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  useEffect(() => {
    setState({ rows: null, failed: false })
    if (!from || !to) return
    return source.watchPayments({ from, to }, (rows) => setState({ rows, failed: false }), () => setState({ rows: null, failed: true }))
  }, [source, from, to])

  const key = searchKey(text)
  const rows = state.rows?.filter((p) => !key || searchKey(`${p.name} ${p.studentId} ${p.id} ${p.reference}`).includes(key)) ?? null
  const good = rows?.filter((p) => !p.cancelledOn) ?? []
  const total = good.reduce((sum, p) => sum + p.amount, 0)
  const byMethod = PAY_METHODS.map((m) => [m, good.filter((p) => p.method === m).reduce((sum, p) => sum + p.amount, 0)] as const).filter(([, a]) => a)
  const shown = rows?.find((p) => p.id === open)
  const span = from === to ? date(from) : `${date(from)} – ${date(to)}`
  const list = () => rows && print(<ListPaper profile={profile} title={t('fee.receipts')} sub={span} total={taka(total)} cols={[{ title: t('fee.receiptNo') }, { title: t('fee.date') }, { title: t('f.name') }, { title: t('stu.class') }, { title: t('fee.item') }, { title: t('fee.method') }, { title: t('fee.amount'), right: true }]}
    rows={rows.map((p) => [d(p.id), date(p.paidOn), p.name, p.className, whatFor(p, months), t(`fee.${p.method}`), p.cancelledOn ? t('fee.cancelled') : n(p.amount)])} />)
  const excel = async () => {
    const { download, makeExcel } = await import('@/ui/excel')
    download(makeExcel(t('fee.receipts'), t('xl.lists'), [{ title: t('fee.receiptNo'), width: 14 }, { title: t('fee.date'), width: 13, kind: 'date' }, { title: t('stu.id'), width: 11 }, { title: t('f.name'), width: 28 }, { title: t('stu.class'), width: 18 }, { title: t('fee.item'), width: 50 }, { title: t('fee.method'), width: 12 }, { title: t('fee.reference'), width: 20 }, { title: t('fee.amount'), width: 12, kind: 'number' }, { title: t('fee.cancelled'), width: 30 }],
      rows!.map((p) => [p.id, p.paidOn, p.studentId, p.name, p.className, whatFor(p, months), t(`fee.${p.method}`), p.reference, p.cancelledOn ? 0 : p.amount, p.cancelReason ?? ''])), `${t('fee.receipts')} ${from}_${to}.xlsx`)
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex w-full gap-1 sm:w-auto">{quick.map(([label, a, b]) => <button key={label} type="button" aria-pressed={from === a && to === b} className={`btn flex-1 whitespace-nowrap border px-3.5 ${from === a && to === b ? 'border-brand bg-brand-tint text-brand' : 'border-line bg-card text-soft hover:bg-sunk'}`} onClick={() => setRange({ from: a, to: b })}>{t(label)}</button>)}</div>
        <div className="flex w-full items-center gap-2 sm:w-auto"><input type="date" className="input min-w-0 flex-1 px-2 sm:w-40 sm:flex-none sm:px-3" aria-label={t('fee.from')} value={from} max={to} onChange={(e) => setRange({ from: e.target.value, to })} /><ArrowRight size={16} className="shrink-0 text-soft" aria-hidden /><input type="date" className="input min-w-0 flex-1 px-2 sm:w-40 sm:flex-none sm:px-3" aria-label={t('fee.to')} value={to} min={from} onChange={(e) => setRange({ from, to: e.target.value })} /></div>
        <label className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1"><Search size={19} className="absolute left-3.5 top-3 text-soft" aria-hidden /><input type="search" className="input pl-11" placeholder={t('fee.searchReceipt')} aria-label={t('fee.searchReceipt')} value={text} onChange={(e) => setText(e.target.value)} /></label>
      </div>
      {state.failed ? <Empty title={t('err.load')} /> : !rows ? <Loading /> : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-sm font-semibold text-soft">{t('fee.received')}</p><p className="text-3xl font-bold">{taka(total)}</p><p className="text-soft">{t('fee.receiptsCount').replace('{a}', n(good.length))}{byMethod.length > 1 && byMethod.map(([m, a]) => ` · ${t(`fee.${m}`)} ${taka(a)}`).join('')}</p></div>
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              {rows.length > 0 && <><button type="button" className="btn-quiet flex-1" onClick={list}><Printer size={18} aria-hidden />{t('ui.print')}</button><button type="button" className="btn-quiet flex-1" onClick={excel}><FileSpreadsheet size={18} aria-hidden />{t('xl.title')}</button></>}
              {can('money.cancel') && <button type="button" className="btn-quiet w-full sm:w-auto" onClick={() => setChecking(true)}><Scale size={18} aria-hidden />{t('fee.check')}</button>}
            </div>
          </div>
          <div className="card overflow-hidden">{rows.length ? <ReceiptList rows={rows} onOpen={setOpen} /> : <Empty title={t('fee.noReceipts')} />}</div>
        </>
      )}
      {shown && <ReceiptModal payment={shown} onClose={() => setOpen(null)} />}
      {checking && <CheckModal onClose={() => setChecking(false)} />}
      {paper}
    </>
  )
}

function CheckModal({ onClose }: { onClose: () => void }) {
  const { t, n, d, taka } = useUi()
  const { source } = useSession()
  const students = useRows('students').rows
  const [state, setState] = useState<{ bad: Mismatch[]; accounts: number; payments: number } | 'failed' | null>(null)
  useEffect(() => {
    let live = true
    source.allFees().then(({ accounts, payments }) => live && setState({ bad: checkAccounts(accounts, payments), accounts: accounts.length, payments: payments.length }), () => live && setState('failed'))
    return () => { live = false }
  }, [source])
  return (
    <Modal title={t('fee.check')} onClose={onClose} light>
      <p className="text-soft">{t('fee.checkHelp')}</p>
      {!state ? <Loading /> : state === 'failed' ? <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t('err.load')}</p> : (
        <>
          <div role="status" className={`mt-4 flex items-center gap-3 rounded-xl px-4 py-3 ${state.bad.length ? 'bg-bad-tint text-bad' : 'bg-brand-tint text-brand'}`}>{!state.bad.length && <CircleCheck className="shrink-0" aria-hidden />}<span><b className="block">{state.bad.length ? t('fee.checkBad').replace('{a}', n(state.bad.length)) : t('fee.checkGood')}</b>{t('fee.checkCount').replace('{a}', n(state.accounts)).replace('{b}', n(state.payments))}</span></div>
          <ul className="mt-3 divide-y divide-line">{state.bad.map((b) => <li key={b.studentId} className="py-2"><b>{students?.find((s) => s.id === b.studentId)?.nameBn ?? ''} {d(b.studentId)}</b><span className="block text-sm text-soft">{t('fee.checkRow').replace('{a}', taka(b.stored)).replace('{b}', taka(b.counted))}</span></li>)}</ul>
        </>
      )}
      <div className="mt-6 flex justify-end"><button type="button" className="btn-quiet" onClick={onClose}>{t('ui.close')}</button></div>
    </Modal>
  )
}
