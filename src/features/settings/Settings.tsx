import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { Navigate, NavLink, useParams } from 'react-router-dom'
import { Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react'
import { ROLES } from '@/domain/roles'
import type { AuditEntry, Collections, Fund, Profile, Trashable, WithId } from '@/domain/schemas'
import { useRows, useSession } from '@/app/session'
import { Empty, Field, Loading, Modal, PageHeader, Tag } from '@/ui/components'
import { pictureData } from '@/ui/image'
import { saveError } from '@/ui/saveError'
import { useToast } from '@/ui/toast'
import { isKey, useUi, type Key } from '@/ui/i18n'
import { FeePlans } from '@/features/fees/FeePlans'
import { RecordForm, type FieldSpec } from './RecordForm'
import { DeleteDialog, Trash } from './Trash'

type ListName = Exclude<Trashable, 'students' | 'feePlans' | 'donors' | 'notices'>
type Tab = 'profile' | 'feePlans' | ListName | 'trash' | 'audit'
const TABS: Tab[] = ['profile', 'sessions', 'classes', 'feePlans', 'funds', 'expenseCategories', 'members', 'trash', 'audit']
const ADMIN_TABS: Tab[] = ['members', 'trash', 'audit']

export function Settings() {
  const { tab } = useParams()
  const { t } = useUi()
  const { can } = useSession()
  const tabs = TABS.filter((x) => !ADMIN_TABS.includes(x) || can('members.manage'))
  const current = tabs.find((x) => x === tab)
  const bar = useRef<HTMLElement>(null)
  // On a phone the tabs scroll sideways: keep the chosen one in sight.
  useEffect(() => { bar.current?.querySelector('[aria-current=page]')?.scrollIntoView({ inline: 'center', block: 'nearest' }) }, [current])
  if (!current) return <Navigate to="/settings/profile" replace />
  return (
    <>
      <PageHeader title={t('nav.settings')} sub={t('set.intro')} />
      <div className="grid items-start gap-5 lg:grid-cols-[210px_1fr]">
        <nav ref={bar} aria-label={t('nav.settings')} className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:px-0">
          {tabs.map((x) => <NavLink key={x} to={`/settings/${x}`} className={({ isActive }) => `flex min-h-[44px] items-center whitespace-nowrap rounded-xl px-4 font-semibold ${isActive ? 'bg-brand-tint text-brand' : 'text-soft hover:bg-sunk'}`}>{t(`set.${x}`)}</NavLink>)}
        </nav>
        <section className="card min-w-0">
          <div className="border-b border-line p-5"><h2 className="text-lg font-bold">{t(`set.${current}`)}</h2><p className="text-soft">{t(`set.${current}.help`)}</p>{!can('settings.write') && <p className="mt-2"><Tag tone="gold">{t('set.adminOnly')}</Tag></p>}</div>
          {current === 'profile' ? <ProfileForm /> : current === 'audit' ? <Audit /> : current === 'trash' ? <Trash /> : current === 'feePlans' ? <FeePlans /> : <ListEditor key={current} name={current} />}
        </section>
      </div>
    </>
  )
}

const EMPTY_PROFILE: Profile = { nameBn: '', nameEn: '', addressBn: '', phone: '', email: '', established: '', registrationNo: '', logo: '', signature: '', feeFundId: '' }
function ProfileForm() {
  const { source, can } = useSession()
  const { t } = useUi()
  const toast = useToast()
  const { rows, error } = useRows('settings')
  const [pictures, setPictures] = useState<Partial<Pick<Profile, 'logo' | 'signature'>>>({})
  if (error) return <Empty title={t('err.load')} />
  if (!rows) return <Loading />
  const off = !can('settings.write')
  const fields: FieldSpec[] = [
    { name: 'nameBn', label: 'f.nameBn', full: true }, { name: 'nameEn', label: 'f.nameEn', full: true }, { name: 'addressBn', label: 'f.addressBn', full: true },
    { name: 'phone', label: 'f.phone', type: 'tel' }, { name: 'email', label: 'f.email', type: 'email' }, { name: 'established', label: 'f.established' }, { name: 'registrationNo', label: 'f.registrationNo' },
  ]
  const { id: _id, ...profile } = rows[0] ?? { ...EMPTY_PROFILE, id: '' }
  if (off) return <dl className="grid gap-4 p-5 sm:grid-cols-2">{fields.map((f) => <div key={f.name}><dt className="text-sm text-soft">{t(f.label)}</dt><dd className="font-semibold">{profile[f.name as keyof Profile] || '-'}</dd></div>)}</dl>
  return <div className="p-5"><RecordForm collection="settings" fields={fields} initial={profile} onSave={async (data) => { await source.save('settings', 'profile', { ...data, ...pictures }, data.nameBn); toast(t('ui.saved')) }}>
    <div className="mb-6 grid gap-5 sm:grid-cols-2">
      <PictureField label="f.logo" value={pictures.logo ?? profile.logo} size={[360, 360, 50_000]} onPick={(logo) => setPictures((p) => ({ ...p, logo }))} />
      <PictureField label="f.signature" value={pictures.signature ?? profile.signature} size={[480, 200, 30_000]} onPick={(signature) => setPictures((p) => ({ ...p, signature }))} />
    </div>
  </RecordForm></div>
}

/** A small picture printed on ID cards. It is saved with the form. */
function PictureField({ label, value, size, onPick }: { label: Key; value: string; size: [number, number, number]; onPick: (data: string) => void }) {
  const { t } = useUi()
  const [failed, setFailed] = useState(false)
  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    await pictureData(file, ...size).then((data) => { onPick(data); setFailed(false) }, () => setFailed(true))
  }
  return (
    <div>
      <p className="mb-1 text-sm font-semibold">{t(label)}</p>
      <div className="flex items-center gap-3">
        <span className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white text-[#7b8a83]">{value ? <img src={value} alt={t(label)} className="h-20 w-28 object-contain p-1" /> : <ImageIcon aria-hidden />}</span>
        <div className="flex flex-col items-start gap-1">
          <label className="btn-quiet cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand">{t(value ? 'stu.photoChange' : 'stu.photoAdd')}<input type="file" accept="image/*" className="sr-only" aria-label={t(label)} onChange={choose} /></label>
          {value && <button type="button" className="btn min-h-[36px] px-2 text-sm text-soft hover:text-bad" onClick={() => onPick('')}>{t('stu.photoRemove')}</button>}
        </div>
      </div>
      {failed && <p role="alert" className="mt-1 text-sm font-medium text-bad">{t('err.image')}</p>}
    </div>
  )
}

type ListSpec<C extends ListName> = {
  blank: Collections[C]
  fields: (editing: boolean) => FieldSpec[]
  sort: (a: Collections[C], b: Collections[C]) => number
  line: (row: Collections[C]) => ReactNode
}
const active: FieldSpec = { name: 'active', label: 'f.active', type: 'check' }

function useSpecs(): { [C in ListName]: ListSpec<C> } {
  const { t, d, date } = useUi()
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'bn')
  return {
    sessions: { blank: { name: '', startsOn: '', endsOn: '', active: true }, sort: (a, b) => b.startsOn.localeCompare(a.startsOn), line: (r) => `${date(r.startsOn)} – ${date(r.endsOn)}`,
      fields: () => [{ name: 'name', label: 'f.name', full: true }, { name: 'startsOn', label: 'f.startsOn', type: 'date' }, { name: 'endsOn', label: 'f.endsOn', type: 'date' }, active] },
    classes: { blank: { name: '', department: '', order: 1, active: true }, sort: (a, b) => a.order - b.order || byName(a, b), line: (r) => `${r.department} · ${t('f.order')} ${d(r.order)}`,
      fields: () => [{ name: 'name', label: 'f.name', full: true }, { name: 'department', label: 'f.department' }, { name: 'order', label: 'f.order', type: 'number' }, active] },
    funds: { blank: { name: '', restricted: false, active: true }, sort: (a, b) => Number(a.restricted) - Number(b.restricted) || byName(a, b), line: (r) => r.restricted && <Tag tone="gold">{t('f.restricted.tag')}</Tag>,
      fields: () => [{ name: 'name', label: 'f.name', full: true }, { name: 'restricted', label: 'f.restricted', type: 'check' }, active] },
    expenseCategories: { blank: { name: '', active: true }, sort: byName, line: () => null, fields: () => [{ name: 'name', label: 'f.name', full: true }, active] },
    members: { blank: { email: '', name: '', role: 'office', active: true }, sort: byName, line: (r) => <>{t(`role.${r.role}`)} · <span className="break-all">{r.email}</span></>,
      fields: (editing) => [{ name: 'name', label: 'f.name', full: true }, { name: 'email', label: 'f.googleEmail', type: 'email', full: true, disabled: editing }, { name: 'role', label: 'f.role', type: 'select', full: true, options: ROLES.map((r) => ({ value: r, label: t(`role.${r}`), help: t(`role.${r}.help`) })) }, active] },
  }
}

