// Notices, and the dashboard's look back, through the app's own data layer and forged writes against the real rules.
import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, serverTimestamp, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createSource } from '@/data/firebase'
import { ChangedError, type DataSource } from '@/data/source'
import { todayInDhaka } from '@/domain/format'
import type { NewEntry, Notice, WithId } from '@/domain/schemas'

let env: RulesTestEnvironment
let admin: DataSource, office: DataSource, second: DataSource, accounts: DataSource, viewer: DataSource
let computers = 0
const dbOf = (who: string) => env.authenticatedContext(`${who}${++computers}`, { email: `${who}@example.com`, email_verified: true }).firestore() as unknown as Firestore
const open = (who: string) => createSource(dbOf(who), `${who}@example.com`)
beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-notices', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }) })
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore() as unknown as Firestore
    for (const role of ['admin', 'accountant', 'office', 'viewer']) await setDoc(doc(db, 'members', `${role}@example.com`), { email: `${role}@example.com`, name: role, role, active: true })
    await setDoc(doc(db, 'funds', 'f1'), { name: 'f1', restricted: false, active: true })
  })
  admin = open('admin'); office = open('office'); second = open('office'); accounts = open('accountant'); viewer = open('viewer')
})
const draft: Omit<Notice, 'number'> = { title: 'ছুটি', body: 'মাদ্রাসা\nবন্ধ থাকবে।', on: '2026-12-31', hijriShift: 0, signedBy: 'মুহতামিম', state: 'draft' }
const denied = { code: 'permission-denied' }
const YEAR = todayInDhaka().slice(0, 4)
const YY = YEAR.slice(2)
/** Watches until `ok` is satisfied. */
const until = (ok: (r: WithId<Notice>[]) => boolean, s = viewer) => new Promise<WithId<Notice>[]>((done, no) => { const stop = s.watch('notices', (r) => { if (ok(r)) { done(r); setTimeout(() => stop()) } }, no) })
const one = async (id: string, ok: (n: WithId<Notice>) => boolean = () => true) => (await until((r) => r.some((n) => n.id === id && n.updatedAt && ok(n)))).find((n) => n.id === id)!

