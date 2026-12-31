// Thousands of random office days: whatever order things happen in, the books must agree with the receipts.
import { describe, expect, it } from 'vitest'
import { changedFrom, changeCharges, chargesToAdd, chargesToDrop, checkAccounts, discount, endDiscount, left, missingCharges, movedPrices, newPrices, nextMonth, NO_ACCOUNT, pay, shareOut, unpaid, unpay } from '@/domain/fees'
import { groupBd, parseTaka, taka, toEnDigits } from '@/domain/format'
import { changeOf, fundTotals, monthTotals, report } from '@/domain/ledger'
import { inWords } from '@/domain/words'
import type { Entry, FeeAccount, FeePlan, Payment, Session, Student, WithId } from '@/domain/schemas'
import { DEMO_STUDENTS } from '@/data/demo'

/** The same "random" numbers every time, so a failure can be repeated. */
const dice = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }
const session: WithId<Session> = { id: 's1', name: 's', startsOn: '2026-01-10', endsOn: '2026-12-20', active: true }

describe('random office days', () => {
  for (let seed = 1; seed <= 60; seed++) it(`books agree with receipts (${seed})`, () => {
    const next = dice(seed)
    const roll = (n: number) => Math.floor(next() * n)
    let students: WithId<Student>[] = DEMO_STUDENTS.slice(0, 6).map((s, i) => ({ ...s, classId: `c${1 + (i % 2)}`, sessionId: 's1', residential: i % 3 === 0, admittedOn: `2026-0${1 + (i % 4)}-10`, leftOn: '' }))
    let plans: WithId<FeePlan>[] = [
      { id: 'a', name: 'a', sessionId: 's1', kind: 'monthly', month: '2026-01', who: 'all', rates: { c1: 500, c2: 700 }, active: true },
      { id: 'b', name: 'b', sessionId: 's1', kind: 'monthly', month: '2026-02', who: 'residential', rates: { c1: 2801, c2: 2801 }, active: true },
      { id: 'c', name: 'c', sessionId: 's1', kind: 'once', month: '2026-05', who: 'all', rates: { c1: 333, c2: 0 }, active: true },
    ]
    const deleted: string[] = []
    const accounts = new Map<string, FeeAccount>()
    const receipts: Payment[] = []
    const of = (id: string) => accounts.get(id) ?? NO_ACCOUNT
    let month = '2026-01'
    const run = () => {
      for (const c of [...chargesToAdd(students, accounts, plans, [session], month), ...movedPrices(students, accounts, plans, month), ...chargesToDrop(accounts, deleted)]) accounts.set(c.id, changeCharges(of(c.id), c))
      // Running it again must change nothing.
      expect([...chargesToAdd(students, accounts, plans, [session], month), ...movedPrices(students, accounts, plans, month), ...chargesToDrop(accounts, deleted)]).toEqual([])
    }
    for (let step = 0; step < 120; step++) {
      const i = roll(students.length), s = students[i]!, account = of(s.id)
      const what = roll(12)
      if (what <= 1) { if (month < '2026-12') month = nextMonth(month); run() }
      else if (what <= 5) {
        const ahead = roll(4) === 0 && month < '2026-12' ? nextMonth(month) : month
        const extra = missingCharges(s, account, plans, [session], ahead)
        const open = unpaid(changeCharges(account, { add: extra })).filter(() => roll(4) > 0)
        const total = open.reduce((sum, [, c]) => sum + left(c), 0)
        if (!total) continue
        const amount = roll(2) ? total : 1 + roll(total)
        const lines = shareOut(amount, open)
        expect(lines.reduce((sum, l) => sum + l.amount, 0)).toBe(amount)
        const done = pay(account, lines, extra)!
        expect(done.account.paid - account.paid).toBe(amount)
        accounts.set(s.id, done.account)
        receipts.push({ studentId: s.id, name: s.nameBn, className: s.classId, roll: 1, lines: done.lines, amount, dueAfter: done.account.due, method: 'cash', reference: '', paidOn: `${month}-15`, by: 'a', byName: 'a' })
      } else if (what === 6) {
        const p = receipts[roll(receipts.length || 1)]
        if (p && !p.cancelledOn) { p.cancelledOn = `${month}-16`; accounts.set(p.studentId, unpay(of(p.studentId), p.lines, month)) }
      } else if (what === 7) {
        const [key, c] = Object.entries(account.charges)[roll(Object.keys(account.charges).length || 1)] ?? []
        if (key && c) { const d = discount(account, { key, off: roll(c.amount - c.paid + 1), reason: 'r', always: c.monthly && roll(2) === 0 }); expect(d).not.toBeNull(); accounts.set(s.id, d!) }
      } else if (what === 8) accounts.set(s.id, endDiscount(account, ['a', 'b'][roll(2)]!))
      else if (what === 9) { 
        // A move, or someone back again, counting from any month.
        const from = `2026-${String(1 + roll(12)).padStart(2, '0')}`
        students = students.map((x) => (x.id === s.id ? changedFrom(x, { ...x, leftOn: '', classId: roll(2) ? 'c1' : 'c2', residential: roll(2) === 0 }, from) : x)); run()
      }
      else if (what === 10) {
        const before = plans[roll(plans.length)]
        if (!before) continue
        const after = { ...before, rates: { c1: roll(5) * 250, c2: roll(5) * 300 } }
        for (const c of newPrices(students, accounts, before, after)) accounts.set(c.id, changeCharges(of(c.id), c))
        plans = plans.map((p) => (p.id === before.id ? after : p)); run()
      } else if (roll(8) === 0 && plans.length > 1) { const gone = plans.at(-1)!; deleted.push(gone.id); plans = plans.slice(0, -1); run() }
      else if (roll(6) === 0) { students = students.map((x) => (x.id === s.id ? { ...x, leftOn: `${month}-20` } : x)); run() }
      for (const [id, a] of accounts) {
        for (const c of Object.values(a.charges)) for (const v of [c.amount, c.off, c.paid, left(c)]) expect(Number.isInteger(v) && v >= 0, `${id} ${JSON.stringify(c)}`).toBe(true)
        expect(a.due).toBe(a.charged - a.off - a.paid)
      }
      expect(checkAccounts([...accounts].map(([id, a]) => ({ ...a, id })), receipts)).toEqual([])
    }
    const good = receipts.filter((p) => !p.cancelledOn).reduce((sum, p) => sum + p.amount, 0)
    expect([...accounts.values()].reduce((sum, a) => sum + a.paid, 0)).toBe(good)
    expect(report([], receipts, 'f').income).toBe(good)
  })

  it('funds, reports and months agree, whatever was cancelled', () => {
    const next = dice(7)
    const roll = (n: number) => Math.floor(next() * n)
    const entries: Entry[] = Array.from({ length: 3000 }, () => {
      const kind = (['donation', 'income', 'expense'] as const)[roll(3)]!
      const e = { kind, fundId: `f${roll(4)}`, fundName: 'f', donorId: '', name: '', categoryId: kind === 'income' ? ['rent', 'opening', 'other'][roll(3)]! : kind === 'expense' ? `e${roll(3)}` : '', category: '', note: '', amount: 1 + roll(100_000_000), method: 'cash' as const, reference: '', on: `2026-${String(1 + roll(12)).padStart(2, '0')}-${String(1 + roll(28)).padStart(2, '0')}`, by: 'a', byName: 'a' }
      return roll(5) ? { ...e, change: changeOf(e) } : { ...e, cancelledOn: '2026-12-31' }
    })
    const r = report(entries, [], '')
    const opening = r.opening.reduce((sum, o) => sum + o.amount, 0)
    expect(Object.values(fundTotals(entries)).reduce((a, b) => a + b, 0)).toBe(r.income + opening - r.expense)
    const months = monthTotals(entries, [], Array.from({ length: 12 }, (_, i) => `2026-${String(i + 1).padStart(2, '0')}`))
    expect(months.reduce((sum, m) => sum + m.income, 0)).toBe(r.income)
    expect(months.reduce((sum, m) => sum + m.expense, 0)).toBe(r.expense)
    // One day after another adds up to the whole.
    const halves = [entries.filter((e) => e.on < '2026-07-01'), entries.filter((e) => e.on >= '2026-07-01')].map((x) => report(x, [], ''))
    expect(halves[0]!.income + halves[1]!.income).toBe(r.income)
  })

  it('shows and reads back every amount', () => {
    const next = dice(3)
    for (let i = 0; i < 20_000; i++) {
      const n = Math.floor(next() * 10 ** (1 + (i % 10)))
      expect(parseTaka(taka(n, 'bn'))).toBe(n)
      expect(groupBd(n)).toBe(n.toLocaleString('en-IN'))
      expect(toEnDigits(taka(n, 'bn'))).toBe(taka(n, 'en'))
    }
    for (const bad of ['', '-5', '10.5', '১০.৫', 'abc', '1e5', '12345678901']) expect(parseTaka(bad)).toBeNull()
    expect(inWords(100_000_000, 'bn')).toBe('দশ কোটি')
    expect(inWords(99_999_999, 'bn')).toBe('নয় কোটি নিরানব্বই লাখ নিরানব্বই হাজার নয়শ নিরানব্বই')
  })
})

