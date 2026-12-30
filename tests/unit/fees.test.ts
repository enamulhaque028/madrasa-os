import { describe, expect, it } from 'vitest'
import { NO_ACCOUNT, changeCharges, chargesToAdd, chargesToDrop, owedFor, checkAccounts, discount, endDiscount, groupLines, left, missingCharges, monthsBetween, movedPrices, newPrices, pay, shareOut, unpaid, unpay } from '@/domain/fees'
import type { FeeAccount, FeePlan, Payment, Session, Student, WithId } from '@/domain/schemas'
import { monthsText } from '@/domain/format'
import { inWords } from '@/domain/words'
import { DEMO_STUDENTS, createDemoSource } from '@/data/demo'

const session: WithId<Session> = { id: 's1', name: 's', startsOn: '2026-03-28', endsOn: '2027-02-05', active: true }
const student: WithId<Student> = { ...DEMO_STUDENTS[0]!, classId: 'c1', sessionId: 's1', residential: false, admittedOn: '2026-03-28', leftOn: '' }
const monthly: WithId<FeePlan> = { id: 'p', name: 'বেতন', sessionId: 's1', kind: 'monthly', month: '2026-10', who: 'all', rates: { c1: 500, c2: 0 }, active: true }
const exam: WithId<FeePlan> = { ...monthly, id: 'e', name: 'পরীক্ষা', kind: 'once', month: '2026-11' }
const keys = (s: Student, plans: WithId<FeePlan>[], month: string, a: FeeAccount = NO_ACCOUNT) => Object.keys(missingCharges(s, a, plans, [session], month)).sort()
const charged = (month = '2026-12', plans = [monthly, exam]) => changeCharges(NO_ACCOUNT, { add: missingCharges(student, NO_ACCOUNT, plans, [session], month) })

describe('charging', () => {
  it('adds each month once, from the first month to the end of the session', () => {
    expect(monthsBetween('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02'])
    expect(keys(student, [monthly], '2026-12')).toEqual(['2026-10_p', '2026-11_p', '2026-12_p'])
    expect(keys(student, [monthly], '2027-09')).toHaveLength(5)
    expect(keys(student, [monthly, exam], '2026-12', charged())).toEqual([])
    expect(keys(student, [monthly], '2026-09')).toEqual([])
  })
  it('starts when a student is admitted, and stops when they leave', () => {
    expect(keys({ ...student, admittedOn: '2026-12-10' }, [monthly, exam], '2027-01')).toEqual(['2026-12_p', '2027-01_p'])
    expect(keys({ ...student, leftOn: '2026-11-01' }, [monthly], '2026-12')).toEqual([])
  })
  it('charges only the right class, session and kind of student', () => {
    for (const s of [{ ...student, classId: 'c2' }, { ...student, classId: 'c9' }, { ...student, sessionId: 's2' }]) expect(keys(s, [monthly], '2026-12')).toEqual([])
    expect(keys(student, [{ ...exam, who: 'residential' }, { ...exam, id: 'x', active: false }], '2026-12')).toEqual([])
    expect(keys(student, [{ ...exam, who: 'day' }], '2026-12')).toEqual(['e'])
    const admission: WithId<FeePlan> = { ...exam, who: 'new', month: '2026-10' }
    expect(keys(student, [admission], '2026-12')).toEqual([])
    expect(missingCharges({ ...student, admittedOn: '2026-12-01' }, NO_ACCOUNT, [admission], [session], '2026-12').e).toMatchObject({ month: '2026-12' })
  })
  it('changes only unpaid amounts when a rate is corrected', () => {
    const a = pay(charged(), [{ key: '2026-10_p', amount: 100 }], {})!.account
    const accounts = new Map([[student.id, a]])
    const [change] = newPrices([student], accounts, monthly, { ...monthly, rates: { c1: 400 } })
    expect(Object.keys(change!.amounts!).sort()).toEqual(['2026-11_p', '2026-12_p'])
    expect(changeCharges(a, change!)).toMatchObject({ charged: 1800, due: 1700 })
    expect(newPrices([student], accounts, monthly, monthly)).toEqual([])
    // A first month typed too early: the extra months become free, the paid one stays.
    expect(newPrices([student], accounts, monthly, { ...monthly, month: '2026-12' })[0]!.amounts).toEqual({ '2026-11_p': { amount: 0, full: 0 } })
  })
  it('keeps a reduction when the rate changes', () => {
    const a = discount(charged('2026-12', [monthly]), { key: '2026-12_p', off: 200, reason: 'এতিম', always: true })!
    const b = changeCharges(a, { add: missingCharges(student, a, [monthly], [session], '2027-01') })
    const [change] = newPrices([student], new Map([[student.id, b]]), monthly, { ...monthly, rates: { c1: 600 } })
    const after = changeCharges(b, change!).charges
    expect(left(after['2026-12_p']!)).toBe(400)
    expect(left(after['2027-01_p']!)).toBe(400)
    expect(left(after['2026-10_p']!)).toBe(600)
  })
  it('follows a student to another class from this month on', () => {
    const plan = { ...monthly, rates: { c1: 500, c2: 700 } }
    const accounts = new Map([[student.id, charged()]])
    expect(movedPrices([student], accounts, [plan, exam], '2026-12')).toEqual([])
    expect(movedPrices([{ ...student, classId: 'c2' }], accounts, [plan], '2026-12')).toEqual([{ id: student.id, amounts: { '2026-12_p': { amount: 700, full: 700 } } }])
    expect(movedPrices([{ ...student, classId: 'c2', leftOn: '2026-12-01' }], accounts, [plan], '2026-12')).toEqual([])
  })
  it('uses the newest discount, even when the screen had an older one', () => {
    const add = missingCharges(student, NO_ACCOUNT, [monthly], [session], '2026-10')
    expect(changeCharges({ ...NO_ACCOUNT, discounts: { p: { off: 100, reason: 'x' } } }, { add }).due).toBe(400)
  })
})

