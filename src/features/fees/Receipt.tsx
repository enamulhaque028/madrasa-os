import { useState, type FormEvent } from 'react'
import { Ban, Printer } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import type { Payment, WithId } from '@/domain/schemas'
import { Field, Modal } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { usePaper } from '@/ui/paper'
import { saveError } from '@/ui/saveError'
import { useToast } from '@/ui/toast'
import { ReceiptPaper, ReceiptSheet } from './paper'

export function ReceiptModal({ payment, title, onClose }: { payment: WithId<Payment>; title?: string; onClose: () => void }) {
  const { t, date } = useUi()
  const { can, source } = useSession()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const [cancelling, setCancelling] = useState(false)
  if (cancelling) return <CancelReceipt payment={payment} onBack={() => setCancelling(false)} onDone={onClose} />
  return (
    <Modal title={title ?? t('fee.receiptTitle')} onClose={onClose} wide>
      {payment.cancelledOn && <p className="mb-4 break-words rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t('fee.cancelled')}, {date(payment.cancelledOn)}: {payment.cancelReason}</p>}
      <ReceiptPaper profile={profile} payment={payment} sample={source.demo} />
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {can('money.cancel') && !payment.cancelledOn && <button type="button" className="btn mr-auto px-2 text-soft hover:text-bad" onClick={() => setCancelling(true)}><Ban size={18} aria-hidden />{t('fee.cancel')}</button>}
        <button type="button" className="btn-quiet" onClick={onClose}>{t('ui.close')}</button>
        <button type="button" className="btn-main" onClick={() => print(<ReceiptSheet profile={profile} payment={payment} sample={source.demo} />)}><Printer size={19} aria-hidden />{t('card.print')}</button>
      </div>
      {paper}
    </Modal>
  )
}

function CancelReceipt({ payment, onBack, onDone }: { payment: WithId<Payment>; onBack: () => void; onDone: () => void }) {
  const { t, d, taka } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const [reason, setReason] = useState('')
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Key | null>(null)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if (!reason.trim()) return setMissing(true)
    setBusy(true)
    setFailure(null)
    try {
      await source.cancelPayment(payment.id, reason.trim())
      toast(t('fee.cancelDone'))
      onDone()
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  return (
    <Modal title={t('fee.cancelAsk').replace('{no}', d(payment.id))} onClose={onBack}>
      <form onSubmit={submit} noValidate>
        <p className="break-words text-lg font-bold">{payment.name}, {taka(payment.amount)}</p>
        <p className="mb-4 mt-1 text-soft">{t('fee.cancelHelp')}</p>
        <Field label={t('fee.reason')} error={missing && !reason.trim() ? t('err.required') : undefined}>{(p) => <input {...p} className="input" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        {failure && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn-quiet" onClick={onBack}>{t('fee.keep')}</button><button type="submit" className="btn-bad" disabled={busy}><Ban size={18} aria-hidden />{t('fee.cancel')}</button></div>
      </form>
    </Modal>
  )
}
