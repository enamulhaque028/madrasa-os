import { useEffect, useState } from 'react'
import { RotateCcw, Trash2 } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import type { Trashable } from '@/domain/schemas'
import { Empty, Loading, Modal } from '@/ui/components'
import { useToast } from '@/ui/toast'
import { useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'

type Target = { collection: Trashable | 'studentFiles'; id: string; name: string }

/** Asks first, then moves the record to the Trash. Money records never use this: they are cancelled. */
export function DeleteDialog({ target, onClose, onDone }: { target: Target; onClose: () => void; onDone?: () => void }) {
  const { t } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Key | null>(null)
  const { rows: students } = useRows('students')
  const key = target.collection === 'classes' ? 'classId' : target.collection === 'sessions' ? 'sessionId' : null
  // A fund that holds or held money must stay, or its balance would vanish from the reports.
  const profile = useRows('settings').rows
  const isFund = target.collection === 'funds'
  const [fundUsed, setFundUsed] = useState<boolean | null>(null)
  useEffect(() => {
    if (!isFund) return
    let live = true
    source.fundUsed(target.id).then((used) => live && setFundUsed(used), (err) => live && setFailure(saveError(err)))
    return () => { live = false }
  }, [source, isFund, target.id])
  const keepFund = isFund && (fundUsed === true || profile?.[0]?.feeFundId === target.id)
  const inUse = keepFund || !!key && !!students?.some((s) => s[key] === target.id)
  const confirm = async () => {
    setBusy(true)
    setFailure(null)
    try {
      await source.setTrashed(target.collection, target.id, true, target.name)
      toast(t('trash.done'))
      onDone?.()
      onClose()
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  return (
    <Modal title={t('trash.ask')} onClose={onClose}>
      <p className="break-words text-lg font-bold">{target.name}</p>
      <p className="mt-1 text-soft">{t(keepFund ? 'set.fundInUse' : inUse ? 'set.inUse' : target.collection === 'members' ? 'trash.askMember' : 'trash.askHelp')}</p>
      {failure && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" className="btn-quiet" onClick={onClose}>{t(inUse ? 'ui.close' : 'ui.cancel')}</button>
        {!inUse && <button type="button" className="btn-bad" disabled={busy || (!!key && !students) || (isFund && (fundUsed === null || !profile))} onClick={confirm}><Trash2 size={18} aria-hidden />{t('ui.delete')}</button>}
      </div>
    </Modal>
  )
}

export function Trash() {
  const { t, d, lang } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState<string | null>(null)
  const lists = {
    sessions: useRows('sessions', 'trash'), classes: useRows('classes', 'trash'), funds: useRows('funds', 'trash'),
    expenseCategories: useRows('expenseCategories', 'trash'), members: useRows('members', 'trash'), students: useRows('students', 'trash'), feePlans: useRows('feePlans', 'trash'), donors: useRows('donors', 'trash'), notices: useRows('notices', 'trash'),
  } satisfies Record<Trashable, unknown>
  const all = Object.values(lists)
  if (all.some((l) => l.error)) return <Empty title={t('err.load')} />
  if (all.some((l) => !l.rows)) return <Loading />
  const rows = (Object.keys(lists) as Trashable[])
    .flatMap((collection) => lists[collection].rows!.map((r) => ({ collection, id: r.id, name: 'name' in r ? r.name : 'title' in r ? r.title : `${r.nameBn} (${d(r.id)})`, at: r.deletedAt! })))
    .sort((a, b) => b.at.getTime() - a.at.getTime())
  if (!rows.length) return <Empty title={t('trash.empty')} />

  const when = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
  const restore = async (r: Target & { collection: Trashable }) => {
    setBusy(r.id)
    try {
      await source.setTrashed(r.collection, r.id, false, r.name)
      toast(t('trash.restored'))
    } catch (err) {
      toast(t(saveError(err)), 'bad')
    } finally {
      setBusy(null)
    }
  }
  return (
    <ul className="divide-y divide-line">
      {rows.map((r) => (
        <li key={`${r.collection}/${r.id}`} className="flex min-h-[64px] flex-wrap items-center gap-3 px-5 py-2.5">
          <div className="min-w-0 flex-1"><p className="break-words font-semibold">{r.name}</p><p className="text-sm text-soft">{t(`set.${r.collection}`)} · {when.format(r.at)}</p></div>
          <button type="button" className="btn-quiet" disabled={busy === r.id} aria-label={`${t('trash.restore')}: ${r.name}`} onClick={() => restore(r)}><RotateCcw size={18} aria-hidden />{t('trash.restore')}</button>
        </li>
      ))}
    </ul>
  )
}
