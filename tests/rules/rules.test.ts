import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, serverTimestamp, setDoc, writeBatch, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment
const ROLES = ['admin', 'accountant', 'office', 'viewer'] as const
const mail = (who: string) => `${who}@example.com`
const as = (who: string, verified = true) =>
  env.authenticatedContext(who, { email: mail(who), email_verified: verified }).firestore() as unknown as Firestore
const anon = () => env.unauthenticatedContext().firestore() as unknown as Firestore

const fund = { name: 'Zakat', restricted: true, active: true }
const member = (who: string, role = 'office') => ({ email: mail(who), name: who, role, active: true })

type Opts = { by?: string; target?: string; auditId?: string; at?: unknown }
function save(db: Firestore, who: string, coll: string, id: string, data: object, o: Opts = {}) {
  const log = doc(collection(db, 'auditLog'))
  const b = writeBatch(db)
  b.set(doc(db, coll, id), { ...data, auditId: o.auditId ?? log.id })
  b.set(log, { at: o.at ?? serverTimestamp(), by: o.by ?? mail(who), action: 'create', target: o.target ?? `${coll}/${id}`, summary: 't' })
  return b.commit()
}

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-madrasa', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore() as unknown as Firestore
    for (const r of ROLES) await setDoc(doc(db, 'members', mail(r)), { ...member(r, r), auditId: 'seed' })
    await setDoc(doc(db, 'members', mail('left')), { ...member('left', 'admin'), active: false, auditId: 'seed' })
    await setDoc(doc(db, 'funds', 'f1'), { ...fund, auditId: 'seed' })
    await setDoc(doc(db, 'auditLog', 'old'), { by: mail('admin'), target: 'funds/f1' })
  })
})

describe('access', () => {
  it('refuses strangers, signed-out visitors, unverified emails and removed staff', async () => {
    for (const db of [anon(), as('stranger'), as('admin', false), as('left')]) {
      await assertFails(getDocs(collection(db, 'funds')))
      await assertFails(getDocs(collection(db, 'members')))
    }
  })
  it('lets every active member read set-up data', async () => {
    for (const r of ROLES) await assertSucceeds(getDocs(collection(as(r), 'funds')))
  })
  it('lets people look up only their own staff entry', async () => {
    await assertSucceeds(getDoc(doc(as('stranger'), 'members', mail('stranger'))))
    await assertFails(getDoc(doc(as('office'), 'members', mail('admin'))))
    await assertFails(getDocs(collection(as('office'), 'members')))
    await assertSucceeds(getDocs(collection(as('admin'), 'members')))
  })
  it('refuses collections that have no rules yet', async () => {
    await assertFails(getDocs(collection(as('admin'), 'students')))
    await assertFails(setDoc(doc(as('admin'), 'payments', 'p'), { amount: 1 }))
  })
})

describe('set-up data', () => {
  it('can be changed by an admin only', async () => {
    await assertSucceeds(save(as('admin'), 'admin', 'funds', 'f2', fund))
    for (const r of ['accountant', 'office', 'viewer']) await assertFails(save(as(r), r, 'funds', 'f2', fund))
  })
  it('refuses wrong shapes', async () => {
    const db = as('admin')
    await assertFails(save(db, 'admin', 'funds', 'x', { ...fund, extra: 1 }))
    await assertFails(save(db, 'admin', 'funds', 'x', { name: 'no flags' }))
    await assertFails(save(db, 'admin', 'funds', 'x', { ...fund, name: '' }))
    await assertFails(save(db, 'admin', 'sessions', 'x', { name: 's', startsOn: '2027-02-01', endsOn: '2027-01-01', active: true }))
    await assertFails(save(db, 'admin', 'classes', 'x', { name: 'c', department: 'd', order: 1.5, active: true }))
  })
  it('accepts every valid type', async () => {
    const db = as('admin')
    await assertSucceeds(save(db, 'admin', 'sessions', 'x', { name: 's', startsOn: '2027-01-01', endsOn: '2027-12-01', active: true }))
    await assertSucceeds(save(db, 'admin', 'classes', 'x', { name: 'c', department: 'd', order: 1, active: true }))
    await assertSucceeds(save(db, 'admin', 'expenseCategories', 'x', { name: 'c', active: true }))
    await assertSucceeds(save(db, 'admin', 'settings', 'profile', { nameBn: 'ম', nameEn: '', addressBn: '', phone: '', email: '', established: '', registrationNo: '' }))
  })
  it('is never deleted', () => assertFails(deleteDoc(doc(as('admin'), 'funds', 'f1'))))
})

