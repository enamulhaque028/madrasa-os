// Donations, income and expenses through the app's own data layer, and forged writes, against the real rules.
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, deleteField, doc, serverTimestamp, setDoc, updateDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createSource } from '@/data/firebase'
import { ChangedError, type DataSource } from '@/data/source'
import { fundTotals } from '@/domain/ledger'
import type { Donor, Entry, NewEntry, WithId } from '@/domain/schemas'

let env: RulesTestEnvironment
let admin: DataSource, accounts: DataSource, second: DataSource, office: DataSource, viewer: DataSource
let computers = 0
const dbOf = (who: string) => env.authenticatedContext(`${who}${++computers}`, { email: `${who}@example.com`, email_verified: true }).firestore() as unknown as Firestore
const open = (who: string) => createSource(dbOf(who), `${who}@example.com`)
// Real ids are random and may begin with a digit.
const FUNDS = ['f1', '2Zakat9', 'f3', 'f4', 'f5', 'f6']
beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-ledger', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }) })
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore() as unknown as Firestore
    for (const role of ['admin', 'accountant', 'office', 'viewer']) await setDoc(doc(db, 'members', `${role}@example.com`), { email: `${role}@example.com`, name: role, role, active: true })
    for (const id of FUNDS) await setDoc(doc(db, 'funds', id), { name: id, restricted: false, active: true })
    await setDoc(doc(db, 'funds', 'off'), { name: 'off', restricted: false, active: false })
    await setDoc(doc(db, 'expenseCategories', 'e1'), { name: 'খাবার', active: true })
    await setDoc(doc(db, 'feeAccounts', '260001'), { charges: {}, discounts: {}, charged: 700, off: 0, paid: 700, due: 0 })
  })
  admin = open('admin'); accounts = open('accountant'); second = open('accountant'); office = open('office'); viewer = open('viewer')
})

const entry = (e: Partial<NewEntry> = {}): NewEntry => ({ kind: 'donation', fundId: 'f1', fundName: 'সাধারণ', donorId: '', name: 'করিম', categoryId: '', category: '', note: '', amount: 500, method: 'cash', reference: '', on: '2026-12-31', byName: 'হিসাবরক্ষক', ...e })
const spend = (amount: number, e: Partial<NewEntry> = {}) => entry({ kind: 'expense', categoryId: 'e1', category: 'খাবার', amount, ...e })
const karim: Donor = { name: 'করিম', phone: '01700000010', address: '', note: '' }
const list = (which: Parameters<DataSource['watchMoney']>[0] = { from: '2026-01-01', to: '2026-12-31' }) => new Promise<WithId<Entry>[]>((ok, no) => { const stop = viewer.watchMoney(which, (r) => { ok(r); setTimeout(() => stop()) }, no) })
const denied = { code: 'permission-denied' }

it('gives people working together different numbers, and every balance is income minus expenses', async () => {
  const saved = await Promise.all([
    accounts.recordMoney(entry({ amount: 5000, fundId: '2Zakat9' })), second.recordMoney(entry({ amount: 300 })), admin.recordMoney(entry({ amount: 200, fundId: 'f6' })),
    accounts.recordMoney(entry({ kind: 'income', categoryId: 'rent', name: '', amount: 1000 })), second.recordMoney(spend(1200, { fundId: '2Zakat9' })), accounts.recordMoney(spend(1500)),
  ])
  expect(saved.map((e) => e.id.slice(0, 1) + Number(e.id.slice(5))).sort()).toEqual(['D1', 'D2', 'D3', 'E1', 'E2', 'I1'])
  const { funds, fees } = await viewer.balances(FUNDS)
  expect(funds).toEqual({ f1: -200, '2Zakat9': 3800, f3: 0, f4: 0, f5: 0, f6: 200 })
  expect(fees).toBe(700)
  const rows = await list()
  expect(rows).toHaveLength(6)
  expect(fundTotals(rows)).toEqual({ f1: -200, '2Zakat9': 3800, f6: 200 })
  expect(await admin.fundUsed('f1')).toBe(true)
  expect(await admin.fundUsed('f3')).toBe(false)
})

it('adds a new donor together with the donation, and lists that donor\'s donations', async () => {
  const first = await accounts.recordMoney(entry(), karim)
  expect(first.donorId).not.toBe('')
  await accounts.recordMoney(entry({ donorId: first.donorId, amount: 900 }))
  await accounts.recordMoney(entry({ name: 'নাম প্রকাশে অনিচ্ছুক' }))
  expect((await list({ donorId: first.donorId })).map((e) => e.amount)).toEqual([900, 500])
  expect((await admin.recentAudit(9)).filter((a) => a.target === `donors/${first.donorId}`)).toHaveLength(1)
  await expect(accounts.recordMoney(entry({ donorId: 'nobody' }))).rejects.toMatchObject(denied)
})