describe('changes in the middle of a session', () => {
  const day = { ...DEMO_STUDENTS[0]!, classId: 'c1', sessionId: 's1', residential: false, admittedOn: '2026-01-10', leftOn: '' }
  const board: WithId<FeePlan> = { id: 'b', name: 'b', sessionId: 's1', kind: 'monthly', month: '2026-01', who: 'residential', rates: { c1: 2800 }, active: true }
  const pay500: WithId<FeePlan> = { ...board, id: 'a', who: 'all', rates: { c1: 500 } }
  const one = (a: FeeAccount) => new Map([[day.id, a]])
  const plans = [board, pay500]
  const until = (s: WithId<Student>, month: string, a = NO_ACCOUNT) => changeCharges(a, { add: missingCharges(s, a, plans, [session], month) })
  const settle = (s: WithId<Student>, a: FeeAccount, month: string) => {
    const now = until(s, month, a)
    const [c] = movedPrices([s], one(now), plans, month)
    return c ? changeCharges(now, c) : now
  }
  const months = (a: FeeAccount, plan: string) => Object.entries(a.charges).filter(([k, c]) => k.endsWith(`_${plan}`) && c.amount).map(([k]) => k.slice(5, 7)).sort().join()

  it('charges a student who becomes residential from that month, not from the start', () => {
    const moved = changedFrom(day, { ...day, residential: true }, '2026-07')
    expect(months(settle(moved, until(day, '2026-06'), '2026-08'), 'b')).toBe('07,08')
    // The same when nobody opened the app for months.
    expect(months(settle(moved, NO_ACCOUNT, '2026-08'), 'b')).toBe('07,08')
    expect(months(settle(moved, NO_ACCOUNT, '2026-08'), 'a')).toBe('01,02,03,04,05,06,07,08')
  })
  it('takes back what is unpaid when a change counts from an earlier month', () => {
    const boarder = { ...day, residential: true }
    const moved = changedFrom(boarder, day, '2026-04')
    expect(months(settle(moved, until(boarder, '2026-06'), '2026-06'), 'b')).toBe('01,02,03')
    // A mistake put right: everything is as before.
    expect(months(settle(changedFrom(moved, boarder, '2026-04'), settle(moved, until(boarder, '2026-06'), '2026-06'), '2026-06'), 'b')).toBe('01,02,03,04,05,06')
  })
  it('does not charge for the months a student was away', () => {
    const gone = { ...day, leftOn: '2026-03-15' }
    const back = changedFrom(gone, day, '2026-08')
    expect(months(settle(back, until(day, '2026-03'), '2026-09'), 'a')).toBe('01,02,03,08,09')
    // Marked as gone by mistake.
    expect(changedFrom(gone, day, '2026-03').earlier).toEqual([{ before: '2026-03', classId: 'c1', residential: false }])
    expect(months(settle(changedFrom(gone, day, '2026-04'), until(day, '2026-03'), '2026-05'), 'a')).toBe('01,02,03,04,05')
  })
  it('starts afresh in a new session, except for time away', () => {
    const next = { ...day, sessionId: 's2', classId: 'c2' }
    expect(changedFrom({ ...day, earlier: [{ before: '2026-05', classId: 'c9', residential: true }] }, next, '2027-01')).not.toHaveProperty('earlier')
    expect(changedFrom({ ...day, leftOn: '2026-05-01' }, next, '2027-03').earlier).toEqual([{ before: '2027-03', classId: '', residential: false }])
    expect(changedFrom(day, { ...day, nameBn: 'x' }, '2026-07')).toEqual({ ...day, nameBn: 'x' })
  })
  it('keeps a standing discount that was larger than the fee', () => {
    const cheap = { ...pay500, rates: { c1: 300 } }
    const a = changeCharges({ ...NO_ACCOUNT, discounts: { a: { off: 500, reason: 'r' } } }, { add: { '2026-01_a': { name: 'a', month: '2026-01', monthly: true, full: 300, amount: 300, off: 0, paid: 0 } } })
    expect(a.due).toBe(0)
    const [c] = newPrices([day], one(a), cheap, { ...pay500, rates: { c1: 1000 } })
    expect(changeCharges(a, c!).due).toBe(500)
  })
})