describe('paying', () => {
  it('shares a part payment over the oldest fees first', () => {
    const a = charged()
    expect(a.due).toBe(2000)
    const lines = shareOut(700, unpaid(a))
    expect(lines).toEqual([{ key: '2026-10_p', amount: 500 }, { key: 'e', amount: 200 }])
    const done = pay(a, lines, {})!
    expect(done.account).toMatchObject({ paid: 700, due: 1300 })
    expect(left(done.account.charges.e!)).toBe(300)
  })
  it('refuses more than is unpaid, unknown fees and odd amounts', () => {
    const a = charged()
    for (const lines of [[{ key: 'e', amount: 501 }], [{ key: 'none', amount: 1 }], [{ key: 'e', amount: 0 }], [{ key: 'e', amount: -5 }], [{ key: 'e', amount: 1.5 }], [{ key: 'e', amount: 300 }, { key: 'e', amount: 300 }], []]) expect(pay(a, lines, {})).toBeNull()
  })
  it('takes coming months early, and does not charge them again', () => {
    const a = charged('2026-12', [monthly])
    const advance = missingCharges(student, a, [monthly], [session], '2027-02')
    const done = pay(a, [{ key: '2027-01_p', amount: 500 }], advance)!
    expect(Object.keys(done.account.charges)).toHaveLength(4)
    expect(keys(student, [monthly], '2027-01', done.account)).toEqual([])
    expect(unpay(done.account, done.lines, '2026-12')).toEqual(a)
    expect(unpay(done.account, done.lines, '2027-01').due).toBe(2000)
  })
  it('keeps standing discounts for later months', () => {
    const a = discount(charged('2026-12', [monthly]), { key: '2026-12_p', off: 200, reason: 'এতিম', always: true })!
    expect(a.due).toBe(1300)
    expect(missingCharges(student, a, [monthly], [session], '2027-01')['2027-01_p']).toMatchObject({ amount: 300, full: 500 })
    expect(missingCharges(student, endDiscount(a, 'p'), [monthly], [session], '2027-01')['2027-01_p']).toMatchObject({ amount: 500 })
    expect(discount(a, { key: '2026-12_p', off: 501, reason: '', always: false })).toBeNull()
    expect(discount(a, { key: '2026-12_p', off: 0, reason: '', always: false })!.due).toBe(1500)
  })
  it('finds a balance that does not match its receipts', () => {
    const done = pay(charged(), [{ key: 'e', amount: 500 }], {})!
    const receipt = { studentId: student.id, lines: done.lines, amount: 500 } as Payment
    const row = { ...done.account, id: student.id }
    expect(checkAccounts([row], [receipt])).toEqual([])
    expect(checkAccounts([row], [])).toEqual([{ studentId: student.id, stored: 500, counted: 0 }])
    expect(checkAccounts([row], [{ ...receipt, cancelledOn: '2026-12-31' }])).toHaveLength(1)
    expect(checkAccounts([{ ...row, due: 1 }], [receipt])).toHaveLength(1)
    expect(checkAccounts([], [receipt])).toHaveLength(1)
  })
  it('puts months of the same fee on one receipt line', () => {
    const m = (month: string) => ({ name: 'বেতন', month, monthly: true, amount: 500 })
    expect(groupLines([m('2026-11'), { name: 'পরীক্ষা', month: '2026-11', monthly: false, amount: 300 }, m('2026-12')])).toEqual([{ name: 'বেতন', months: ['2026-11', '2026-12'], amount: 1000 }, { name: 'পরীক্ষা', months: [], amount: 300 }])
  })
})

