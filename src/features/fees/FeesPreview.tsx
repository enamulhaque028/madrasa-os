import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Printer } from 'lucide-react'
import { todayInDhaka } from '@/domain/format'
import { useRows } from '@/app/session'
import { Field, Modal, PageHeader, Tag } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { due, students } from '@/features/preview/sample'

const METHODS: Key[] = ['fee.cash', 'fee.bkash', 'fee.bank']

export function FeesPreview() {
  const { t, d, n, taka, date } = useUi()
  const [params, setParams] = useSearchParams()
  const classes = useRows('classes').rows ?? []
  const profile = useRows('settings').rows?.[0]
  const s = students.find((x) => x.id === params.get('student')) ?? students[0]!
  const [picked, setPicked] = useState<{ student: string; at: Set<number> }>({ student: '', at: new Set() })
  const at = picked.student === s.id ? picked.at : new Set(s.fees.map((_, i) => i))
  const [method, setMethod] = useState<Key>('fee.cash')
  const [open, setOpen] = useState(false)
  const chosen = s.fees.filter((_, i) => at.has(i))
  const total = chosen.reduce((sum, f) => sum + f.amount, 0)
  const className = classes.find((c) => c.id === s.classId)?.name ?? ''
  const toggle = (i: number) => {
    const next = new Set(at)
    if (!next.delete(i)) next.add(i)
    setPicked({ student: s.id, at: next })
  }

  return (
    <>
      <PageHeader title={t('nav.fees')}><Tag tone="gold">{t('ui.preview')}</Tag></PageHeader>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_340px]">
        <div className="card space-y-6 p-5">
          <Field label={t('fee.pick')}>{(p) => <select {...p} className="input text-base font-semibold" value={s.id} onChange={(e) => setParams({ student: e.target.value }, { replace: true })}>{students.map((x) => <option key={x.id} value={x.id}>{x.name} ({d(x.id)}){due(x) ? `, ${t('stu.due')} ${taka(due(x))}` : ''}</option>)}</select>}</Field>
          {!s.fees.length ? <p className="rounded-xl bg-brand-tint px-4 py-3 font-semibold text-brand">{t('fee.clear')}</p> : (
            <>
              <fieldset><legend className="mb-2 text-sm font-semibold">{t('fee.months')}</legend>
                <div className="grid gap-2 sm:grid-cols-2">{s.fees.map((f, i) => (
                  <label key={f.label} className={`flex min-h-[56px] cursor-pointer items-center gap-3 rounded-xl border px-4 py-2 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${at.has(i) ? 'border-brand bg-brand-tint' : 'border-line hover:bg-sunk'}`}>
                    <input type="checkbox" className="sr-only" checked={at.has(i)} onChange={() => toggle(i)} />
                    <span aria-hidden className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border-2 ${at.has(i) ? 'border-brand bg-brand text-brand-ink' : 'border-soft/50'}`}>{at.has(i) && <Check size={16} strokeWidth={3} />}</span>
                    <span className="flex-1 font-medium leading-snug">{f.label}</span><b>{taka(f.amount)}</b>
                  </label>))}</div>
              </fieldset>
              <fieldset><legend className="mb-2 text-sm font-semibold">{t('fee.method')}</legend>
                <div className="flex gap-2">{METHODS.map((m) => <label key={m} className={`flex min-h-[44px] flex-1 cursor-pointer items-center justify-center rounded-xl border px-3 font-semibold has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${method === m ? 'border-brand bg-brand-tint text-brand' : 'border-line text-soft hover:bg-sunk'}`}><input type="radio" name="method" className="sr-only" checked={method === m} onChange={() => setMethod(m)} />{t(m)}</label>)}</div>
              </fieldset>
            </>
          )}
        </div>
        <aside className="card overflow-hidden lg:sticky lg:top-28">
          <div className="border-b border-line p-5"><p className="font-bold">{s.name}</p><p className="text-sm text-soft">{className} · {t('stu.roll')} {d(s.roll)} · {t(s.residential ? 'stu.residential' : 'stu.day')}</p></div>
          <div className="p-5">
            <p className="text-sm font-semibold text-soft">{t('fee.total')}</p><p aria-live="polite" className="mb-4 text-4xl font-bold">{taka(total)}</p>
            <button type="button" className="btn-main w-full" disabled={!total} onClick={() => setOpen(true)}>{t('fee.receipt')}</button>
            {!total && s.fees.length > 0 && <p className="mt-2 text-sm text-soft">{t('fee.none')}</p>}
          </div>
        </aside>
      </div>
      {open && (
        <Modal title={t('fee.receipt')} onClose={() => setOpen(false)} wide>
          <article className="print-area rounded-xl border-2 border-[#0d6b4e] bg-white p-5 text-[#14261f]">
            <header className="border-b-2 border-[#c9962f] pb-3 text-center"><p className="font-title text-xl font-bold text-[#0d6b4e]">{profile?.nameBn}</p><p className="text-sm">{profile?.addressBn} · {d(profile?.phone ?? '')}</p><p className="mt-2 inline-block rounded-full bg-[#0d6b4e] px-4 py-0.5 text-sm font-semibold text-white">{t('fee.receiptTitle')}</p></header>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 py-3 text-[15px]">
              {([[t('fee.receiptNo'), d('R-000000')], [t('fee.date'), date(todayInDhaka())], [t('f.name'), s.name], [t('stu.id'), d(s.id)], [t('stu.class'), className], [t('fee.method'), t(method)]] as const).map(([k, v]) => <div key={k}><dt className="inline text-[#54685f]">{k}: </dt><dd className="inline font-semibold">{v}</dd></div>)}
            </dl>
            <table className="w-full border border-[#d8e2db] text-[15px]"><thead className="bg-[#def0e7]"><tr><th className="px-3 py-1.5 text-left">{t('fee.item')}</th><th className="px-3 py-1.5 text-right">{t('fee.amount')}</th></tr></thead>
              <tbody>{chosen.map((f) => <tr key={f.label} className="border-t border-[#d8e2db]"><td className="px-3 py-1.5">{f.label}</td><td className="px-3 py-1.5 text-right">{n(f.amount)}</td></tr>)}</tbody>
              <tfoot><tr className="border-t-2 border-[#0d6b4e] font-bold"><td className="px-3 py-1.5">{t('fee.total')}</td><td className="px-3 py-1.5 text-right">{taka(total)}</td></tr></tfoot></table>
            <footer className="mt-12 flex items-end justify-between text-sm"><span className="font-semibold text-[#b42d28]">{t('fee.sample')}</span><span className="border-t border-[#14261f] px-4 pt-1">{t('fee.signature')}</span></footer>
          </article>
          <div className="mt-4 flex justify-end gap-2 print:hidden"><button type="button" className="btn-quiet" onClick={() => setOpen(false)}>{t('ui.close')}</button><button type="button" className="btn-main" onClick={() => window.print()}><Printer size={19} aria-hidden />{t('ui.print')}</button></div>
        </Modal>
      )}
    </>
  )
}
