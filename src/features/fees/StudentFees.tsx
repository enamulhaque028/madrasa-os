import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BadgeDollarSign, Tag as TagIcon } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import type { Payment, Student, WithId } from '@/domain/schemas'
import { useUi } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'
import { useToast } from '@/ui/toast'
import { useAccounts } from './MonthlyFees'
import { ReceiptModal } from './Receipt'
import { ReceiptList } from './ReceiptList'

/** Fees on the student's page: what is due, standing discounts and every receipt. */
export function StudentFees({ student: s }: { student: WithId<Student> }) {
  const { t, taka } = useUi()
  const { source, can } = useSession()
  const toast = useToast()
  const { accounts } = useAccounts()
  const plans = useRows('feePlans').rows
  const [rows, setRows] = useState<WithId<Payment>[] | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [all, setAll] = useState(false)
  useEffect(() => { setRows(null); return source.watchPayments({ studentId: s.id }, setRows, () => {}) }, [source, s.id])
  const account = accounts?.get(s.id)
  const due = account?.due ?? 0
  const shown = rows?.find((p) => p.id === open)
  const end = (planId: string, name: string) => source.discountFee(s.id, { end: planId }, `${s.nameBn}, ${name}: ${t('fee.standingEnd')}`).then(() => toast(t('ui.saved')), (err) => toast(t(saveError(err)), 'bad'))
  if (!accounts || !rows || (!plans?.length && !rows.length)) return null
  return (
    <section className="card overflow-hidden lg:col-span-2">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div><h2 className="text-lg font-bold">{t('fee.history')}</h2><p className={due ? 'text-xl font-bold text-bad' : 'font-semibold text-brand'}>{due ? `${t('stu.due')} ${taka(due)}` : t('fee.paidUp')}</p></div>
        {can('money.write') && <Link to={`/fees?student=${s.id}`} className="btn-main"><BadgeDollarSign size={19} aria-hidden />{t('fee.collect')}</Link>}
      </div>
      {account && Object.entries(account.discounts).map(([planId, x]) => {
        const name = plans?.find((p) => p.id === planId)?.name
        // A deleted fee keeps its discount, unseen, in case the fee is restored.
        if (!name) return null
        return <div key={planId} className="flex flex-wrap items-center gap-x-3 border-t border-line bg-gold-tint/60 px-5 py-2 text-gold-ink"><TagIcon size={17} aria-hidden /><span className="min-w-0 flex-1"><b>{name}: {t('fee.standing').replace('{a}', taka(x.off))}</b> ({x.reason})</span>{can('money.discount') && <button type="button" className="btn px-2 text-sm underline-offset-4 hover:underline" onClick={() => end(planId, name)}>{t('fee.standingEnd')}</button>}</div>
      })}
      <div className="border-t border-line">{rows.length ? <ReceiptList rows={all ? rows : rows.slice(0, 4)} onOpen={setOpen} named={false} /> : <p className="px-5 py-4 text-soft">{t('fee.noneYet')}</p>}</div>
      {!all && rows.length > 4 && <div className="border-t border-line p-3 text-center"><button type="button" className="btn-quiet" onClick={() => setAll(true)}>{t('stu.more')}</button></div>}
      {shown && <ReceiptModal payment={shown} onClose={() => setOpen(null)} />}
    </section>
  )
}
