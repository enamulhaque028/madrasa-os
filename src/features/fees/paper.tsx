import type { ReactNode } from 'react'
import { groupLines, inOrder, left } from '@/domain/fees'
import { todayInDhaka } from '@/domain/format'
import type { FeeAccount, Payment, Profile, Student, WithId } from '@/domain/schemas'
import { inWords } from '@/domain/words'
import { useUi, type Key } from '@/ui/i18n'

// Printed things: fixed colours, the same in the dark theme.
// The madrasa's details are handed in: loading them here would be too late for the printer.

export function Head({ profile, title, small }: { profile?: Profile; title: string; small?: boolean }) {
  const { t, phone, lang } = useUi()
  return (
    <header className="flex items-center gap-3 border-b-2 border-[#c9962f] pb-2.5">
      {profile?.logo && <img src={profile.logo} alt="" className={`shrink-0 object-contain ${small ? 'h-10 w-10' : 'h-14 w-14'}`} />}
      <div className="min-w-0 flex-1">
        <p className={`font-title font-bold leading-snug text-[#0d6b4e] ${small ? 'text-[15px]' : 'text-xl'}`}>{(lang === 'en' && profile?.nameEn) || profile?.nameBn || t('app.name')}</p>
        <p className={small ? 'text-[11px] leading-snug' : 'text-[13px]'}>{[profile?.addressBn, profile?.phone && phone(profile.phone)].filter(Boolean).join(' · ')}</p>
      </div>
      <p className={`shrink-0 rounded-full bg-[#0d6b4e] font-semibold text-white ${small ? 'px-2.5 py-0.5 text-[11px]' : 'px-4 py-1 text-sm'}`}>{title}</p>
    </header>
  )
}

export const Facts = ({ rows }: { rows: [Key, ReactNode][] }) => {
  const { t } = useUi()
  return <dl className="grid grid-cols-2 gap-x-6 gap-y-0.5 py-2.5">{rows.map(([k, v]) => <div key={k} className="min-w-0 break-words"><dt className="inline text-[#54685f]">{t(k)}: </dt><dd className="inline font-semibold">{v || '-'}</dd></div>)}</dl>
}

const Lines = ({ lines, total }: { lines: { name: string; months: string[]; amount: number }[]; total: number }) => {
  const { t, n, taka, months } = useUi()
  return (
    <table className="w-full border border-[#d8e2db]">
      <thead className="bg-[#def0e7]"><tr><th className="px-3 py-1 text-left">{t('fee.item')}</th><th className="px-3 py-1 text-right">{t('fee.amount')}</th></tr></thead>
      <tbody>{lines.map((l, i) => <tr key={i} className="border-t border-[#d8e2db]"><td className="px-3 py-1">{l.name}{l.months.length > 0 && <span className="text-[#54685f]"> ({months(l.months)})</span>}</td><td className="px-3 py-1 text-right align-top">{n(l.amount)}</td></tr>)}</tbody>
      <tfoot><tr className="border-t-2 border-[#0d6b4e] font-bold"><td className="px-3 py-1">{t('fee.total')}</td><td className="px-3 py-1 text-right">{taka(total)}</td></tr></tfoot>
    </table>
  )
}

