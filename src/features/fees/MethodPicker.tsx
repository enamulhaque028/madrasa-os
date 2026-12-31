import { PAY_METHODS, type Payment } from '@/domain/schemas'
import { Field } from '@/ui/components'
import { useUi } from '@/ui/i18n'

/** How the money changed hands. Anything but cash can carry a transaction number. */
export function MethodPicker({ method, onMethod, reference, onReference }: { method: Payment['method']; onMethod: (m: Payment['method']) => void; reference: string; onReference: (v: string) => void }) {
  const { t } = useUi()
  return (
    <>
      <fieldset><legend className="mb-2 text-sm font-semibold">{t('fee.method')}</legend>
        <div className="grid grid-cols-2 gap-2">{PAY_METHODS.map((m) => <label key={m} className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border px-3 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${method === m ? 'border-brand bg-brand-tint text-brand' : 'border-line text-soft hover:bg-sunk'}`}><input type="radio" name="method" className="sr-only" checked={method === m} onChange={() => onMethod(m)} />{t(`fee.${m}`)}</label>)}</div>
      </fieldset>
      {method !== 'cash' && <Field label={t('fee.reference')}>{(p) => <input {...p} className="input" maxLength={60} autoComplete="off" value={reference} onChange={(e) => onReference(e.target.value)} />}</Field>}
    </>
  )
}
