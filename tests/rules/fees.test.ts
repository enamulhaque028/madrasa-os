// Taking money through the app's own data layer, against the real rules.
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createSource } from '@/data/firebase'
import { ACCOUNTS_AT_ONCE, ChangedError, type DataSource, type NewPayment } from '@/data/source'
import { checkAccounts } from '@/domain/fees'
import type { Charge, FeeAccount, Payment, WithId } from '@/domain/schemas'

let env: RulesTestEnvironment
let admin: DataSource, accounts: DataSource, second: DataSource, viewer: DataSource
let computers = 0
const open = (who: string) => createSource(env.authenticatedContext(`${who}${++computers}`, { email: `${who}@example.com`, email_verified: true }).firestore() as unknown as Firestore, `${who}@example.com`)
beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-fees', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }) })
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    for (const role of ['admin', 'accountant', 'viewer']) await setDoc(doc(c.firestore() as unknown as Firestore, 'members', `${role}@example.com`), { email: `${role}@example.com`, name: role, role, active: true })
  })
  admin = open('admin'); accounts = open('accountant'); second = open('accountant'); viewer = open('viewer')
})

const charge = (month: string, amount = 500): Charge => ({ name: 'মাসিক বেতন', month, monthly: true, full: amount, amount, off: 0, paid: 0 })
const months = { '2026-11_p': charge('2026-11'), '2026-12_p': charge('2026-12') }
const payment = (studentId: string, lines: NewPayment['lines'], more: Partial<NewPayment> = {}): NewPayment => ({ studentId, name: 'মুহাম্মদ', className: 'নূরানী', roll: 1, method: 'cash', reference: '', byName: 'হিসাবরক্ষক', advance: {}, lines, ...more })
const account = async (id: string): Promise<WithId<FeeAccount>> => (await admin.allFees()).accounts.find((a) => a.id === id)!
const history = (s: DataSource, studentId: string) => new Promise<WithId<Payment>[]>((ok, no) => { const stop = s.watchPayments({ studentId }, (r) => { ok(r); setTimeout(() => stop()) }, no) })
const correct = async () => { const { accounts: a, payments } = await admin.allFees(); expect(checkAccounts(a, payments)).toEqual([]) }

it('charges many students in one commit, and never twice', async () => {
  const list = Array.from({ length: ACCOUNTS_AT_ONCE }, (_, i) => ({ id: String(260001 + i), add: months }))
  await Promise.all([accounts.changeCharges(list, 'ডিসেম্বর'), second.changeCharges(list, 'ডিসেম্বর')])
  const { accounts: all } = await admin.allFees()
  expect(all).toHaveLength(ACCOUNTS_AT_ONCE)
  expect(all.every((a) => a.due === 1000 && Object.keys(a.charges).length === 2)).toBe(true)
  await expect(viewer.changeCharges(list, 'x')).rejects.toMatchObject({ code: 'permission-denied' })
})

it('gives two people taking payments together different receipt numbers and correct balances', async () => {
  const ids = ['260001', '260002', '260003', '260004', '260005', '260006']
  await accounts.changeCharges(ids.map((id) => ({ id, add: months })), 'x')
  const taken = await Promise.all(ids.map((id, i) => (i % 2 ? accounts : second).takePayment(payment(id, [{ key: '2026-11_p', amount: 500 }, { key: '2026-12_p', amount: 200 }]))))
  expect(taken.map((p) => Number(p.id.slice(5))).sort()).toEqual([1, 2, 3, 4, 5, 6])
  expect(taken.every((p) => p.amount === 700 && p.dueAfter === 300)).toBe(true)
  for (const id of ids) expect(await account(id)).toMatchObject({ paid: 700, due: 300 })
  await correct()
})

