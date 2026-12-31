// Fee rules: who is charged what, how a payment is shared out, and how a mistake is undone.
// Pure functions: the live database and the demo both use these, so they cannot disagree.
import type { Charge, Charges, FeeAccount, FeePlan, Payment, PaymentLine, Session, Student, WithId } from './schemas'

export const NO_ACCOUNT: FeeAccount = { charges: {}, discounts: {}, charged: 0, off: 0, paid: 0, due: 0 }

/** Fixed name of a charge, so running the monthly fees twice adds nothing: '2027-01_plan' or, for a one-time fee, 'plan'. */
export const chargeKey = (planId: string, month: string | null) => (month ? `${month}_${planId}` : planId)
export const planOf = (key: string) => key.replace(/^\d{4}-\d{2}_/, '')
export const left = (c: Charge) => c.amount - c.off - c.paid

const withTotals = (charges: Charges, discounts: FeeAccount['discounts']): FeeAccount => {
  const sum = (f: (c: Charge) => number) => Object.values(charges).reduce((s, c) => s + f(c), 0)
  const [charged, off, paid] = [sum((c) => c.amount), sum((c) => c.off), sum((c) => c.paid)]
  return { charges, discounts, charged, off, paid, due: charged - off - paid }
}

export const nextMonth = (month: string): string => {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`
}
export const monthBefore = (month: string): string => {
  const [y, m] = month.split('-').map(Number) as [number, number]
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`
}
export function monthsBetween(from: string, to: string): string[] {
  const list: string[] = []
  for (let m = from; m <= to; m = nextMonth(m)) list.push(m)
  return list
}
const later = (...m: string[]) => m.reduce((a, b) => (a > b ? a : b))
const earlier = (...m: string[]) => m.reduce((a, b) => (a < b ? a : b))

type Place = Pick<Student, 'classId' | 'residential'>
const AWAY: Place = { classId: '', residential: false }
/** The class and kind of a student in a month, so that a change in July does not touch the fees of March. */
const placeIn = (s: Student, month: string): Place =>
  s.earlier?.find((e) => month < e.before) ?? (s.leftOn && month > s.leftOn.slice(0, 7) ? AWAY : s)
/** Has something changed that decides which fees this student pays, so that the month it counts from must be known? */
export const feesChange = (before: Student, after: Student) => !after.leftOn
  && (!!before.leftOn || (before.sessionId === after.sessionId && (before.classId !== after.classId || before.residential !== after.residential)))
/** The student after a change that counts from the month `from`. What was true before it is kept for the fees. */
export function changedFrom<S extends Student>(before: Student, after: S, from: string): S {
  const { earlier: _, ...rest } = after
  const same = before.sessionId === after.sessionId
  // A new session has its own fees: only a time away still matters there.
  if (!same && !before.leftOn) return rest as S
  if (!feesChange(before, after)) return before.earlier ? { ...after, earlier: before.earlier } : rest as S
  if (!same) return { ...after, earlier: [{ before: from, ...AWAY }] }
  const left = before.leftOn && nextMonth(before.leftOn.slice(0, 7))
  const past = [...(before.earlier ?? []), ...(left ? [{ before: left, classId: before.classId, residential: before.residential }] : [])].filter((e) => e.before < from)
  const { classId, residential } = placeIn(before, monthBefore(from))
  return { ...after, earlier: [...past, { before: from, classId, residential }] }
}

/** What this student pays for one charge of a plan. 0: the plan is not for them. */
export const rateAt = (p: FeePlan, s: Student, month: string): number => {
  const { classId, residential } = placeIn(s, month)
  const mine = p.who === 'all' || (p.who === 'residential' ? residential : p.who === 'day' ? !residential : s.admittedOn.slice(0, 7) >= p.month)
  return mine && (p.kind === 'once' || month >= p.month) ? (p.rates[classId] ?? 0) : 0
}
/** Amounts come from the newest standing discounts, not from what a screen saw earlier. */
const discounted = (add: Charges, discounts: FeeAccount['discounts']): Charges =>
  Object.fromEntries(Object.entries(add).map(([key, c]) => [key, { ...c, amount: Math.max(0, c.full - (discounts[planOf(key)]?.off ?? 0)) }]))

/** The charges missing from a student's account up to and including `month`. Monthly fees stop with the session. */
export function missingCharges(s: Student, account: FeeAccount, plans: WithId<FeePlan>[], sessions: WithId<Session>[], month: string): Charges {
  const add: Charges = {}
  const admitted = s.admittedOn.slice(0, 7)
  for (const p of plans) {
    const session = sessions.find((x) => x.id === p.sessionId)
    if (!session || !p.active || s.leftOn || p.sessionId !== s.sessionId) continue
    const put = (key: string, m: string) => {
      const full = rateAt(p, s, m)
      if (full && !account.charges[key]) add[key] = { name: p.name, month: m, monthly: p.kind === 'monthly', full, amount: full, off: 0, paid: 0 }
    }
    if (p.kind === 'monthly') for (const m of monthsBetween(later(p.month, admitted, session.startsOn.slice(0, 7)), earlier(month, session.endsOn.slice(0, 7)))) put(chargeKey(p.id, m), m)
    // Someone admitted after an exam does not owe its fee. A fee for new students is due when they are admitted.
    else if (p.who === 'new') { if (admitted <= month) put(p.id, admitted) } else if (p.month <= month && admitted <= p.month) put(p.id, p.month)
  }
  return discounted(add, account.discounts)
}