export function ReceiptPaper({ payment: p, profile, copy, sample }: { payment: WithId<Payment>; profile?: Profile; copy?: Key; sample: boolean }) {
  const { t, d, taka, date, lang } = useUi()
  return (
    <article className="relative flex min-h-full flex-col overflow-hidden rounded-xl border-2 border-[#0d6b4e] bg-white p-5 text-[14px] leading-normal text-[#14261f]">
      <Head profile={profile} title={t('fee.receiptTitle')} />
      <Facts rows={[['fee.receiptNo', d(p.id)], ['fee.date', date(p.paidOn)], ['f.name', p.name], ['stu.id', d(p.studentId)], ['stu.class', `${p.className} · ${t('stu.roll')} ${d(p.roll)}`], ['fee.method', `${t(`fee.${p.method}`)}${p.reference ? ` (${p.reference})` : ''}`]]} />
      <Lines lines={groupLines(p.lines)} total={p.amount} />
      <p className="mt-2"><span className="text-[#54685f]">{t('fee.words')}: </span><b>{inWords(p.amount, lang)} {t('fee.taka')}</b></p>
      {p.dueAfter > 0 && <p><span className="text-[#54685f]">{t('fee.dueAfter')}: </span><b>{taka(p.dueAfter)}</b></p>}
      <footer className="mt-auto flex items-end justify-between gap-4 pt-12 text-[13px]">
        <span className="border-t border-[#14261f] px-3 pt-1">{t('fee.giver')}</span>
        <span className="pb-0.5 text-center text-[12px] text-[#54685f]">{copy && t(copy)}{sample && <span className="block font-semibold text-[#b42d28]">{t('fee.sample')}</span>}</span>
        <span className="text-center"><span className="block text-[12px]">{p.byName}</span><span className="block border-t border-[#14261f] px-3 pt-1">{t('fee.signature')}</span></span>
      </footer>
      {p.cancelledOn && <div className="pointer-events-none absolute inset-0 grid place-items-center"><span className="-rotate-12 rounded-xl border-4 border-[#b42d28] bg-white/80 px-8 py-1 text-center text-4xl font-bold text-[#b42d28]">{t('fee.cancelled')}</span></div>}
    </article>
  )
}

/** One A4 page: a copy for the office and one for the guardian, to cut along the middle. */
export const ReceiptSheet = (p: { payment: WithId<Payment>; profile?: Profile; sample: boolean }) => (
  <div className="half-page">{(['fee.copyGuardian', 'fee.copyOffice'] as const).map((copy) => <div key={copy}><ReceiptPaper {...p} copy={copy} /></div>)}</div>
)

export type Due = { student: WithId<Student>; className: string; account: FeeAccount }
const owed = (a: FeeAccount) => groupLines(inOrder(a.charges).filter(([, c]) => left(c) > 0).map(([, c]) => ({ ...c, amount: left(c) })))

/** Four slips to a page, to send home. */
export function SlipSheets({ rows, profile }: { rows: Due[]; profile?: Profile }) {
  const { t, d, date } = useUi()
  return Array.from({ length: Math.ceil(rows.length / 4) }, (_, p) => (
    <div key={p} className="slip-page">
      {rows.slice(p * 4, p * 4 + 4).map(({ student: s, className, account }) => (
        <article key={s.id} className="flex flex-col p-[7mm] text-[12px] leading-normal text-[#14261f]">
          <Head profile={profile} title={t('fee.slipTitle')} small />
          <Facts rows={[['f.name', s.nameBn], ['stu.id', d(s.id)], ['stu.class', `${className} · ${t('stu.roll')} ${d(s.roll)}`], ['fee.date', date(todayInDhaka())]]} />
          <Lines lines={owed(account)} total={account.due} />
          <p className="mt-auto pt-3 text-[11px] text-[#54685f]">{t('fee.slipHelp')}</p>
        </article>
      ))}
    </div>
  ))
}

export type Col = { title: string; right?: boolean }
/** A plain list on as many A4 pages as it needs. The titles repeat on every page. */
export function ListPaper({ profile, title, sub, cols, rows, total }: { profile?: Profile; title: string; sub?: string; cols: Col[]; rows: ReactNode[][]; total: string }) {
  const { t, date } = useUi()
  return (
    <div className="bg-white px-[.5mm] text-[12.5px] leading-normal text-[#14261f]">
      <Head profile={profile} title={title} />
      <p className="flex justify-between py-2 text-[#54685f]"><span>{sub}</span><span>{date(todayInDhaka())}</span></p>
      <table className="w-full border border-[#d8e2db]">
        <thead className="bg-[#def0e7]"><tr>{cols.map((c) => <th key={c.title} className={`px-2 py-1.5 ${c.right ? 'text-right' : 'text-left'}`}>{c.title}</th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => <tr key={i} className="break-inside-avoid border-t border-[#d8e2db]">{r.map((v, c) => <td key={c} className={`px-2 py-1 align-top ${cols[c]?.right ? 'text-right' : ''}`}>{v}</td>)}</tr>)}
          <tr className="border-t-2 border-[#0d6b4e] font-bold"><td colSpan={cols.length - 1} className="px-2 py-1.5">{t('fee.total')}</td><td className="px-2 py-1.5 text-right">{total}</td></tr>
        </tbody>
      </table>
    </div>
  )
}