function ListEditor<C extends ListName>({ name }: { name: C }) {
  const { t } = useUi()
  const { source, can, account } = useSession()
  const toast = useToast()
  const spec = useSpecs()[name] as unknown as ListSpec<C>
  const { rows, error } = useRows(name)
  const trashed = useRows(name, 'trash').rows
  const [deleting, setDeleting] = useState<WithId<Collections[C]> | null>(null)
  const [open, setOpen] = useState<{ row: WithId<Collections[C]> | null } | null>(null)
  const write = can(name === 'members' ? 'members.manage' : 'settings.write')
  if (error) return <Empty title={t('err.load')} />
  if (!rows) return <Loading />
  const sorted = [...rows].sort((a, b) => Number(b.active) - Number(a.active) || spec.sort(a, b))
  const { id: _id, ...initial } = (open?.row ?? { ...spec.blank, id: '' }) as WithId<Collections[C]>

  const save = async (data: Collections[C]) => {
    const id = open?.row?.id ?? (name === 'members' ? (data as Collections['members']).email : null)
    await source.save(name, id, data, data.name)
    setOpen(null)
    toast(t('ui.saved'))
  }
  const check = (data: Collections[C]): Record<string, Key> | null => {
    if (name !== 'members' || open?.row) return null
    const taken = (list: { id: string }[] | null) => list?.some((r) => r.id === (data as Collections['members']).email)
    return taken(rows) ? { email: 'err.duplicate' } : taken(trashed) ? { email: 'err.inTrash' } : null
  }

  return (
    <>
      {name === 'funds' && <FeeFund funds={sorted as unknown as WithId<Fund>[]} />}
      {sorted.length ? (
        <ul className="divide-y divide-line">
          {sorted.map((r) => {
            const self = name === 'members' && r.id === account.email
            return (
              <li key={r.id} className="flex min-h-[64px] items-center gap-3 px-5 py-2.5">
                <div className="min-w-0 flex-1"><p className={`font-semibold ${r.active ? '' : 'text-soft'}`}>{r.name}</p><div className="text-sm text-soft">{spec.line(r)}</div></div>
                {self && <Tag tone="brand">{t('set.you')}</Tag>}{!r.active && <Tag>{t('ui.inactive')}</Tag>}
                {write && !self && <button type="button" className="btn-icon" aria-label={`${t('ui.edit')}: ${r.name}`} onClick={() => setOpen({ row: r })}><Pencil size={18} /></button>}
                {can('records.delete') && !self && <button type="button" className="btn-icon -ml-2 hover:text-bad" aria-label={`${t('ui.delete')}: ${r.name}`} onClick={() => setDeleting(r)}><Trash2 size={18} /></button>}
              </li>
            )
          })}
        </ul>
      ) : <Empty title={t('ui.none')} />}
      {write && <div className="border-t border-line p-4"><button type="button" className="btn-quiet w-full sm:w-auto" onClick={() => setOpen({ row: null })}><Plus size={19} aria-hidden />{t('ui.add')}</button></div>}
      {deleting && <DeleteDialog target={{ collection: name, id: deleting.id, name: deleting.name }} onClose={() => setDeleting(null)} />}
      {open && <Modal title={`${t(`set.${name}`)}: ${t(open.row ? 'ui.edit' : 'ui.add')}`} onClose={() => setOpen(null)}><RecordForm collection={name} fields={spec.fields(!!open.row)} initial={initial as unknown as Collections[C]} onSave={save} onCancel={() => setOpen(null)} check={check} /></Modal>}
    </>
  )
}

