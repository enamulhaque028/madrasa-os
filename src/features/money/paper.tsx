import type { ReactNode } from 'react'
import { Facts, Head } from '@/features/fees/paper'
import type { Entry, Profile, WithId } from '@/domain/schemas'
import { inWords } from '@/domain/words'
import { isKey, useUi, type Key } from '@/ui/i18n'

/** What an entry was for: its category, type of income or, for a donation, its fund. */
export function useWhat() {
  const { t } = useUi()
  return (e: Entry) => { const type = `led.type.${e.categoryId}`; return e.kind === 'expense' ? e.category : e.kind === 'income' && isKey(type) ? t(type) : t('led.donation') }
}
export const TITLES = { donation: 'led.receipt.donation', income: 'led.receipt.income', expense: 'led.receipt.expense' } as const satisfies Record<Entry['kind'], Key>

/** A receipt for money received, or a voucher for money spent. */
export function EntryPaper({ entry: e, profile, copy, sample }: { entry: WithId<Entry>; profile?: Profile; copy?: Key; sample: boolean }) {
  const { t, d, taka, date, lang } = useUi()
  const what = useWhat()
  const spent = e.kind === 'expense'
  const line = 'border-t border-[#14261f] px-3 pt-1'
  return (
    <article className="relative flex min-h-full flex-col overflow-hidden rounded-xl border-2 border-[#0d6b4e] bg-white p-5 text-[14px] leading-normal text-[#14261f]">
      <Head profile={profile} title={t(TITLES[e.kind])} />
      <Facts rows={[[spent ? 'led.voucherNo' : 'fee.receiptNo', d(e.id)], ['fee.date', date(e.on)], [spent ? 'led.paidTo' : e.kind === 'donation' ? 'led.donor' : 'led.from', e.name || (e.kind === 'donation' ? t('led.anonymous') : '')], ['fee.method', `${t(`fee.${e.method}`)}${e.reference ? ` (${e.reference})` : ''}`]]} />
      <table className="w-full border border-[#d8e2db]">
        <thead className="bg-[#def0e7]"><tr><th className="px-3 py-1 text-left">{t('fee.item')}</th><th className="px-3 py-1 text-left">{t('led.fund')}</th><th className="px-3 py-1 text-right">{t('fee.amount')}</th></tr></thead>
        <tbody><tr className="border-t border-[#d8e2db]"><td className="break-words px-3 py-2 align-top">{what(e)}{e.note && <span className="block text-[#54685f]">{e.note}</span>}</td><td className="px-3 py-2 align-top">{e.fundName}</td><td className="whitespace-nowrap px-3 py-2 text-right align-top text-base font-bold leading-[21px]">{taka(e.amount)}</td></tr></tbody>
      </table>
      <p className="mt-2"><span className="text-[#54685f]">{t('fee.words')}: </span><b>{inWords(e.amount, lang)} {t('fee.taka')}</b></p>
      {e.kind === 'donation' && <p className="mt-3 text-center font-title text-[15px] font-bold text-[#0d6b4e]">{t('led.dua')}</p>}
      <footer className="mt-auto flex items-end justify-between gap-3 pt-12 text-[13px]">
        <span className={line}>{t(spent ? 'led.sign.taker' : 'fee.giver')}</span>
        {spent ? <span className={line}>{t('led.sign.approver')}</span> : <span className="pb-0.5 text-center text-[12px] text-[#54685f]">{copy && t(copy)}</span>}
        <span className="text-center"><span className="block text-[12px]">{e.byName}</span><span className={`block ${line}`}>{t(spent ? 'led.sign.payer' : 'fee.signature')}</span></span>
      </footer>
      {sample && <p className="mt-1.5 text-center text-[12px] font-semibold text-[#b42d28]">{t(spent ? 'led.sampleVoucher' : 'fee.sample')}</p>}
      {e.cancelledOn && <div className="pointer-events-none absolute inset-0 grid place-items-center"><span className="-rotate-12 rounded-xl border-4 border-[#b42d28] bg-white/80 px-8 py-1 text-center text-4xl font-bold text-[#b42d28]">{t('fee.cancelled')}</span></div>}
    </article>
  )
}

/** Half an A4 page each: a receipt for the giver and the office; a voucher only for the office. */
export const EntrySheet = (p: { entry: WithId<Entry>; profile?: Profile; sample: boolean }) => (
  <div className="half-page">{(p.entry.kind === 'expense' ? [undefined] : (['led.copyGiver', 'fee.copyOffice'] as const)).map((copy) => <div key={copy ?? ''}><EntryPaper {...p} copy={copy} /></div>)}</div>
)

export type Block = { title: string; cols: string[]; rows: ReactNode[][]; total?: ReactNode[]; wide?: boolean }
/** Several small tables under the madrasa's heading. */
export function ReportPaper({ profile, title, sub, facts, blocks }: { profile?: Profile; title: string; sub: string; facts: [string, string][]; blocks: Block[] }) {
  const cell = (i: number) => `px-2 py-1 ${i ? 'whitespace-nowrap text-right' : ''}`
  const shown = blocks.filter((b) => b.rows.length)
  // Small tables go in two columns, so that a short one leaves no gap.
  const small = shown.filter((b) => !b.wide)
  const table = (b: Block) => (
    <table key={b.title} className={`w-full border border-[#d8e2db] ${b.wide ? '' : 'break-inside-avoid'}`}>
      <thead className="bg-[#def0e7]"><tr>{[b.title, ...b.cols].map((c, i) => <th key={i} className={`${cell(i)} ${i ? '' : 'text-left'}`}>{c}</th>)}</tr></thead>
      <tbody>
        {b.rows.map((r, n) => <tr key={n} className="break-inside-avoid border-t border-[#d8e2db]">{r.map((v, i) => <td key={i} className={cell(i)}>{v}</td>)}</tr>)}
        {b.total && <tr className="border-t-2 border-[#0d6b4e] font-bold">{b.total.map((v, i) => <td key={i} className={cell(i)}>{v}</td>)}</tr>}
      </tbody>
    </table>
  )
  return (
    <div className="bg-white px-[.5mm] text-[12.5px] leading-normal text-[#14261f]">
      <Head profile={profile} title={title} />
      <p className="py-2 text-[#54685f]">{sub}</p>
      <dl className="mb-4 grid grid-cols-3 gap-3">{facts.map(([k, v]) => <div key={k} className="rounded-lg border border-[#d8e2db] px-3 py-2"><dt className="text-[#54685f]">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>)}</dl>
      <div className="space-y-4">
        {shown.filter((b) => b.wide).slice(0, 1).map(table)}
        <div className="grid grid-cols-2 items-start gap-4">{[0, 1].map((side) => <div key={side} className="space-y-4">{small.filter((_, i) => (i > 3 ? 1 : i % 2) === side).map(table)}</div>)}</div>
        {shown.filter((b) => b.wide).slice(1).map(table)}
      </div>
    </div>
  )
}
