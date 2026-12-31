import { useState } from 'react'
import { Ban, Printer } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import type { Entry, WithId } from '@/domain/schemas'
import { CancelForm } from '@/features/fees/Receipt'
import { Modal } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { usePaper } from '@/ui/paper'
import { EntryPaper, EntrySheet, TITLES, useWhat } from './paper'

/** The receipt or voucher of one entry, to print or, for an admin, to cancel. */
export function EntryModal({ entry: e, title, onClose }: { entry: WithId<Entry>; title?: string; onClose: () => void }) {
  const { t, d, date, taka } = useUi()
  const { can, source } = useSession()
  const what = useWhat()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const [cancelling, setCancelling] = useState(false)
  if (cancelling) return <CancelForm title={t('led.cancelAsk').replace('{no}', d(e.id))} about={`${e.name || what(e)}, ${taka(e.amount)}`} help={t(e.kind === 'expense' ? 'led.cancelHelpOut' : 'led.cancelHelpIn')} action={t('led.cancel')} done={t('led.cancelDone')} onCancel={(reason) => source.cancelMoney(e.id, reason)} onBack={() => setCancelling(false)} onDone={onClose} />
  return (
    <Modal title={title ?? t(TITLES[e.kind])} onClose={onClose} wide>
      {e.cancelledOn && <p className="mb-4 break-words rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t('fee.cancelled')}, {date(e.cancelledOn)}: {e.cancelReason}</p>}
      <EntryPaper profile={profile} entry={e} sample={source.demo} />
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        {can('money.cancel') && !e.cancelledOn && <button type="button" className="btn mr-auto px-2 text-soft hover:text-bad" onClick={() => setCancelling(true)}><Ban size={18} aria-hidden />{t('led.cancel')}</button>}
        <button type="button" className="btn-quiet" onClick={onClose}>{t('ui.close')}</button>
        <button type="button" className="btn-main" onClick={() => print(<EntrySheet profile={profile} entry={e} sample={source.demo} />)}><Printer size={19} aria-hidden />{t('card.print')}</button>
      </div>
      {paper}
    </Modal>
  )
}