describe('deleting a fee', () => {
  // October fully paid, November partly, December not at all; and an exam fee that is not deleted.
  const a = pay(charged(), [{ key: '2026-10_p', amount: 500 }, { key: '2026-11_p', amount: 400 }], {})!
  const accounts = new Map([[student.id, a.account]])
  const [change] = chargesToDrop(accounts, ['p'])
  const after = changeCharges(a.account, change!)
  it('takes off only what is unpaid, and keeps the money received', () => {
    expect(owedFor(accounts, 'p')).toEqual({ students: 1, total: 600 })
    expect(after).toMatchObject({ paid: 900, due: 500 })
    expect(Object.keys(after.charges).sort()).toEqual(['2026-10_p', '2026-11_p', 'e'])
    expect(checkAccounts([{ ...after, id: student.id }], [{ studentId: student.id, lines: a.lines } as Payment])).toEqual([])
    expect(chargesToDrop(new Map([[student.id, after]]), ['p'])).toEqual([])
  })
  it('owes nothing for it when a receipt is cancelled later', () => {
    const undone = unpay(after, a.lines, '2026-12')
    expect(undone).toMatchObject({ charged: 500, paid: 0, due: 500 })
    expect(Object.keys(undone.charges)).toEqual(['e'])
  })
  it('cancels one of two receipts of a deleted fee correctly', () => {
    const twice = pay(a.account, [{ key: '2026-11_p', amount: 50 }], {})!
    const one = unpay(changeCharges(twice.account, { drop: ['p'] }), twice.lines, '2026-12')
    expect(one).toMatchObject({ paid: 900, due: 500 })
  })
  it('brings unpaid charges back when restored, and leaves partly paid ones settled', () => {
    const back = changeCharges(after, { add: missingCharges(student, after, [monthly, exam], [session], '2026-12') })
    expect(back.due).toBe(1000)
    expect(left(back.charges['2026-11_p']!)).toBe(0)
  })
})

it('writes months shortly', () => {
  expect(monthsText(['2026-12'], 'bn')).toBe('ডিসেম্বর ২০২৬')
  expect(monthsText(['2026-11', '2026-12', '2027-01'], 'en')).toBe('November 2026 – January 2027')
  expect(monthsText(['2026-10', '2026-11', '2026-12'], 'bn')).toBe('অক্টোবর – ডিসেম্বর ২০২৬')
  expect(monthsText(['2026-10', '2026-12'], 'en')).toBe('October, December 2026')
  expect(monthsText(['2026-12', '2027-01'], 'en')).toBe('December 2026, January 2027')
})

it('writes amounts in words', () => {
  expect([0, 5, 100, 3550, 125000, 10000000].map((n) => inWords(n, 'bn'))).toEqual(['শূন্য', 'পাঁচ', 'একশ', 'তিন হাজার পাঁচশ পঞ্চাশ', 'এক লাখ পঁচিশ হাজার', 'এক কোটি'])
  expect(inWords(3521, 'en')).toBe('three thousand five hundred twenty-one')
  expect(new Set(Array.from({ length: 100 }, (_, i) => inWords(i, 'bn'))).size).toBe(100)
})

it('shows a demo office whose balances match its receipts', async () => {
  const { accounts, payments } = await createDemoSource().allFees()
  expect(checkAccounts(accounts, payments)).toEqual([])
  expect(accounts.some((a) => a.due > 0) && accounts.some((a) => a.due === 0)).toBe(true)
  expect(chargesToAdd([], new Map(), [], [], '2026-12')).toEqual([])
})
