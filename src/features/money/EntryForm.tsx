import { useState, type FormEvent } from 'react'
import { UserRound, X } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { parseTaka, searchKey, todayInDhaka } from '@/domain/format'
import { INCOME_TYPES, MAX_ENTRY, donorSchema, type Donor, type Entry, type EntryKind, type Payment, type WithId } from '@/domain/schemas'
import { MethodPicker } from '@/features/fees/MethodPicker'
import { Field, Modal } from '@/ui/components'
import { isKey, useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'
import { useBalances } from './useMoney'

type Errors = Partial<Record<'name' | 'phone' | 'category' | 'fund' | 'amount' | 'on', Key>>

/** Takes a donation or other income, or writes an expense. */
export function EntryForm({ kind, donor: given, onClose, onSaved }: { kind: EntryKind; donor?: WithId<Donor>; onClose: () => void; onSaved: (e: WithId<Entry>) => void }) {
  const { t, d, taka, date, phone: phoneText } = useUi()
  const { source, member, account } = useSession()
  const donors = useRows('donors').rows ?? []
  const funds = (useRows('funds').rows ?? []).filter((f) => f.active).sort((a, b) => Number(a.restricted) - Number(b.restricted) || a.name.localeCompare(b.name, 'bn'))
  const categories = (useRows('expenseCategories').rows ?? []).filter((c) => c.active).sort((a, b) => a.name.localeCompare(b.name, 'bn'))
  const balances = useBalances()
  const [donor, setDonor] = useState<WithId<Donor> | null>(given ?? null)
  const [anonymous, setAnonymous] = useState(false)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [fundId, setFundId] = useState('')
  const [typed, setTyped] = useState('')
  const [method, setMethod] = useState<Payment['method']>('cash')
  const [reference, setReference] = useState('')
  const [on, setOn] = useState(todayInDhaka())
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<Errors>({})
  const [failure, setFailure] = useState<Key | null>(null)
  const [busy, setBusy] = useState(false)

  const donation = kind === 'donation', spent = kind === 'expense'
  const key = searchKey(name)
  const found = donation && !donor && !anonymous && key.length > 1 ? donors.filter((x) => searchKey(`${x.name} ${x.phone}`).includes(key)).slice(0, 4) : []
  // The same name without another phone number is the same person.
  const same = donors.filter((x) => searchKey(x.name) === key)
  const known = donor ?? (donation && !anonymous && key && !phone.trim() && same.length === 1 ? same[0]! : null)
  const amount = parseTaka(typed)
  const held = spent ? balances.rows?.find((b) => b.fund.id === fundId)?.amount : undefined

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const wrong: Errors = {}
    let newDonor: Donor | undefined
    if (donation && !anonymous && !known) {
      const parsed = donorSchema.safeParse({ name, phone, address: '', note: '' })
      if (parsed.success) newDonor = parsed.data
      else for (const i of parsed.error.issues) if (isKey(i.message)) wrong[i.path[0] as 'name' | 'phone'] ??= i.message
    }
    if (!donation && !categoryId) wrong.category = 'err.pick'
    if (!amount) wrong.amount = 'fee.badAmount'
    else if (amount > MAX_ENTRY) wrong.amount = 'led.tooBig'
    if (!funds.some((f) => f.id === fundId)) wrong.fund = 'err.pick'
    if (!on) wrong.on = 'err.date'
    else if (on > todayInDhaka()) wrong.on = 'led.future'
    setErrors(wrong)
    setFailure(null)
    const first = (['name', 'phone', 'category', 'amount', 'fund', 'on'] as const).find((k) => wrong[k])
    if (first) return void (form.elements.namedItem(first) as HTMLElement | null)?.focus()
    setBusy(true)
    try {
      onSaved(await source.recordMoney({
        kind, amount: amount!, method, on, categoryId: donation ? '' : categoryId, category: spent ? categories.find((c) => c.id === categoryId)!.name : '',
        fundId, fundName: funds.find((f) => f.id === fundId)!.name, donorId: known?.id ?? '', name: donation ? (anonymous ? '' : (known?.name ?? newDonor!.name)) : name.trim(),
        note: note.trim(), reference: method === 'cash' ? '' : reference.trim(), byName: member.name || account.name,
      }, newDonor))
    } catch (err) {
      setFailure(saveError(err))
      setBusy(false)
    }
  }
  /** A corrected field loses its message at once. */
  const fix = (...keys: (keyof Errors)[]) => setErrors((old) => Object.fromEntries(Object.entries(old).filter(([k]) => !keys.includes(k as keyof Errors))))
  const say = (k?: Key) => (k ? t(k) : undefined)
  const choices = spent ? categories.map((c) => [c.id, c.name] as const) : INCOME_TYPES.map((x) => [x, t(`led.type.${x}`)] as const)

  return (
    <Modal title={t(`led.new.${kind}`)} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4">
        {donation && (donor ? (
          <div><p className="mb-1 text-sm font-semibold">{t('led.donor')}</p>
            <div className="flex min-h-[56px] items-center gap-3 rounded-xl border border-brand bg-brand-tint py-1.5 pl-4 pr-1.5"><UserRound className="shrink-0 text-brand" size={20} aria-hidden /><span className="min-w-0 flex-1 break-words font-semibold">{donor.name}{donor.phone && <span className="block text-sm font-normal text-soft">{phoneText(donor.phone)}</span>}</span><button type="button" className="btn-icon shrink-0" aria-label={t('led.otherDonor')} onClick={() => { setDonor(null); setName('') }}><X size={18} /></button></div>
          </div>
        ) : (
          <div>
            {!anonymous && <Field label={t('led.donor')} error={say(errors.name)} hint={!key ? t('led.donorHint') : known ? t('led.donorKnown') : t('led.donorNew')}>{(p) => <input {...p} name="name" className="input" maxLength={80} autoComplete="off" value={name} onChange={(e) => { setName(e.target.value); fix('name') }} />}</Field>}
            {found.length > 0 && <ul aria-label={t('led.donors')} className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line">{found.map((x) => <li key={x.id}><button type="button" className="flex min-h-[48px] w-full items-center gap-3 px-4 py-2 text-left hover:bg-sunk" onClick={() => { setDonor(x); setPhone(''); fix('name', 'phone') }}><UserRound size={18} className="shrink-0 text-soft" aria-hidden /><span className="min-w-0 flex-1 break-words font-medium">{x.name}</span><span className="text-sm text-soft">{x.phone ? phoneText(x.phone) : x.address}</span></button></li>)}</ul>}
            {!anonymous && key && <div className="mt-3"><Field label={t('led.phone')} error={say(errors.phone)}>{(p) => <input {...p} name="phone" type="tel" className="input" autoComplete="off" value={phone} onChange={(e) => { setPhone(e.target.value); fix('phone') }} />}</Field></div>}
            <label className="mt-1 flex min-h-[44px] cursor-pointer items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--brand))]" checked={anonymous} onChange={(e) => { setAnonymous(e.target.checked); fix('name', 'phone') }} />{t('led.noName')}</label>
          </div>
        ))}
        {!donation && <Field label={t(spent ? 'led.category' : 'led.type')} error={say(errors.category)} hint={categoryId === 'opening' ? t('led.openingHelp') : spent && !categories.length ? t('led.noCategories') : undefined}>{(p) => <select {...p} name="category" className="input" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); fix('category') }}><option value="">{t('err.pick')}</option>{choices.map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select>}</Field>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('led.amount')} error={say(errors.amount)}>{(p) => <input {...p} name="amount" className="input text-lg font-bold" inputMode="numeric" autoComplete="off" value={typed} onChange={(e) => { setTyped(e.target.value); fix('amount') }} />}</Field>
          <Field label={t('led.fund')} error={say(errors.fund)} hint={held !== undefined ? t('led.held').replace('{a}', taka(held)) : !funds.length ? t('led.noFunds') : undefined}>{(p) => <select {...p} name="fund" className="input" value={fundId} onChange={(e) => { setFundId(e.target.value); fix('fund') }}><option value="">{t('err.pick')}</option>{funds.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select>}</Field>
        </div>
        {held !== undefined && !!amount && amount > held && <p role="status" className="rounded-xl bg-gold-tint px-4 py-3 font-medium text-gold-ink">{t('led.overdrawn')}</p>}
        {!donation && <Field label={t(spent ? 'led.paidTo' : 'led.from')}>{(p) => <input {...p} className="input" maxLength={80} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} />}</Field>}
        <MethodPicker method={method} onMethod={setMethod} reference={reference} onReference={setReference} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('fee.date')} error={say(errors.on)} hint={on ? date(on) : undefined}>{(p) => <input {...p} name="on" type="date" className="input" max={todayInDhaka()} value={on} onChange={(e) => { setOn(e.target.value); fix('on') }} />}</Field>
          <Field label={t('led.note')}>{(p) => <input {...p} className="input" maxLength={200} autoComplete="off" value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        </div>
        {failure && <p role="alert" className="rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
        <button type="submit" className="btn-main min-h-[50px] w-full text-base" disabled={busy}>{busy ? t('ui.saving') : t(spent ? 'led.saveOut' : 'led.saveIn').replace('{a}', amount ? taka(amount) : d('৳0'))}</button>
      </form>
    </Modal>
  )
}
