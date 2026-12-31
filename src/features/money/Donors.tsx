import { useDeferredValue, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ChevronRight, HandCoins, Pencil, Plus, Printer, Search, Trash2 } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { searchKey } from '@/domain/format'
import { totalOf } from '@/domain/ledger'
import type { Donor, Entry, WithId } from '@/domain/schemas'
import { ListPaper } from '@/features/fees/paper'
import { RecordForm, type FieldSpec } from '@/features/settings/RecordForm'
import { DeleteDialog } from '@/features/settings/Trash'
import { BackButton, Empty, Loading, Modal } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { usePaper } from '@/ui/paper'
import { useToast } from '@/ui/toast'
import { EntryForm } from './EntryForm'
import { EntryModal } from './EntryModal'
import { EntryList } from './Ledger'
import { useMoney } from './useMoney'

const FIELDS: FieldSpec[] = [{ name: 'name', label: 'f.name', full: true, required: true }, { name: 'phone', label: 'f.mobile', type: 'tel' }, { name: 'address', label: 'f.addressBn' }, { name: 'note', label: 'led.note', full: true }]

function DonorForm({ donor, onClose }: { donor?: WithId<Donor>; onClose: () => void }) {
  const { t } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const { name = '', phone = '', address = '', note = '' } = donor ?? {}
  return <Modal title={t(donor ? 'led.editDonor' : 'led.newDonor')} onClose={onClose}><RecordForm collection="donors" fields={FIELDS} initial={{ name, phone, address, note }} onCancel={onClose} onSave={async (data) => { await source.save('donors', donor?.id ?? null, data, data.name); toast(t('ui.saved')); onClose() }} /></Modal>
}

export function Donors() {
  const { t, n, phone } = useUi()
  const { can } = useSession()
  const { rows, error } = useRows('donors')
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const key = useDeferredValue(searchKey(text))
  if (error) return <Empty title={t('err.load')} />
  if (!rows) return <Loading />
  const shown = rows.filter((r) => !key || searchKey(`${r.name} ${r.phone} ${r.address}`).includes(key)).sort((a, b) => a.name.localeCompare(b.name, 'bn'))
  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="relative min-w-0 flex-1 max-sm:basis-full"><Search size={19} className="absolute left-3.5 top-3 text-soft" aria-hidden /><input type="search" className="input pl-11" placeholder={t('led.searchDonor')} aria-label={t('led.searchDonor')} value={text} onChange={(e) => setText(e.target.value)} /></label>
        {can('money.write') && <button type="button" className="btn-main w-full sm:w-auto" onClick={() => setAdding(true)}><Plus size={19} aria-hidden />{t('led.newDonor')}</button>}
      </div>
      <p className="mb-2 text-soft">{n(shown.length)} {t('led.donorCount')}</p>
      <div className="card overflow-hidden">{shown.length ? (
        <ul className="divide-y divide-line">{shown.map((r) => (
          <li key={r.id}><Link to={`/donations/donors/${r.id}`} className="flex min-h-[64px] items-center gap-3 px-4 py-2.5 hover:bg-sunk/60 sm:px-5"><span className="min-w-0 flex-1 break-words"><span className="block font-semibold">{r.name}</span><span className="block text-sm text-soft">{[r.phone && phone(r.phone), r.address, r.note].filter(Boolean).join(' · ')}</span></span><ChevronRight size={18} className="shrink-0 text-soft" aria-hidden /></Link></li>
        ))}</ul>
      ) : <Empty title={t('led.noDonors')} />}</div>
      {adding && <DonorForm onClose={() => setAdding(false)} />}
    </>
  )
}

/** One donor: contact, everything given, and a statement to print. */
export function DonorPage() {
  const { id = '' } = useParams()
  const { t, d, n, taka, date, phone } = useUi()
  const { can } = useSession()
  const navigate = useNavigate()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const donors = useRows('donors')
  const { rows, failed } = useMoney({ donorId: id })
  const [doing, setDoing] = useState<'edit' | 'delete' | 'give' | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [saved, setSaved] = useState<WithId<Entry> | null>(null)
  if (donors.error || failed) return <Empty title={t('err.load')} />
  if (!donors.rows || !rows) return <Loading />
  const donor = donors.rows.find((r) => r.id === id)
  if (!donor) return <><BackButton to="/donations/donors" /><div className="card"><Empty title={t('led.noDonor')} /></div></>
  const good = rows.filter((e) => !e.cancelledOn)
  const shown = rows.find((e) => e.id === open)
  const statement = () => print(<ListPaper profile={profile} title={t('led.statement')} sub={[donor.name, donor.phone && phone(donor.phone), donor.address].filter(Boolean).join(' · ')} total={taka(totalOf(good))}
    cols={[{ title: t('fee.receiptNo') }, { title: t('fee.date') }, { title: t('led.fund') }, { title: t('led.note') }, { title: t('fee.method') }, { title: t('fee.amount'), right: true }]}
    rows={[...good].reverse().map((e) => [d(e.id), date(e.on), e.fundName, e.note, t(`fee.${e.method}`), n(e.amount)])} />)
  return (
    <>
      <BackButton to="/donations/donors" />
      <section className="card mb-5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0"><h2 className="break-words text-xl font-bold">{donor.name}</h2><p className="break-words text-soft">{[donor.phone && phone(donor.phone), donor.address].filter(Boolean).join(' · ')}</p>{donor.note && <p className="break-words text-soft">{donor.note}</p>}</div>
          <div className="sm:text-right"><p className="text-sm font-semibold text-soft">{t('led.total.donation')}</p><p className="text-3xl font-bold">{taka(totalOf(good))}</p></div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {can('money.write') && <button type="button" className="btn-main max-sm:w-full" onClick={() => setDoing('give')}><HandCoins size={19} aria-hidden />{t('led.new.donation')}</button>}
          {good.length > 0 && <button type="button" className="btn-quiet max-sm:flex-1" onClick={statement}><Printer size={18} aria-hidden />{t('led.statementShort')}</button>}
          {can('money.write') && <button type="button" className="btn-quiet max-sm:flex-1" onClick={() => setDoing('edit')}><Pencil size={18} aria-hidden />{t('ui.edit')}</button>}
          {can('records.delete') && <button type="button" className="btn-icon hover:text-bad" aria-label={`${t('ui.delete')}: ${donor.name}`} onClick={() => setDoing('delete')}><Trash2 size={18} /></button>}
        </div>
      </section>
      <div className="card overflow-hidden">{rows.length ? <EntryList rows={rows} onOpen={setOpen} named={false} /> : <Empty title={t('led.noneYet')} />}</div>
      {doing === 'edit' && <DonorForm donor={donor} onClose={() => setDoing(null)} />}
      {doing === 'delete' && <DeleteDialog target={{ collection: 'donors', id, name: donor.name }} onClose={() => setDoing(null)} onDone={() => navigate('/donations/donors', { replace: true })} />}
      {doing === 'give' && <EntryForm kind="donation" donor={donor} onClose={() => setDoing(null)} onSaved={(e) => { setDoing(null); setSaved(e) }} />}
      {saved && <EntryModal entry={saved} title={t('fee.taken')} onClose={() => setSaved(null)} />}
      {shown && <EntryModal entry={shown} onClose={() => setOpen(null)} />}
      {paper}
    </>
  )
}