it('lets money staff keep donors, and only an admin delete and restore one', async () => {
  const { donorId } = await accounts.recordMoney(entry(), karim)
  await accounts.save('donors', donorId, { ...karim, note: 'প্রতি মাসে দেন' }, 'করিম')
  for (const s of [office, viewer]) await expect(s.save('donors', null, karim, 'x')).rejects.toMatchObject(denied)
  await expect(accounts.setTrashed('donors', donorId, true, 'x')).rejects.toMatchObject(denied)
  await admin.setTrashed('donors', donorId, true, 'x')
  await admin.setTrashed('donors', donorId, false, 'x')
})

it('cancels once, by an admin, with a reason, and the fund gets it back', async () => {
  await accounts.recordMoney(entry({ amount: 5000 }))
  const e = await accounts.recordMoney(spend(700))
  await expect(accounts.cancelMoney(e.id, 'ভুল')).rejects.toMatchObject(denied)
  await admin.cancelMoney(e.id, 'দুইবার লেখা')
  expect((await admin.balances(['f1'])).funds).toEqual({ f1: 5000 })
  expect((await list()).find((r) => r.id === e.id)).toMatchObject({ cancelReason: 'দুইবার লেখা', amount: 700, cancelledBy: 'admin@example.com' })
  await expect(admin.cancelMoney(e.id, 'আবার')).rejects.toBeInstanceOf(ChangedError)
  expect((await admin.recentAudit(1))[0]).toMatchObject({ action: 'cancel', target: `ledger/${e.id}` })
})

it('refuses other staff, closed funds and unknown categories', async () => {
  for (const s of [office, viewer]) await expect(s.recordMoney(entry())).rejects.toMatchObject(denied)
  await expect(accounts.recordMoney(entry({ fundId: 'off' }))).rejects.toMatchObject(denied)
  await expect(accounts.recordMoney(entry({ fundId: 'none' }))).rejects.toMatchObject(denied)
  await expect(accounts.recordMoney(spend(5, { categoryId: 'none' }))).rejects.toMatchObject(denied)
  await expect(accounts.recordMoney(entry({ kind: 'income', categoryId: 'e1' }))).rejects.toMatchObject(denied)
})

it('refuses forged entries, edits and erasing', async () => {
  const db = dbOf('accountant')
  /** The same commit as the app makes, with something changed. */
  const forge = (over: object = {}, { id = 'D-26-00001', counter = 'D-26', last = 1, receipt = id }: { id?: string; counter?: string; last?: number; receipt?: string } = {}) => {
    const log = doc(collection(db, 'auditLog'))
    const b = writeBatch(db)
    b.set(doc(db, 'counters', counter), { last, receipt })
    b.set(doc(db, 'ledger', id), { ...entry(), by: 'accountant@example.com', at: serverTimestamp(), change: { f1: 500 }, auditId: log.id, ...over })
    b.set(log, { at: serverTimestamp(), by: 'accountant@example.com', action: 'create', target: `ledger/${id}`, summary: 't' })
    return b.commit()
  }
  for (const over of [{ change: { f1: 5000 } }, { change: { f1: -500 } }, { change: {} }, { change: { f1: 500, f3: 9 } }, { change: { f3: 500 } }, { amount: 0, change: { f1: 0 } }, { amount: 1.5, change: { f1: 1.5 } }, { kind: 'expense' }, { by: 'admin@example.com' }, { on: 'x' }, { extra: 1 }, { cancelledOn: '2026-12-31' }]) await assertFails(forge(over))
  await assertFails(forge({}, { id: 'D-26-00002' }))
  await assertFails(forge({}, { id: 'D-26-00002', last: 2 }))
  await assertFails(forge({}, { receipt: 'D-26-00009' }))
  await assertFails(forge({}, { counter: 'I-26' }))
  await assertFails(setDoc(doc(db, 'counters', 'D-26'), { last: 1, receipt: 'D-26-00001' }))
  await assertSucceeds(forge())
  await assertFails(forge())
  const boss = dbOf('admin')
  await assertFails(updateDoc(doc(boss, 'ledger', 'D-26-00001'), { amount: 9 }))
  await assertFails(deleteDoc(doc(boss, 'ledger', 'D-26-00001')))
  /** Cancelling without taking the money out of the fund, or while changing the amount. */
  for (const over of [{}, { change: deleteField(), amount: 1 }, { change: deleteField(), cancelReason: '' }]) {
    const log = doc(collection(boss, 'auditLog'))
    const b = writeBatch(boss)
    b.update(doc(boss, 'ledger', 'D-26-00001'), { cancelledOn: '2026-12-31', cancelledBy: 'admin@example.com', cancelReason: 'x', auditId: log.id, ...over })
    b.set(log, { at: serverTimestamp(), by: 'admin@example.com', action: 'cancel', target: 'ledger/D-26-00001', summary: 't' })
    await assertFails(b.commit())
  }
})