describe('staff', () => {
  it('is managed by admins, but never their own entry', async () => {
    await assertSucceeds(save(as('admin'), 'admin', 'members', mail('new'), member('new')))
    await assertFails(save(as('admin'), 'admin', 'members', mail('admin'), member('admin', 'viewer')))
    await assertFails(save(as('office'), 'office', 'members', mail('office'), member('office', 'admin')))
    await assertFails(save(as('stranger'), 'stranger', 'members', mail('stranger'), member('stranger', 'admin')))
  })
  it('refuses unknown roles and mismatched emails', async () => {
    await assertFails(save(as('admin'), 'admin', 'members', mail('n'), member('n', 'owner')))
    await assertFails(save(as('admin'), 'admin', 'members', mail('n'), member('other')))
  })
})

describe('Trash', () => {
  /** `patch` adds to the change; `action` replaces the matching log entry. */
  const move = (who: string, id: string, trashed: boolean, o: { patch?: object; action?: string; coll?: string } = {}) => {
    const db = as(who)
    const coll = o.coll ?? 'funds'
    const log = doc(collection(db, 'auditLog'))
    const b = writeBatch(db)
    b.update(doc(db, coll, id), { deletedAt: trashed ? serverTimestamp() : deleteField(), auditId: log.id, ...o.patch })
    b.set(log, { at: serverTimestamp(), by: mail(who), action: o.action ?? (trashed ? 'delete' : 'restore'), target: `${coll}/${id}`, summary: 't' })
    return b.commit()
  }
  it('is for admins only, both ways', async () => {
    for (const r of ['accountant', 'office', 'viewer']) await assertFails(move(r, 'f1', true))
    await assertSucceeds(move('admin', 'f1', true))
    for (const r of ['accountant', 'office', 'viewer']) await assertFails(move(r, 'f1', false))
    await assertSucceeds(move('admin', 'f1', false))
  })
  it('changes nothing else, uses the server time and is logged as what it is', async () => {
    await assertFails(move('admin', 'f1', true, { patch: { name: 'other' } }))
    await assertFails(move('admin', 'f1', true, { patch: { deletedAt: new Date(0) } }))
    await assertFails(move('admin', 'f1', true, { action: 'update' }))
    await assertSucceeds(move('admin', 'f1', true))
    await assertFails(move('admin', 'f1', false, { patch: { name: 'other' } }))
    await assertFails(move('admin', 'f1', false, { action: 'update' }))
  })
  it('refuses edits, a second delete and a real delete of a deleted record', async () => {
    await assertSucceeds(move('admin', 'f1', true))
    await assertFails(save(as('admin'), 'admin', 'funds', 'f1', fund))
    await assertFails(move('admin', 'f1', true))
    await assertFails(deleteDoc(doc(as('admin'), 'funds', 'f1')))
  })
  it('refuses a new record that starts deleted, and deleting the madrasa details', async () => {
    await assertFails(save(as('admin'), 'admin', 'funds', 'new', { ...fund, deletedAt: serverTimestamp() }))
    await assertSucceeds(save(as('admin'), 'admin', 'settings', 'profile', { nameBn: 'ম', nameEn: '', addressBn: '', phone: '', email: '', established: '', registrationNo: '' }))
    await assertFails(move('admin', 'profile', true, { coll: 'settings' }))
  })
  it('takes access away from deleted staff until restored, and never from oneself', async () => {
    await assertFails(move('admin', mail('admin'), true, { coll: 'members' }))
    await assertSucceeds(move('admin', mail('office'), true, { coll: 'members' }))
    await assertFails(getDocs(collection(as('office'), 'funds')))
    await assertSucceeds(move('admin', mail('office'), false, { coll: 'members' }))
    await assertSucceeds(getDocs(collection(as('office'), 'funds')))
  })
})

describe('activity log', () => {
  it('is required for every change', async () => {
    const db = as('admin')
    await assertFails(setDoc(doc(db, 'funds', 'x'), { ...fund, auditId: 'none' }))
    await assertFails(save(db, 'admin', 'funds', 'x', fund, { auditId: 'old' }))
    await assertFails(save(db, 'admin', 'funds', 'x', fund, { target: 'funds/other' }))
    await assertFails(save(db, 'admin', 'funds', 'x', fund, { by: mail('office') }))
    await assertFails(save(db, 'admin', 'funds', 'x', fund, { at: new Date(0) }))
  })
  it('cannot be changed or removed, and only admins read it', async () => {
    await assertFails(setDoc(doc(as('admin'), 'auditLog', 'old'), { by: 'x' }))
    await assertFails(deleteDoc(doc(as('admin'), 'auditLog', 'old')))
    await assertFails(getDocs(collection(as('accountant'), 'auditLog')))
    await assertSucceeds(getDocs(collection(as('admin'), 'auditLog')))
  })
})