it('takes the same fee only once when two people try', async () => {
  await accounts.changeCharges([{ id: '260001', add: months }], 'x')
  const tries = await Promise.allSettled([accounts, second].map((s) => s.takePayment(payment('260001', [{ key: '2026-11_p', amount: 500 }]))))
  expect(tries.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected'])
  expect((tries.find((r) => r.status === 'rejected') as PromiseRejectedResult).reason).toBeInstanceOf(ChangedError)
  expect(await account('260001')).toMatchObject({ paid: 500, due: 500 })
  expect(await history(viewer, '260001')).toHaveLength(1)
  await correct()
})

it('takes a month in advance, and cancelling gives everything back', async () => {
  await accounts.changeCharges([{ id: '260001', add: { '2026-12_p': charge('2026-12') } }], 'x')
  const p = await accounts.takePayment(payment('260001', [{ key: '2026-12_p', amount: 500 }, { key: '2099-01_p', amount: 500 }], { advance: { '2099-01_p': charge('2099-01'), '2099-02_p': charge('2099-02') }, method: 'bkash', reference: 'TX1' }))
  expect(await account('260001')).toMatchObject({ charged: 1000, paid: 1000, due: 0 })
  await expect(accounts.cancelPayment(p.id, 'ভুল')).rejects.toMatchObject({ code: 'permission-denied' })
  await admin.cancelPayment(p.id, 'ভুল শিক্ষার্থী')
  expect(await account('260001')).toMatchObject({ charged: 500, paid: 0, due: 500 })
  expect((await history(viewer, '260001'))[0]).toMatchObject({ cancelReason: 'ভুল শিক্ষার্থী', amount: 1000 })
  await expect(admin.cancelPayment(p.id, 'আবার')).rejects.toBeInstanceOf(ChangedError)
  expect((await admin.recentAudit(1))[0]).toMatchObject({ action: 'cancel', target: `payments/${p.id}` })
  await correct()
})

it('lets an admin reduce fees, and refuses more than is unpaid', async () => {
  await accounts.changeCharges([{ id: '260001', add: months }], 'x')
  await accounts.takePayment(payment('260001', [{ key: '2026-11_p', amount: 300 }]))
  await expect(accounts.discountFee('260001', { key: '2026-12_p', off: 100, reason: 'গরিব', always: true }, 'x')).rejects.toMatchObject({ code: 'permission-denied' })
  await admin.discountFee('260001', { key: '2026-12_p', off: 100, reason: 'গরিব', always: true }, 'x')
  await expect(admin.discountFee('260001', { key: '2026-11_p', off: 201, reason: 'x', always: false }, 'x')).rejects.toBeInstanceOf(ChangedError)
  expect(await account('260001')).toMatchObject({ off: 100, due: 600, discounts: { p: { off: 100, reason: 'গরিব' } } })
  await admin.discountFee('260001', { end: 'p' }, 'x')
  expect((await account('260001')).discounts).toEqual({})
  await admin.changeCharges([{ id: '260001', amounts: { '2026-12_p': { amount: 400, full: 400 }, '2026-11_p': { amount: 1, full: 1 } } }], 'x')
  expect(await account('260001')).toMatchObject({ charged: 900, due: 500 })
  await correct()
})

it('drops a deleted fee for an admin only, and a receipt of it can still be cancelled', async () => {
  await accounts.changeCharges([{ id: '260001', add: months }, { id: '260002', add: months }], 'x')
  const p = await accounts.takePayment(payment('260001', [{ key: '2026-11_p', amount: 400 }]))
  const list = ['260001', '260002'].map((id) => ({ id, drop: ['p'] }))
  await expect(accounts.changeCharges(list, 'x')).rejects.toMatchObject({ code: 'permission-denied' })
  await admin.changeCharges(list, 'x')
  expect(await account('260001')).toMatchObject({ charged: 400, paid: 400, due: 0 })
  expect(await account('260002')).toMatchObject({ charges: {}, charged: 0, due: 0 })
  await expect(accounts.takePayment(payment('260001', [{ key: '2026-11_p', amount: 100 }]))).rejects.toBeInstanceOf(ChangedError)
  await correct()
  await admin.cancelPayment(p.id, 'x')
  expect(await account('260001')).toMatchObject({ charges: {}, paid: 0, due: 0 })
  await correct()
})
