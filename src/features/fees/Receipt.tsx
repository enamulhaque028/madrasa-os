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
  const { t, d, taka, date } = useUi()
  const { can, source } = useSession()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const [cancelling, setCancelling] = useState(false)
  if (cancelling) return <CancelForm title={t('fee.cancelAsk').replace('{no}', d(payment.id))} about={`${payment.name}, ${taka(payment.amount)}`} help={t('fee.cancelHelp')} action={t('fee.cancel')} done={t('fee.cancelDone')} onCancel={(reason) => source.cancelPayment(payment.id, reason)} onBack={() => setCancelling(false)} onDone={onClose} />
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

/** Asks for the reason, then cancels. Shared by fee receipts and all other money records. */
export function CancelForm({ title, about, help, action, done, onCancel, onBack, onDone }: { title: string; about: string; help: string; action: string; done: string; onCancel: (reason: string) => Promise<void>; onBack: () => void; onDone: () => void }) {
  const { t } = useUi()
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
      await onCancel(reason.trim())
      toast(done)
      onDone()
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onBack}>
      <form onSubmit={submit} noValidate>
        <p className="break-words text-lg font-bold">{about}</p>
        <p className="mb-4 mt-1 text-soft">{help}</p>
        <Field label={t('fee.reason')} error={missing && !reason.trim() ? t('err.required') : undefined}>{(p) => <input {...p} className="input" maxLength={200} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        {failure && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
        <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn-quiet" onClick={onBack}>{t('fee.keep')}</button><button type="submit" className="btn-bad" disabled={busy}><Ban size={18} aria-hidden />{action}</button></div>
      </form>
    </Modal>
  )
}
