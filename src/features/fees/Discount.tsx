import { useState, type FormEvent } from 'react'
import { useSession } from '@/app/session'
import { toBnDigits, parseTaka } from '@/domain/format'
import type { Charge } from '@/domain/schemas'
import { Field, Modal } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'
import { useToast } from '@/ui/toast'

/** Takes something off one fee, or all of it. Admins only. */
export function DiscountModal({ studentId, name, chargeKey, charge: c, standing, onClose }: { studentId: string; name: string; chargeKey: string; charge: Charge; standing?: string; onClose: () => void }) {
  const { t, d, taka, months } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const [amount, setAmount] = useState(c.off ? d(c.off) : '')
  const [reason, setReason] = useState(standing ?? '')
  const [always, setAlways] = useState(false)
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Key | null>(null)
  const most = c.amount - c.paid
  const off = amount.trim() ? parseTaka(amount) : 0
  const wrong = off === null ? t('fee.badAmount') : off > most ? t('fee.discountMax').replace('{a}', taka(most)) : undefined
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setTried(true)
    if (busy || wrong || off === null || !reason.trim()) return
    setBusy(true)
    setFailure(null)
    try {
      await source.discountFee(studentId, { key: chargeKey, off, reason: reason.trim(), always }, `${name}, ${c.name} ${c.month}, ${toBnDigits(String(off))}: ${reason.trim()}`)
      toast(t('ui.saved'))
      onClose()
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  return (
    <Modal title={t('fee.discount')} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div><p className="font-bold">{c.name}, {months([c.month])}</p><p className="text-soft">{name} · {taka(most)}</p></div>
        <div className="grid grid-cols-[1fr_auto] items-start gap-2">
          <Field label={t('fee.discountOff')} error={tried || amount ? wrong : undefined}>{(p) => <input {...p} className="input text-lg font-bold" inputMode="numeric" autoComplete="off" value={amount} onChange={(e) => setAmount(e.target.value)} />}</Field>
          <button type="button" className="btn-quiet mt-[26px]" onClick={() => setAmount(d(most))}>{t('fee.discountAll')}</button>
        </div>
        <Field label={t('fee.reason')} error={tried && !reason.trim() ? t('err.required') : undefined} hint={t('fee.discountReason')}>{(p) => <input {...p} className="input" maxLength={120} value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
        {c.monthly && <label className="flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-5 w-5 shrink-0 accent-[rgb(var(--brand))]" checked={always} onChange={(e) => setAlways(e.target.checked)} />{t('fee.discountAlways')}</label>}
        {failure && <p role="alert" className="rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
        <div className="flex justify-end gap-2"><button type="button" className="btn-quiet" onClick={onClose}>{t('ui.cancel')}</button><button type="submit" className="btn-main min-w-[120px]" disabled={busy}>{t(busy ? 'ui.saving' : 'ui.save')}</button></div>
      </form>
    </Modal>
  )
}
