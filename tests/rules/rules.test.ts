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
    await assertFails(getDocs(collection(as('admin'), 'donations')))
    await assertFails(setDoc(doc(as('admin'), 'donations', 'p'), { amount: 1 }))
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
  it('takes a small logo and signature in the profile, and nothing else', async () => {
    const profile = { nameBn: 'ম', nameEn: '', addressBn: '', phone: '', email: '', established: '', registrationNo: '' }
    const put = (more: object, who = 'admin') => save(as(who), who, 'settings', 'profile', { ...profile, ...more })
    await assertSucceeds(put({ logo: 'data:image/jpeg;base64,x', signature: '' }))
    await assertFails(put({ logo: 'x'.repeat(60001) }))
    await assertFails(put({ signature: 5 }))
    await assertFails(put({ stamp: 'x' }))
    await assertFails(put({ logo: 'x' }, 'office'))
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

describe('students', () => {
  const student = {
    nameBn: 'ক', nameEn: '', birthDate: '', bloodGroup: '', fatherName: 'খ', motherName: '', guardianName: '', phone: '01700000010', address: '', classId: 'c1',
    sessionId: 's1', roll: 1, residential: true, admittedOn: '2026-03-28', leftOn: '', consentOn: '', thumb: '',
  }
  type StudentOpts = { last?: number; data?: object; photo?: object; action?: string }
  const put = (who: string, id: string, o: StudentOpts = {}) => {
    const db = as(who)
    const log = doc(collection(db, 'auditLog'))
    const b = writeBatch(db)
    if (o.last) b.set(doc(db, 'counters', 'students-26'), { last: o.last })
    b.set(doc(db, 'students', id), { ...student, updatedAt: serverTimestamp(), auditId: log.id, ...o.data })
    if (o.photo) b.set(doc(db, 'studentPhotos', id), { auditId: log.id, ...o.photo })
    b.set(log, { at: serverTimestamp(), by: mail(who), action: o.action ?? 'create', target: `students/${id}`, summary: 't' })
    return b.commit()
  }
  const file = (who: string, id: string, data: object = {}) => {
    const db = as(who)
    const log = doc(collection(db, 'auditLog'))
    const b = writeBatch(db)
    b.set(doc(db, 'studentFiles', id), { studentId: '260001', name: 'scan', data: 'data:image/jpeg;base64,x', updatedAt: serverTimestamp(), auditId: log.id, ...data })
    b.set(log, { at: serverTimestamp(), by: mail(who), action: 'create', target: `studentFiles/${id}`, summary: 't' })
    return b.commit()
  }

  it('are saved by office and admin, and seen by all staff', async () => {
    for (const r of ['accountant', 'viewer', 'stranger']) await assertFails(put(r, '260001', { last: 1 }))
    await assertSucceeds(put('office', '260001', { last: 1, photo: { data: 'x' } }))
    await assertSucceeds(put('admin', '260001', { data: { roll: 2 }, action: 'update' }))
    for (const r of ROLES) await assertSucceeds(getDocs(collection(as(r), 'students')))
    await assertFails(getDocs(collection(as('stranger'), 'students')))
  })
  it('need a number from the counter, which only goes up', async () => {
    await assertFails(put('office', '260001'))
    await assertFails(put('office', '260005', { last: 4 }))
    await assertFails(put('office', 'abc', { last: 4 }))
    await assertSucceeds(put('office', '260004', { last: 4 }))
    await assertFails(put('office', '260003', { last: 3 }))
    await assertFails(setDoc(doc(as('accountant'), 'counters', 'students-26'), { last: 9 }))
  })
  it('refuse wrong values', async () => {
    for (const data of [{ nameBn: '' }, { phone: '12345' }, { roll: 0 }, { roll: 1.5 }, { bloodGroup: 'X' }, { birthDate: 'soon' }, { admittedOn: '' }, { classId: '' }, { extra: 1 }, { updatedAt: new Date(0) }, { thumb: 'x'.repeat(9001) }]) {
      await assertFails(put('office', '260001', { last: 1, data }))
    }
    await assertFails(put('office', '260001', { last: 1, photo: { data: 'x'.repeat(200001) } }))
  })
  it('may keep where a student was before a change', async () => {
    const earlier = [{ before: '2026-07', classId: 'c1', residential: false }]
    await assertSucceeds(put('office', '260001', { last: 1, data: { earlier } }))
    await assertSucceeds(put('office', '260001', { action: 'update' }))
    for (const wrong of ['x', Array(61).fill(earlier[0])]) await assertFails(put('office', '260001', { data: { earlier: wrong }, action: 'update' }))
  })
  it('take a photo only together with the student', async () => {
    await assertSucceeds(put('office', '260001', { last: 1 }))
    await assertFails(setDoc(doc(as('office'), 'studentPhotos', '260001'), { data: 'x', auditId: 'none' }))
  })
  it('go to the Trash by an admin only', async () => {
    await assertSucceeds(put('office', '260001', { last: 1 }))
    const move = (who: string) => {
      const db = as(who)
      const log = doc(collection(db, 'auditLog'))
      const b = writeBatch(db)
      b.update(doc(db, 'students', '260001'), { deletedAt: serverTimestamp(), updatedAt: serverTimestamp(), auditId: log.id })
      b.set(log, { at: serverTimestamp(), by: mail(who), action: 'delete', target: 'students/260001', summary: 't' })
      return b.commit()
    }
    await assertFails(move('office'))
    await assertSucceeds(move('admin'))
  })
  it('keep scans to office and admin, for a real student, unedited', async () => {
    await assertSucceeds(put('office', '260001', { last: 1 }))
    await assertSucceeds(file('office', 'f'))
    await assertFails(file('office', 'f'))
    await assertFails(file('office', 'g', { studentId: '269999' }))
    await assertFails(file('accountant', 'g'))
    for (const r of ['accountant', 'viewer']) await assertFails(getDocs(collection(as(r), 'studentFiles')))
    await assertSucceeds(getDocs(collection(as('office'), 'studentFiles')))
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

describe('money', () => {
  const account = (more: object = {}) => ({ charges: { a: { paid: 0 } }, discounts: {}, charged: 500, off: 0, paid: 0, due: 500, updatedAt: serverTimestamp(), ...more })
  const receipt = (who: string, more: object = {}) => ({ studentId: '260001', name: 'ম', className: 'c', roll: 1, lines: [{}], amount: 500, dueAfter: 0, method: 'cash', reference: '', paidOn: '2026-12-31', by: mail(who), byName: who, at: serverTimestamp(), ...more })
  type Parts = { counter?: object | null; receipt?: object | null; account?: object | null; id?: string; action?: string }
  /** A whole payment in one commit; parts can be left out or bent. */
  const take = (who: string, p: Parts = {}) => {
    const db = as(who)
    const b = writeBatch(db)
    const log = doc(collection(db, 'auditLog'))
    const id = p.id ?? 'F-26-00001'
    if (p.counter !== null) b.set(doc(db, 'counters', 'fees-26'), { last: 1, receipt: id, ...p.counter })
    if (p.receipt !== null) b.set(doc(db, 'payments', id), { ...receipt(who, p.receipt), auditId: log.id })
    if (p.account !== null) b.set(doc(db, 'feeAccounts', '260001'), { ...account({ paid: 500, due: 0, ...p.account }), auditId: log.id })
    b.set(log, { at: serverTimestamp(), by: mail(who), action: p.action ?? 'create', target: `payments/${id}`, summary: '' })
    return b.commit()
  }
  const charge = (who: string, data: object, target = 'feeAccounts') => {
    const db = as(who)
    const b = writeBatch(db)
    const log = doc(collection(db, 'auditLog'))
    b.set(doc(db, 'feeAccounts', '260001'), { ...account(data), auditId: log.id })
    b.set(log, { at: serverTimestamp(), by: mail(who), action: 'update', target, summary: '' })
    return b.commit()
  }
  const cancel = (who: string, more: object = {}, acc: object = {}) => {
    const db = as(who)
    const b = writeBatch(db)
    const log = doc(collection(db, 'auditLog'))
    b.update(doc(db, 'payments', 'F-26-00001'), { cancelledOn: '2026-12-31', cancelledBy: mail(who), cancelReason: 'ভুল', auditId: log.id, ...more })
    b.set(doc(db, 'feeAccounts', '260001'), { ...account(acc), auditId: log.id })
    b.set(log, { at: serverTimestamp(), by: mail(who), action: 'cancel', target: 'payments/F-26-00001', summary: '' })
    return b.commit()
  }

  it('is taken by accountants and admins only, and read by all staff', async () => {
    for (const r of ['office', 'viewer', 'left', 'stranger']) await assertFails(take(r))
    await assertSucceeds(take('accountant'))
    for (const r of ROLES) { await assertSucceeds(getDocs(collection(as(r), 'payments'))); await assertSucceeds(getDocs(collection(as(r), 'feeAccounts'))) }
    await assertFails(getDocs(collection(as('stranger'), 'payments')))
  })
  it('needs number, receipt, balance and log together, all agreeing', async () => {
    await assertFails(take('accountant', { counter: null }))
    await assertFails(take('accountant', { receipt: null }))
    await assertFails(take('accountant', { account: null }))
    await assertFails(take('accountant', { counter: { last: 2 } }))
    await assertFails(take('accountant', { id: 'F-26-00002', counter: { last: 2 } }))
    await assertFails(take('accountant', { account: { paid: 400, due: 100 } }))
    await assertFails(take('accountant', { account: { due: 100 } }))
    await assertFails(take('accountant', { receipt: { amount: 400 } }))
    await assertFails(take('accountant', { receipt: { studentId: '260002' } }))
    await assertFails(take('accountant', { receipt: { by: mail('admin') } }))
    await assertFails(take('accountant', { receipt: { amount: -500 } }))
    await assertFails(take('accountant', { receipt: { extra: 1 } }))
    await assertFails(take('accountant', { action: 'update' }))
    await assertSucceeds(take('accountant'))
    await assertFails(take('accountant'))
  })
  it('never changes a balance without a receipt', async () => {
    await assertSucceeds(charge('accountant', {}))
    for (const r of ['accountant', 'admin']) await assertFails(charge(r, { paid: 500, due: 0 }))
    await assertSucceeds(take('accountant'))
    for (const r of ['accountant', 'admin']) await assertFails(charge(r, {}))
  })
  it('lets only an admin lower a charge or give a discount', async () => {
    await assertFails(charge('office', {}))
    await assertSucceeds(charge('accountant', {}))
    for (const less of [{ off: 100, due: 400 }, { charged: 400, due: 400 }, { charges: {} }, { discounts: { p: { off: 1 } } }]) {
      await assertFails(charge('accountant', less))
      await assertSucceeds(charge('admin', less, 'feeAccounts/260001'))
      await assertSucceeds(charge('admin', {}))
    }
    await assertFails(charge('admin', { due: 1 }))
    await assertFails(charge('admin', { off: 600, due: -100 }))
    await assertSucceeds(charge('accountant', { charges: { a: {}, b: {} }, charged: 900, due: 900 }))
  })
  it('is cancelled once, by an admin, with a reason, and never edited or erased', async () => {
    await assertSucceeds(take('accountant'))
    await assertFails(cancel('accountant'))
    await assertFails(cancel('admin', { cancelReason: '' }))
    await assertFails(cancel('admin', { amount: 1 }))
    await assertFails(cancel('admin', {}, { paid: 500, due: 0 }))
    await assertFails(cancel('admin', {}, { paid: 100, due: 400 }))
    await assertSucceeds(cancel('admin'))
    await assertFails(cancel('admin'))
    for (const c of ['payments/F-26-00001', 'feeAccounts/260001', 'counters/fees-26']) await assertFails(deleteDoc(doc(as('admin'), c)))
    await assertFails(setDoc(doc(as('admin'), 'counters', 'fees-26'), { last: 2, receipt: 'F-26-00001' }))
    await assertFails(setDoc(doc(as('admin'), 'counters', 'fees-26'), { last: 0, receipt: 'F-26-00000' }))
  })
  it('takes fee rates from admins only', async () => {
    const plan = { name: 'ম', sessionId: 's', kind: 'monthly', month: '2026-12', who: 'all', rates: { c1: 500 }, active: true }
    await assertSucceeds(save(as('admin'), 'admin', 'feePlans', 'p', plan))
    await assertFails(save(as('accountant'), 'accountant', 'feePlans', 'p', plan))
    await assertFails(save(as('admin'), 'admin', 'feePlans', 'p', { ...plan, kind: 'weekly' }))
    await assertFails(save(as('admin'), 'admin', 'feePlans', 'p', { ...plan, kind: 'once' }))
    await assertSucceeds(save(as('admin'), 'admin', 'feePlans', 'p', { ...plan, rates: { c1: 600 } }))
  })
})
