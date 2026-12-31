import { describe, expect, it } from 'vitest'
import { changeOf, counterOf, fundTotals, numberOf, report } from '@/domain/ledger'
import { donorSchema, type Entry, type Payment } from '@/domain/schemas'

const entry = (e: Partial<Entry> & Pick<Entry, 'kind' | 'amount'>): Entry => {
  const row = { fundId: 'f1', fundName: 'সাধারণ', donorId: '', name: 'x', categoryId: '', category: '', note: '', method: 'cash' as const, reference: '', on: '2026-12-10', by: 'a@b.c', byName: 'a', ...e }
  return { ...row, ...(!row.cancelledOn && { change: changeOf(row) }) }
}
const paid = (amount: number, p: Partial<Payment> = {}): Payment => ({ studentId: '260001', name: 'x', className: 'নূরানী', roll: 1, lines: [{ key: 'k', name: 'বেতন', month: '2026-12', monthly: true, amount }], amount, dueAfter: 0, method: 'cash', reference: '', paidOn: '2026-12-11', by: 'a@b.c', byName: 'a', ...p })

const entries = [
  entry({ kind: 'donation', amount: 5000, fundId: 'f2' }),
  entry({ kind: 'donation', amount: 900, cancelledOn: '2026-12-12' }),
  entry({ kind: 'income', amount: 2000, categoryId: 'rent' }),
  entry({ kind: 'expense', amount: 700, categoryId: 'e1', category: 'খাবার', on: '2026-12-11' }),
  entry({ kind: 'expense', amount: 1200, categoryId: 'e2', category: 'বেতন', fundId: 'f2' }),
]
const payments = [paid(500), paid(300, { className: 'নাজেরা' }), paid(999, { cancelledOn: '2026-12-11' })]

describe('funds and reports', () => {
  it('numbers each kind by year', () => {
    expect(numberOf(counterOf('donation', '26'), 12)).toBe('D-26-00012')
    expect(numberOf(counterOf('expense', '27'), 1)).toBe('E-27-00001')
  })
  it('a fund holds its income minus its expenses, without cancelled entries', () => {
    expect(fundTotals(entries)).toEqual({ f1: 1300, f2: 3800 })
  })
  it('report totals equal the receipts, and every table adds up to the same', () => {
    const r = report(entries, payments, 'f1')
    expect(r).toMatchObject({ income: 7800, expense: 1900, fees: 800, donations: 5000 })
    const funds = [...r.funds.values()]
    expect(funds.reduce((s, f) => s + f.income, 0)).toBe(r.income)
    expect(funds.reduce((s, f) => s + f.expense, 0)).toBe(r.expense)
    expect(r.funds.get('f1')).toEqual({ income: 2800, expense: 700 })
    expect(r.days.map((d) => d.day)).toEqual(['2026-12-10', '2026-12-11'])
    expect(r.days.reduce((s, d) => s + d.fees + d.income, 0)).toBe(r.income)
    expect(r.days.reduce((s, d) => s + d.expense, 0)).toBe(r.expense)
    expect(r.expenses.map((e) => [e.label, e.amount])).toEqual([['বেতন', 1200], ['খাবার', 700]])
    expect(r.byClass.map((c) => c.amount)).toEqual([500, 300])
    expect(r.byStaff).toEqual([{ key: 'a@b.c', label: 'a', count: 2, amount: 800 }])
  })
  it('keeps opening balances out of the income, and can go by month', () => {
    const r = report([...entries, entry({ kind: 'income', amount: 90000, categoryId: 'opening', on: '2026-11-01' })], [...payments, paid(100, { paidOn: '2026-11-02' })], 'f1', true)
    expect(r).toMatchObject({ income: 7900, opening: [{ label: 'সাধারণ', amount: 90000 }] })
    expect(r.days).toEqual([{ day: '2026-11', fees: 100, income: 0, expense: 0 }, { day: '2026-12', fees: 800, income: 7000, expense: 1900 }])
  })
  it('keeps fees apart until a fund is chosen for them', () => {
    expect(report([], payments, '').funds.get('')).toEqual({ income: 800, expense: 0 })
  })
  it('a donor needs a name, and a phone number only if it is a real one', () => {
    expect(donorSchema.parse({ name: ' করিম ', phone: '+৮৮ ০১৭০০-০০০০১০', address: '', note: '' })).toMatchObject({ name: 'করিম', phone: '01700000010' })
    expect(donorSchema.safeParse({ name: 'করিম', phone: '', address: '', note: '' }).success).toBe(true)
    expect(donorSchema.safeParse({ name: 'করিম', phone: '123', address: '', note: '' }).success).toBe(false)
  })
})