/** Which fund holds the fees. It counts for every fee, also those already received. */
function FeeFund({ funds }: { funds: WithId<Fund>[] }) {
  const { t } = useUi()
  const { source, can } = useSession()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const row = useRows('settings').rows?.[0]
  if (!row || !funds.length) return null
  const { id: _id, deletedAt: _d, updatedAt: _u, ...profile } = row
  const choose = async (feeFundId: string) => {
    setBusy(true)
    try {
      await source.save('settings', 'profile', { ...profile, feeFundId }, `${t('set.feeFund')}: ${funds.find((f) => f.id === feeFundId)?.name ?? '-'}`)
      toast(t('ui.saved'))
    } catch (err) {
      toast(t(saveError(err)), 'bad')
    } finally {
      setBusy(false)
    }
  }
  const chosen = funds.some((f) => f.id === profile.feeFundId) ? profile.feeFundId : ''
  return <div className="border-b border-line p-5"><Field label={t('set.feeFund')} hint={t('set.feeFund.help')}>{(p) => <select {...p} className="input sm:max-w-xs" disabled={busy || !can('settings.write')} value={chosen} onChange={(e) => choose(e.target.value)}>{!chosen && <option value="">{t('err.pick')}</option>}{funds.filter((f) => f.active || f.id === chosen).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>}</Field></div>
}

const AUDIT_TONES = { create: 'brand', update: 'gold', delete: 'bad', restore: 'brand', cancel: 'bad' } as const
function Audit() {
  const { source } = useSession()
  const { t, lang } = useUi()
  const [state, setState] = useState<{ rows: WithId<AuditEntry>[] | null; failed: boolean }>({ rows: null, failed: false })
  useEffect(() => {
    let live = true
    source.recentAudit(100).then((rows) => live && setState({ rows, failed: false }), () => live && setState({ rows: null, failed: true }))
    return () => { live = false }
  }, [source])
  if (state.failed) return <Empty title={t('err.load')} />
  if (!state.rows) return <Loading />
  if (!state.rows.length) return <Empty title={t('set.audit.empty')} />
  const when = new Intl.DateTimeFormat(lang === 'bn' ? 'bn-BD' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' })
  const place = (target: string) => { const c = target.split('/')[0]!; const k = `set.${c === 'settings' ? 'profile' : c}`; return isKey(k) ? t(k) : c }
  return <ul className="divide-y divide-line">{state.rows.map((a) => <li key={a.id} className="px-5 py-3"><p><Tag tone={AUDIT_TONES[a.action]}>{t(`audit.${a.action}`)}</Tag> <b className="ml-1">{place(a.target)}</b>: {a.summary}</p><p className="mt-1 break-all text-sm text-soft">{a.by}{a.at && ` · ${when.format(a.at)}`}</p></li>)}</ul>
}