/** Every present student with something to add, for the automatic monthly run. */
export function chargesToAdd(students: WithId<Student>[], accounts: ReadonlyMap<string, FeeAccount>, plans: WithId<FeePlan>[], sessions: WithId<Session>[], month: string) {
  return students.flatMap((s) => {
    const add = missingCharges(s, accounts.get(s.id) ?? NO_ACCOUNT, plans, sessions, month)
    return Object.keys(add).length ? [{ id: s.id, add }] : []
  })
}

type Prices = Record<string, { amount: number; full: number }>
/** New prices for charges nobody has paid towards. What was taken off them stays off, also when it was more than the old price. */
function reprice(account: FeeAccount, rate: (planId: string, c: Charge) => number | null): Prices {
  return Object.fromEntries(Object.entries(account.charges).flatMap(([key, c]) => {
    const full = c.paid ? null : rate(planOf(key), c)
    const off = Math.max(c.full - c.amount, c.amount ? 0 : (account.discounts[planOf(key)]?.off ?? 0))
    return full === null || full === c.full ? [] : [[key, { full, amount: Math.max(0, full - off) }]]
  }))
}
/** After an admin corrects a plan: the unpaid charges it made. A paid charge never changes. */
export function newPrices(students: WithId<Student>[], accounts: ReadonlyMap<string, FeeAccount>, before: WithId<FeePlan>, after: FeePlan): AccountChange[] {
  return students.flatMap((s) => {
    const account = accounts.get(s.id)
    const amounts = account && reprice(account, (planId, c) => (planId === before.id && rateAt(before, s, c.month) === c.full ? rateAt(after, s, c.month) : null))
    return amounts && Object.keys(amounts).length ? [{ id: s.id, amounts }] : []
  })
}
/** A student who changed class, or became residential: unpaid charges follow from the month the change counts from. */
export function movedPrices(students: WithId<Student>[], accounts: ReadonlyMap<string, FeeAccount>, plans: WithId<FeePlan>[], month: string): AccountChange[] {
  return students.flatMap((s) => {
    const account = accounts.get(s.id)
    const from = earlier(month, s.earlier?.at(-1)?.before ?? month)
    const amounts = account && !s.leftOn && reprice(account, (planId, c) => {
      const plan = plans.find((p) => p.id === planId)
      return plan?.active && plan.sessionId === s.sessionId && c.month >= from ? rateAt(plan, s, c.month) : null
    })
    return amounts && Object.keys(amounts).length ? [{ id: s.id, amounts }] : []
  })
}

/** Accounts that still hold charges of deleted fees. */
export function chargesToDrop(accounts: ReadonlyMap<string, FeeAccount>, planIds: string[]): AccountChange[] {
  return [...accounts].flatMap(([id, a]) => {
    const drop = planIds.filter((p) => Object.entries(a.charges).some(([key, c]) => planOf(key) === p && !c.closed))
    return drop.length ? [{ id, drop }] : []
  })
}
/** How many students owe something for this fee, and how much in all. */
export function owedFor(accounts: ReadonlyMap<string, FeeAccount>, planId: string): { students: number; total: number } {
  const sums = [...accounts.values()].map((a) => Object.entries(a.charges).reduce((s, [key, c]) => s + (planOf(key) === planId ? left(c) : 0), 0)).filter(Boolean)
  return { students: sums.length, total: sums.reduce((a, b) => a + b, 0) }
}

export type AccountChange = { id: string; add?: Charges; amounts?: Prices; /** Deleted fee plans. */ drop?: string[] }
export function changeCharges(account: FeeAccount, { add = {}, amounts = {}, drop = [] }: Omit<AccountChange, 'id'>): FeeAccount {
  // What is already there wins, so two computers adding the same month cannot charge twice.
  const charges = { ...discounted(add, account.discounts), ...account.charges }
  for (const [key, price] of Object.entries(amounts)) {
    const c = charges[key]
    if (c && !c.paid) charges[key] = { ...c, ...price, off: Math.min(c.off, price.amount) }
  }
  for (const [key, c] of Object.entries(charges)) {
    if (!drop.includes(planOf(key)) || c.closed) continue
    if (c.paid) charges[key] = { ...c, amount: c.paid, off: 0, closed: true }
    else delete charges[key]
  }
  return withTotals(charges, account.discounts)
}

