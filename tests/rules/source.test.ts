// The app's own data layer against the real rules (Firestore emulator).
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createSource } from '@/data/firebase'
import { ChangedError, STUDENTS_AT_ONCE, type DataSource } from '@/data/source'
import type { Student, WithId } from '@/domain/schemas'

let env: RulesTestEnvironment
let admin: DataSource
let viewer: DataSource
const open = (who: string) => createSource(env.authenticatedContext(who, { email: `${who}@example.com`, email_verified: true }).firestore() as unknown as Firestore, `${who}@example.com`)
const rows = (s: DataSource) => new Promise<{ id: string; name: string; deletedAt?: Date }[]>((ok, no) => { const stop = s.watch('funds', (r) => { ok(r); setTimeout(() => stop()) }, no) })

beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-madrasa', firestore: { rules: readFileSync('firestore.rules', 'utf8') } }) })
afterAll(() => env.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    for (const role of ['admin', 'viewer']) await setDoc(doc(c.firestore() as unknown as Firestore, 'members', `${role}@example.com`), { email: `${role}@example.com`, name: role, role, active: true })
  })
  admin = open('admin'); viewer = open('viewer')
})

it('creates, edits and logs a record', async () => {
  await admin.save('funds', null, { name: 'যাকাত', restricted: true, active: true }, 'যাকাত')
  const [first] = await rows(admin)
  await admin.save('funds', first!.id, { name: 'যাকাত ফান্ড', restricted: true, active: true }, 'যাকাত ফান্ড')
  expect((await rows(viewer)).map((r) => r.name)).toEqual(['যাকাত ফান্ড'])
  const log = await admin.recentAudit(10)
  expect(log.map((l) => l.action)).toEqual(['update', 'create'])
  expect(log[0]!.at).toBeInstanceOf(Date)
})
it('saves the madrasa details and a staff member under fixed ids', async () => {
  await admin.save('settings', 'profile', { nameBn: 'ম', nameEn: '', addressBn: '', phone: '', email: '', established: '', registrationNo: '', logo: 'data:image/jpeg;base64,x', signature: '', feeFundId: '' }, 'ম')
  await admin.save('members', 'new@example.com', { email: 'new@example.com', name: 'N', role: 'office', active: true }, 'N')
  expect((await admin.recentAudit(10)).map((l) => l.target).sort()).toEqual(['members/new@example.com', 'settings/profile'])
})
it('reports a refused save', async () => {
  await expect(viewer.save('funds', null, { name: 'x', restricted: false, active: true }, 'x')).rejects.toMatchObject({ code: 'permission-denied' })
})
it('moves a record to the Trash and brings it back unchanged', async () => {
  const data = { name: 'যাকাত', restricted: true, active: true }
  await admin.save('funds', null, data, data.name)
  const id = (await rows(admin))[0]!.id
  await admin.setTrashed('funds', id, true, data.name)
  expect((await rows(admin))[0]!.deletedAt).toBeInstanceOf(Date)
  await expect(viewer.setTrashed('funds', id, false, data.name)).rejects.toMatchObject({ code: 'permission-denied' })
  await admin.setTrashed('funds', id, false, data.name)
  expect(await rows(admin)).toEqual([{ ...data, id }])
  expect((await admin.recentAudit(10)).map((l) => l.action)).toEqual(['restore', 'delete', 'create'])
})

const student: Student = {
  nameBn: 'মুহাম্মদ', nameEn: '', birthDate: '', bloodGroup: '', fatherName: 'খ', motherName: '', guardianName: '', phone: '01700000010', address: '', classId: 'c1',
  sessionId: 's1', roll: 1, residential: true, admittedOn: '2026-03-28', leftOn: '', consentOn: '', thumb: '',
}
/** Watches until `ok` is satisfied. */
const until = (s: DataSource, ok: (r: WithId<Student>[]) => boolean) => new Promise<WithId<Student>[]>((done, no) => {
  const stop = s.watch('students', (r) => { if (ok(r)) { done(r); setTimeout(() => stop()) } }, no)
})

