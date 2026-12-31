import { describe, expect, it } from 'vitest'
import { createDemoSource } from '@/data/demo'
import { checkAccounts } from '@/domain/fees'
import { banglaText, hijriOf, hijriText } from '@/domain/calendars'
import { latestReceipts, monthTotals } from '@/domain/ledger'
import { newestNotice, noticeNumber, usualShift } from '@/domain/notices'
import type { Notice, WithId } from '@/domain/schemas'

describe('dates on a notice', () => {
  it('gives the Bangla date used in Bangladesh', () => {
    // Fixed days of the 2019 calendar: 8 Falgun, 12 Choitro, 1 Boishakh and 1 Poush.
    expect(['2027-02-21', '2027-03-26', '2027-04-14', '2027-04-13', '2026-12-16', '2026-12-31'].map((d) => banglaText(d, 'bn'))).toEqual(['৮ ফাল্গুন ১৪৩৩', '১২ চৈত্র ১৪৩৩', '১ বৈশাখ ১৪৩৪', '৩০ চৈত্র ১৪৩৩', '১ পৌষ ১৪৩৩', '১৬ পৌষ ১৪৩৩'])
    // Falgun is a day longer in a leap year, so 26 March stays 12 Choitro.
    expect(['2027-03-14', '2028-03-14', '2028-03-15', '2028-03-26'].map((d) => banglaText(d, 'en'))).toEqual(['29 Falgun 1433', '30 Falgun 1434', '1 Choitro 1434', '12 Choitro 1434'])
  })
  it('gives the Hijri date of Bangladesh, a day after Saudi Arabia, and follows a correction', () => {
    expect(['2026-02-19', '2026-03-21', '2026-05-28'].map((d) => hijriText(d, 0, 'en'))).toEqual(['1 Ramadan 1447', '1 Shawwal 1447', '10 Dhul Hijjah 1447'])
    expect(hijriText('2026-03-21', -1, 'bn')).toMatch(/^(২৯|৩০) রমজান ১৪৪৭$/)
    expect(hijriText('2026-03-21', 1, 'bn')).toBe('২ শাওয়াল ১৪৪৭')
  })
})

const notice = (n: Partial<WithId<Notice>>): WithId<Notice> => ({ id: 'n', title: 't', body: 'b', on: '2026-12-20', hijriShift: 0, signedBy: '', state: 'published', number: '', ...n })
it('repeats a moon correction for the rest of that Hijri month only', () => {
  const rows = [notice({ on: '2026-12-15', hijriShift: 1 }), notice({ on: '2026-10-15', hijriShift: -1 })]
  expect(hijriOf('2026-12-15').month).toBe(hijriOf('2026-12-31').month)
  expect(usualShift(rows, '2026-12-31')).toBe(1)
  expect(usualShift(rows, '2027-01-20')).toBe(0)
  expect(usualShift([], '2026-12-31')).toBe(0)
})
it('numbers notices and lists the newest first', () => {
  expect([noticeNumber('26', 7), noticeNumber('27', 1234)]).toEqual(['2026/007', '2027/1234'])
  expect([notice({ id: 'a', number: '2026/001' }), notice({ id: 'b', number: '2026/002' }), notice({ id: 'c', on: '2026-12-31' })].sort(newestNotice).map((n) => n.id)).toEqual(['c', 'b', 'a'])
})

describe('the demo', () => {
  // The dashboard reads real records, so the sample has to keep up with the calendar.
  for (const today of ['2026-12-31', '2027-01-01', '2027-02-28', '2028-03-15']) it(`looks lived in on ${today}`, async () => {
    const source = createDemoSource(today)
    const { accounts, payments } = await source.allFees()
    expect(checkAccounts(accounts, payments)).toEqual([])
    const months = [5, 4, 3, 2, 1, 0].map((back) => new Date(Date.UTC(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1 - back, 1)).toISOString().slice(0, 7))
    const past = await source.pastMoney('2000-01-01', '2100-01-01')
    expect([...past.payments.map((p) => p.paidOn), ...past.entries.map((e) => e.on)].every((d) => d <= today && d.slice(0, 7) >= months[0]!)).toBe(true)
    expect(new Set([...past.payments, ...past.entries].map((r) => r.id)).size).toBe(past.payments.length + past.entries.length)
    const totals = monthTotals(past.entries, past.payments, months)
    expect(totals.slice(0, 5).every((m) => m.income > 0 && m.expense > 0)).toBe(true)
    expect(latestReceipts(past.entries, past.payments, 5)[0]!.on).toBe(today)
    const notices = await new Promise<WithId<Notice>[]>((ok) => source.watch('notices', ok, () => {}))
    expect(notices.every((n) => n.on <= today && (n.number === '') === (n.state === 'draft'))).toBe(true)
  })
})
it('leaves cancelled receipts and opening balances out of the latest receipts', async () => {
  const source = createDemoSource('2026-12-31')
  const { payments, entries } = await source.pastMoney('2026-09-01', '2026-12-31')
  const all = latestReceipts(entries, payments, Infinity)
  expect(all.some((r) => 'entry' in r && r.entry.categoryId === 'opening')).toBe(false)
  expect(all.some((r) => r.id.startsWith('E'))).toBe(false)
  const id = all[0]!.id
  expect(latestReceipts(entries.map((e) => (e.id === id ? { ...e, cancelledOn: '2026-12-31' } : e)), payments, Infinity).some((r) => r.id === id)).toBe(false)
})