it('numbers a notice when it is first published, and keeps the number', async () => {
  const id = await office.saveNotice(null, draft)
  const first = await one(id)
  expect(first).toMatchObject({ ...draft, number: '' })
  await office.saveNotice(id, { ...draft, state: 'published' }, first.updatedAt)
  const second = await one(id, (n) => n.state === 'published')
  expect(second.number).toBe(`${YEAR}/001`)
  await office.saveNotice(id, { ...draft, title: 'ছুটির নোটিশ', state: 'archived' }, second.updatedAt)
  const third = await one(id, (n) => n.state === 'archived')
  expect(third).toMatchObject({ title: 'ছুটির নোটিশ', number: `${YEAR}/001` })
  await office.saveNotice(id, { ...draft, state: 'published' }, third.updatedAt)
  expect((await one(id, (n) => n.state === 'published')).number).toBe(`${YEAR}/001`)
  await office.saveNotice(null, { ...draft, state: 'published' })
  expect((await until((r) => r.length === 2 && r.every((n) => n.number))).map((n) => n.number).sort()).toEqual([`${YEAR}/001`, `${YEAR}/002`])
  expect((await admin.recentAudit(10)).map((l) => l.action)).toEqual(['create', 'update', 'update', 'update', 'create'])
})
it('gives people publishing together different numbers', async () => {
  await Promise.all([office, second, admin, office, second].map((s) => s.saveNotice(null, { ...draft, state: 'published' })))
  expect((await until((r) => r.length === 5)).map((n) => n.number).sort()).toEqual([1, 2, 3, 4, 5].map((n) => `${YEAR}/00${n}`))
})
it('refuses to overwrite a newer version', async () => {
  const id = await office.saveNotice(null, draft)
  const { updatedAt } = await one(id)
  await second.saveNotice(id, { ...draft, title: 'নতুন' }, updatedAt)
  await expect(office.saveNotice(id, { ...draft, title: 'পুরোনো' }, updatedAt)).rejects.toBeInstanceOf(ChangedError)
  expect((await one(id, (n) => n.title !== 'ছুটি')).title).toBe('নতুন')
})
it('is written by the office and admins only; an admin deletes and restores', async () => {
  for (const s of [accounts, viewer]) for (const state of ['draft', 'published'] as const) await expect(s.saveNotice(null, { ...draft, state })).rejects.toMatchObject(denied)
  const id = await office.saveNotice(null, { ...draft, state: 'published' })
  await expect(office.setTrashed('notices', id, true, 'x')).rejects.toMatchObject(denied)
  await admin.setTrashed('notices', id, true, 'x')
  const gone = await one(id, (n) => !!n.deletedAt)
  await expect(office.saveNotice(id, { ...draft, state: 'published' }, gone.updatedAt)).rejects.toBeTruthy()
  await admin.setTrashed('notices', id, false, 'x')
  expect((await one(id, (n) => !n.deletedAt)).number).toBe(`${YEAR}/001`)
  // The number of a deleted notice is not given out again.
  await office.saveNotice(null, { ...draft, state: 'published' })
  expect((await until((r) => r.length === 2)).map((n) => n.number).sort()).toEqual([`${YEAR}/001`, `${YEAR}/002`])
})
it('refuses forged numbers, states and shapes', async () => {
  const db = dbOf('office')
  const put = (id: string, data: object, counter?: object) => {
    const log = doc(collection(db, 'auditLog'))
    const b = writeBatch(db)
    b.set(doc(db, 'notices', id), { ...draft, number: '', ...data, updatedAt: serverTimestamp(), auditId: log.id })
    b.set(log, { at: serverTimestamp(), by: 'office@example.com', action: 'create', target: `notices/${id}`, summary: 't' })
    if (counter) b.set(doc(db, 'counters', `notices-${YY}`), counter)
    return b.commit()
  }
  const n1 = `${YEAR}/001`
  await assertSucceeds(put('ok', {}))
  await assertFails(put('a', { number: n1 }))
  await assertFails(put('a', { state: 'published' }))
  await assertFails(put('a', { state: 'published', number: n1 }))
  await assertFails(put('a', { state: 'published', number: `${YEAR}/002` }, { last: 1, notice: 'a' }))
  await assertFails(put('a', { state: 'published', number: `${YEAR}/002` }, { last: 2, notice: 'a' }))
  await assertFails(put('a', { state: 'published', number: n1 }, { last: 1, notice: 'b' }))
  await assertFails(put('a', {}, { last: 1, notice: 'a' }))
  await assertFails(put('a', { state: 'archived', number: n1 }, { last: 1, notice: 'a' }))
  await assertFails(put('a', { state: 'secret' }))
  await assertFails(put('a', { title: '' }))
  await assertFails(put('a', { body: 'x'.repeat(6001) }))
  await assertFails(put('a', { hijriShift: 3 }))
  await assertFails(put('a', { extra: 1 }))
  await assertSucceeds(put('a', { state: 'published', number: n1 }, { last: 1, notice: 'a' }))
  await assertFails(put('a', { state: 'draft', number: '' }))
  await assertFails(put('a', { state: 'published', number: `${YEAR}/009` }))
  await assertFails(put('b', { state: 'published', number: n1 }))
  await assertFails(setDoc(doc(db, 'counters', `notices-${YY}`), { last: 2, notice: 'a' }))
  await assertFails(deleteDoc(doc(db, 'notices', 'a')))
  await assertFails(getDoc(doc(dbOf('stranger'), 'notices', 'a')))
})

it('reads past months once, completes a partial copy, and sees receipts cancelled later', async () => {
  const gift = (amount: number, on: string): NewEntry => ({ kind: 'donation', fundId: 'f1', fundName: 'f1', donorId: '', name: 'ক', categoryId: '', category: '', note: '', amount, method: 'cash', reference: '', on, byName: 'ক' })
  const a = await accounts.recordMoney(gift(100, '2026-10-05'))
  await accounts.recordMoney(gift(200, '2026-11-30'))
  await accounts.recordMoney(gift(400, '2026-12-01'))
  const sum = async () => (await viewer.pastMoney('2026-07-01', '2026-11-31')).entries.filter((e) => !e.cancelledOn).reduce((s, e) => s + e.amount, 0)
  expect(await sum()).toBe(300)
  await accounts.recordMoney(gift(1000, '2026-11-02'))
  expect(await sum()).toBe(1300)
  await admin.cancelMoney(a.id, 'ভুল')
  expect(await sum()).toBe(1200)
  await expect(open('stranger').pastMoney('2026-07-01', '2026-11-31')).rejects.toMatchObject(denied)
})
