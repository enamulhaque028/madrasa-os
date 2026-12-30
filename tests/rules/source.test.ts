// The app's own data layer against the real rules (Firestore emulator).
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { createSource } from '@/data/firebase'
import type { DataSource } from '@/data/source'

let env: RulesTestEnvironment
let admin: DataSource
let viewer: DataSource
const open = (who: string) => createSource(env.authenticatedContext(who, { email: `${who}@example.com`, email_verified: true }).firestore() as unknown as Firestore, `${who}@example.com`)
const rows = (s: DataSource) => new Promise<{ id: string; name: string }[]>((ok, no) => { const stop = s.watch('funds', (r) => { ok(r); setTimeout(() => stop()) }, no) })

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
  await admin.save('settings', 'profile', { nameBn: 'ম', nameEn: '', addressBn: '', phone: '', email: '', established: '', registrationNo: '' }, 'ম')
  await admin.save('members', 'new@example.com', { email: 'new@example.com', name: 'N', role: 'office', active: true }, 'N')
  expect((await admin.recentAudit(10)).map((l) => l.target).sort()).toEqual(['members/new@example.com', 'settings/profile'])
})
it('reports a refused save', async () => {
  await expect(viewer.save('funds', null, { name: 'x', restricted: false, active: true }, 'x')).rejects.toMatchObject({ code: 'permission-denied' })
})
