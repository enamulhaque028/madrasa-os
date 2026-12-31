import { Fragment, useState, type FormEvent, type ReactNode } from 'react'
import { SCHEMAS, type CollectionName, type Collections } from '@/domain/schemas'
import { toEnDigits } from '@/domain/format'
import { Field } from '@/ui/components'
import { saveError } from '@/ui/saveError'
import { isKey, useUi, type Key } from '@/ui/i18n'

export type FieldSpec = { name: string; label: Key; type?: 'text' | 'tel' | 'email' | 'date' | 'number' | 'check' | 'select'; options?: { value: string; label: string; help?: string }[]; disabled?: boolean; full?: boolean
  /** Heading shown above this field. */
  section?: Key
  required?: boolean
  /** For a tick that stores text, such as the date it was ticked; unticked stores ''. */
  tickValue?: string }
type Values = Record<string, unknown>

/** Draws a form from field specs and validates it with the record's own schema. */
export function RecordForm<C extends CollectionName>({ collection, fields, initial, onSave, onCancel, check, derive, after, children }: {
  collection: C; fields: FieldSpec[]; initial: Collections[C]; onSave: (data: Collections[C]) => Promise<void>; onCancel?: () => void
  check?: (data: Collections[C]) => Record<string, Key> | null
  /** Other values to fill in when a field changes. */
  derive?: (field: string, values: Values) => Values
  /** Shown below the fields, depending on what is typed. */
  after?: (values: Collections[C]) => ReactNode
  children?: ReactNode
}) {
  const { t, date } = useUi()
  const [values, setValues] = useState<Values>({ ...initial })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<Key | null>(null)
  const [busy, setBusy] = useState(false)
  const say = (m: string | undefined) => (m && isKey(m) ? t(m) : m)

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (busy) return
    const form = e.currentTarget
    const raw = { ...values }
    for (const f of fields) if (f.type === 'number') { const s = toEnDigits(String(raw[f.name] ?? '')).trim(); raw[f.name] = s === '' ? NaN : Number(s) }
    const parsed = SCHEMAS[collection].safeParse(raw)
    let found: Record<string, string> = {}
    if (!parsed.success) for (const i of parsed.error.issues) found[String(i.path[0])] ??= i.message
    else found = check?.(parsed.data as Collections[C]) ?? {}
    setErrors(found)
    setFailure(null)
    const first = fields.find((f) => found[f.name])
    if (first) return void (form.elements.namedItem(first.name) as HTMLElement | null)?.focus()
    if (!parsed.success) return setFailure('err.save')
    setBusy(true)
    try {
      await onSave(parsed.data as Collections[C])
    } catch (err) {
      setFailure(saveError(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      {children}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => {
          const set = (v: unknown) => setValues((old) => { const now = { ...old, [f.name]: v }; return { ...now, ...derive?.(f.name, now) } })
          const heading = f.section && <h2 className="mt-2 border-b border-line pb-2 text-lg font-bold first:mt-0 sm:col-span-2">{t(f.section)}</h2>
          if (f.type === 'check') return <Fragment key={f.name}>{heading}<label className="flex min-h-[44px] cursor-pointer items-center gap-3 sm:col-span-2"><input type="checkbox" name={f.name} disabled={f.disabled} className="h-5 w-5 accent-[rgb(var(--brand))]" checked={!!values[f.name]} onChange={(e) => set(f.tickValue === undefined ? e.target.checked : e.target.checked ? f.tickValue : '')} />{t(f.label)}</label></Fragment>
          // Browsers show dates in the computer's own order, often month first, so the date is also written out below.
          const picked = f.options?.find((o) => o.value === values[f.name])
          return (
            <Fragment key={f.name}>{heading}<div className={f.full ? 'sm:col-span-2' : ''}>
              <Field label={t(f.label) + (f.required ? ' *' : '')} error={say(errors[f.name])} hint={picked?.help ?? (f.type === 'date' && values[f.name] ? date(String(values[f.name])) : undefined)}>
                {(p) => f.options
                  ? <select {...p} name={f.name} disabled={f.disabled} className="input" value={String(values[f.name] ?? '')} onChange={(e) => set(e.target.value)}>{f.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
                  : <input {...p} name={f.name} disabled={f.disabled} className="input" type={f.type === 'number' ? 'text' : (f.type ?? 'text')} inputMode={f.type === 'number' ? 'numeric' : undefined} value={String(values[f.name] ?? '')} onChange={(e) => set(e.target.value)} />}
              </Field>
            </div></Fragment>
          )
        })}
      </div>
      {after?.(values as Collections[C])}
      {failure && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(failure)}</p>}
      <div className="mt-6 flex justify-end gap-2">{onCancel && <button type="button" className="btn-quiet" onClick={onCancel}>{t('ui.cancel')}</button>}<button type="submit" className="btn-main min-w-[120px]" disabled={busy}>{t(busy ? 'ui.saving' : 'ui.save')}</button></div>
    </form>
  )
}