it('gives every new student a different number, even when staff save at the same moment', async () => {
  const other = open('admin')
  const ids = await Promise.all([admin, other, admin, other, admin, other].map((s) => s.saveStudent(null, student)))
  expect(new Set(ids).size).toBe(6)
  expect(ids.map((i) => i.slice(2)).sort()).toEqual(['0001', '0002', '0003', '0004', '0005', '0006'])
})
it('refuses to overwrite a newer version, and keeps the photo unless told', async () => {
  const id = await admin.saveStudent(null, student, { photo: 'data:image/jpeg;base64,x' })
  const [first] = await until(admin, (r) => r.length === 1)
  await admin.saveStudent(id, { ...student, roll: 2 }, { seen: first!.updatedAt })
  await expect(admin.saveStudent(id, { ...student, roll: 3 }, { seen: first!.updatedAt })).rejects.toBeInstanceOf(ChangedError)
  expect((await until(viewer, (r) => r.length === 1))[0]!.roll).toBe(2)
  expect(await viewer.studentPhoto(id)).toBe('data:image/jpeg;base64,x')
})
it('loads every student even when this computer holds only some of them', async () => {
  const ids: string[] = []
  for (let i = 0; i < 3; i++) ids.push(await admin.saveStudent(null, { ...student, roll: i + 1 }))
  const db = env.authenticatedContext('partial', { email: 'viewer@example.com', email_verified: true }).firestore() as unknown as Firestore
  const { onSnapshot } = await import('firebase/firestore')
  // Holding one record open leaves an incomplete copy, with the newest change in it.
  const release = await new Promise<() => void>((ok) => { const stop = onSnapshot(doc(db, 'students', ids[2]!), () => ok(stop)) })
  const seen: number[] = []
  const stop = createSource(db, 'viewer@example.com').watch('students', (r) => seen.push(r.length), () => {})
  await expect.poll(() => seen.at(-1), { timeout: 5000 }).toBe(3)
  expect(seen[0]).toBeLessThan(3)
  await admin.saveStudent(null, { ...student, roll: 4 })
  await expect.poll(() => seen.at(-1), { timeout: 5000 }).toBe(4)
  stop(); release()
})
it('keeps a scan with its student, in and out of the Trash', async () => {
  const studentId = await admin.saveStudent(null, student)
  await admin.addStudentFile({ studentId, name: 'জন্ম নিবন্ধন', data: 'data:image/jpeg;base64,x' })
  const [file] = await admin.studentFiles(studentId)
  await admin.setTrashed('studentFiles', file!.id, true, file!.name)
  expect((await admin.studentFiles(studentId))[0]!.deletedAt).toBeInstanceOf(Date)
  await admin.setTrashed('studentFiles', file!.id, false, file!.name)
  expect((await admin.studentFiles(studentId))[0]).toMatchObject({ name: 'জন্ম নিবন্ধন', deletedAt: undefined })
  await expect(viewer.studentFiles(studentId)).rejects.toMatchObject({ code: 'permission-denied' })
})

it('adds many students together, numbered in order, beside other staff', async () => {
  const many = Array.from({ length: STUDENTS_AT_ONCE }, (_, i) => ({ ...student, roll: i + 1 }))
  const [a, b, one] = await Promise.all([admin.addStudents(many), open('admin').addStudents(many), admin.saveStudent(null, student)])
  const all = [...a, ...b, one]
  expect(new Set(all).size).toBe(many.length * 2 + 1)
  expect(a.map(Number)).toEqual(a.map((_, i) => Number(a[0]) + i))
  expect((await admin.recentAudit(50)).map((l) => l.target).sort()).toEqual(all.map((id) => `students/${id}`).sort())
  await expect(viewer.addStudents([student])).rejects.toMatchObject({ code: 'permission-denied' })
})

it('moves many students together, or none when one was changed meanwhile', async () => {
  const ids = await admin.addStudents(Array.from({ length: STUDENTS_AT_ONCE }, (_, i) => ({ ...student, roll: i + 1 })))
  const before = await until(admin, (r) => r.length === ids.length && r.every((s) => s.updatedAt))
  const moved = before.map(({ id, updatedAt, ...data }) => ({ id, seen: updatedAt, data: { ...data, classId: 'c2' } }))
  await admin.saveStudent(ids[3]!, { ...student, roll: 40 }, { seen: before.find((s) => s.id === ids[3])!.updatedAt })
  await expect(admin.updateStudents(moved)).rejects.toBeInstanceOf(ChangedError)
  expect((await until(admin, (r) => r.some((s) => s.roll === 40))).every((s) => s.classId === 'c1')).toBe(true)
  const now = await until(admin, (r) => r.some((s) => s.roll === 40))
  await admin.updateStudents(now.map(({ id, updatedAt, ...data }) => ({ id, seen: updatedAt, data: { ...data, classId: 'c2', earlier: [{ before: '2026-07', classId: 'c1', residential: true }] } })))
  expect((await until(admin, (r) => r.every((s) => s.classId === 'c2'))).length).toBe(ids.length)
  await expect(viewer.updateStudents([{ ...moved[0]!, seen: (await until(viewer, (r) => r.length > 0)).find((s) => s.id === moved[0]!.id)!.updatedAt }])).rejects.toMatchObject({ code: 'permission-denied' })
})