export type Discount = { key: string; off: number; reason: string; /** Also for this fee in all coming months. */ always: boolean }
/** Sets (not adds) the reduction on one charge. Null when more than what is still unpaid. */
export function discount(account: FeeAccount, d: Discount): FeeAccount | null {
  const c = account.charges[d.key]
  if (!c || d.off < 0 || d.off > c.amount - c.paid) return null
  const discounts = { ...account.discounts }
  if (d.always) {
    // All that is off this month, including an earlier standing discount.
    const off = c.full - c.amount + d.off
    if (off) discounts[planOf(d.key)] = { off, reason: d.reason }
    else delete discounts[planOf(d.key)]
  }
  return withTotals({ ...account.charges, [d.key]: { ...c, off: d.off } }, discounts)
}
export function endDiscount(account: FeeAccount, planId: string): FeeAccount {
  const { [planId]: _, ...discounts } = account.discounts
  return withTotals(account.charges, discounts)
}

export const inOrder = (charges: Charges): [string, Charge][] =>
  Object.entries(charges).sort(([a, x], [b, y]) => x.month.localeCompare(y.month) || Number(x.monthly) - Number(y.monthly) || a.localeCompare(b))
export const unpaid = (account: FeeAccount) => inOrder(account.charges).filter(([, c]) => left(c) > 0)

/** Shares an amount over the chosen charges, oldest first. */
export function shareOut(amount: number, chosen: [string, Charge][]): { key: string; amount: number }[] {
  let rest = amount
  return chosen.flatMap(([key, c]) => {
    const part = Math.min(rest, left(c))
    rest -= part
    return part > 0 ? [{ key, amount: part }] : []
  })
}

/** Null when a charge no longer has that much unpaid, such as when someone else has just taken the payment. */
export function pay(account: FeeAccount, lines: { key: string; amount: number }[], advance: Charges): { account: FeeAccount; lines: PaymentLine[] } | null {
  const used = Object.fromEntries(Object.entries(advance).filter(([key]) => lines.some((l) => l.key === key)))
  const charges = { ...discounted(used, account.discounts), ...account.charges }
  const full: PaymentLine[] = []
  for (const { key, amount } of lines) {
    const c = charges[key]
    if (!c || !Number.isInteger(amount) || amount <= 0 || amount > left(c)) return null
    charges[key] = { ...c, paid: c.paid + amount }
    full.push({ key, name: c.name, month: c.month, monthly: c.monthly, amount })
  }
  return full.length ? { account: withTotals(charges, account.discounts), lines: full } : null
}

/** Takes a cancelled payment back out. Months paid in advance are charged again when they come. */
export function unpay(account: FeeAccount, lines: PaymentLine[], month: string): FeeAccount {
  const charges = { ...account.charges }
  for (const l of lines) {
    const c = charges[l.key]
    if (!c) continue
    const paid = Math.max(0, c.paid - l.amount)
    charges[l.key] = c.closed ? { ...c, paid, amount: paid } : { ...c, paid }
    if (c.closed && !paid) delete charges[l.key]
    else if (c.month > month && c.monthly && c.paid === l.amount && !c.off) delete charges[l.key]
  }
  return withTotals(charges, account.discounts)
}

export type Mismatch = { studentId: string; stored: number; counted: number }
/** Works out every account again from its charges and receipts, and reports those that differ. */
export function checkAccounts(accounts: WithId<FeeAccount>[], payments: Payment[]): Mismatch[] {
  const paid = new Map<string, Map<string, number>>()
  for (const p of payments) if (!p.cancelledOn) for (const l of p.lines) {
    const mine = paid.get(p.studentId) ?? new Map<string, number>()
    paid.set(p.studentId, mine.set(l.key, (mine.get(l.key) ?? 0) + l.amount))
  }
  const known = new Set(accounts.map((a) => a.id))
  const lost = [...paid].filter(([id]) => !known.has(id)).map(([studentId, m]) => ({ studentId, stored: 0, counted: [...m.values()].reduce((a, b) => a + b, 0) }))
  return [...lost, ...accounts.flatMap((a) => {
    const mine = paid.get(a.id) ?? new Map<string, number>()
    const right = withTotals(a.charges, a.discounts)
    const received = [...mine.values()].reduce((x, y) => x + y, 0)
    const same = right.charged === a.charged && right.off === a.off && right.paid === a.paid && right.due === a.due && received === a.paid
      && Object.entries(a.charges).every(([key, c]) => c.paid === (mine.get(key) ?? 0))
    return same ? [] : [{ studentId: a.id, stored: a.paid, counted: received }]
  })]
}

/** For the receipt: months of the same fee on one line. */
export function groupLines<T extends { name: string; month: string; monthly: boolean; amount: number }>(lines: T[]): { name: string; months: string[]; amount: number }[] {
  const groups = new Map<string, { name: string; months: string[]; amount: number }>()
  lines.forEach((l, i) => {
    const key = l.monthly ? l.name : `${i}`
    const g = groups.get(key) ?? { name: l.name, months: [], amount: 0 }
    if (l.monthly) g.months.push(l.month)
    g.amount += l.amount
    groups.set(key, g)
  })
  return [...groups.values()]
}
