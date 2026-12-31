// Donations, other income and expenses: how they change a fund, and what the reports add up.
import type { Entry, EntryKind, NewEntry, Payment, WithId } from './schemas'

const LETTER: Record<EntryKind, string> = { donation: 'D', income: 'I', expense: 'E' }
/** Counter of one kind in one year, such as D-26. The number of an entry continues it: D-26-00012. */
export const counterOf = (kind: EntryKind, yy: string) => `${LETTER[kind]}-${yy}`
export const numberOf = (counter: string, n: number) => `${counter}-${String(n).padStart(5, '0')}`

/** What the entry does to its fund. Removed when it is cancelled, so adding these up always gives the balance. */
export const changeOf = (e: Pick<NewEntry, 'kind' | 'fundId' | 'amount'>): Record<string, number> => ({ [e.fundId]: e.kind === 'expense' ? -e.amount : e.amount })

/** By date, then in the order they were written. */
export const latestFirst = (a: WithId<Entry>, b: WithId<Entry>) => b.on.localeCompare(a.on) || b.id.slice(2).localeCompare(a.id.slice(2)) || b.id.localeCompare(a.id)
/** For the activity log. */
export const moneySummary = (e: Entry, id: string) => `${id}, ${[e.name || e.category, e.fundName].filter(Boolean).join(', ')}, ${e.amount}`

export function fundTotals(entries: Pick<Entry, 'change'>[]): Record<string, number> {
  const sums: Record<string, number> = {}
  for (const e of entries) for (const [id, v] of Object.entries(e.change ?? {})) sums[id] = (sums[id] ?? 0) + v
  return sums
}

export type Sum = { key: string; label: string; count: number; amount: number }
/** Adds up amounts under a key, the largest first. The newest label wins, so a renamed class or person shows once. */
export function sumBy<T extends { amount: number }>(rows: T[], keyOf: (r: T) => [key: string, label: string]): Sum[] {
  const sums = new Map<string, Sum>()
  for (const r of rows) {
    const [key, label] = keyOf(r)
    const s = sums.get(key) ?? { key, label, count: 0, amount: 0 }
    sums.set(key, { ...s, count: s.count + 1, amount: s.amount + r.amount })
  }
  return [...sums.values()].sort((a, b) => b.amount - a.amount)
}
export const totalOf = (rows: { amount: number }[]) => rows.reduce((sum, r) => sum + r.amount, 0)

export type Day = { day: string; fees: number; income: number; expense: number }
const isOpening = (e: Entry) => e.kind === 'income' && e.categoryId === 'opening'
/**
 * Everything received and spent between two dates. Cancelled receipts and entries count for nothing.
 * Opening balances are kept apart: a fund holds them, but nobody gave them in this period.
 * `days` goes by month when `byMonth` is set; `day` is then YYYY-MM.
 */
export function report(entries: Entry[], payments: Payment[], feeFundId: string, byMonth = false) {
  const valid = entries.filter((e) => !e.cancelledOn)
  const good = valid.filter((e) => !isOpening(e))
  const paid = payments.filter((p) => !p.cancelledOn)
  const received = good.filter((e) => e.kind !== 'expense')
  const spent = good.filter((e) => e.kind === 'expense')
  const donations = good.filter((e) => e.kind === 'donation')
  const other = good.filter((e) => e.kind === 'income')
  const fees = totalOf(paid)
  // '' holds fees while no fund has been chosen for them.
  const funds = new Map<string, { income: number; expense: number }>()
  const add = (id: string, income: number, expense: number) => { const f = funds.get(id) ?? { income: 0, expense: 0 }; funds.set(id, { income: f.income + income, expense: f.expense + expense }) }
  for (const e of received) add(e.fundId, e.amount, 0)
  for (const e of spent) add(e.fundId, 0, e.amount)
  if (fees) add(feeFundId, fees, 0)
  const days = new Map<string, Day>()
  const on = (date: string, what: Exclude<keyof Day, 'day'>, amount: number) => { const day = byMonth ? date.slice(0, 7) : date; const d = days.get(day) ?? { day, fees: 0, income: 0, expense: 0 }; days.set(day, { ...d, [what]: d[what] + amount }) }
  for (const p of paid) on(p.paidOn, 'fees', p.amount)
  for (const e of good) on(e.on, e.kind === 'expense' ? 'expense' : 'income', e.amount)
  return {
    income: fees + totalOf(received), expense: totalOf(spent), fees, donations: totalOf(donations), funds,
    opening: sumBy(valid.filter(isOpening), (e) => [e.fundId, e.fundName]),
    otherIncome: sumBy(other, (e) => [e.categoryId, e.categoryId]),
    expenses: sumBy(spent, (e) => [e.categoryId, e.category]),
    byClass: sumBy(paid, (p) => [p.className, p.className]),
    byStaff: sumBy(paid, (p) => [p.by, p.byName || p.by]),
    days: [...days.values()].sort((a, b) => a.day.localeCompare(b.day)),
  }
}

/** Fees, donations, other income and expenses of each of these months ('YYYY-MM'), also of months without any. */
export function monthTotals(entries: Entry[], payments: Payment[], months: string[]) {
  const days = new Map(report(entries, payments, '', true).days.map((d) => [d.day, d]))
  return months.map((month) => { const d = days.get(month); return { month, income: (d?.fees ?? 0) + (d?.income ?? 0), expense: d?.expense ?? 0 } })
}

/** The latest receipts for money received, fees and others together. Cancelled ones and opening balances are left out. */
export function latestReceipts(entries: WithId<Entry>[], payments: WithId<Payment>[], many: number) {
  const rows = [
    ...payments.filter((p) => !p.cancelledOn).map((p) => ({ id: p.id, on: p.paidOn, at: p.updatedAt, amount: p.amount, payment: p })),
    ...entries.filter((e) => !e.cancelledOn && e.kind !== 'expense' && !isOpening(e)).map((e) => ({ id: e.id, on: e.on, at: e.updatedAt, amount: e.amount, entry: e })),
  ]
  return rows.sort((a, b) => b.on.localeCompare(a.on) || (b.at?.getTime() ?? 0) - (a.at?.getTime() ?? 0) || b.id.localeCompare(a.id)).slice(0, many)
}
