// In-memory data for the demo and for screen development. Every person and amount is invented.
import type { AuditEntry, CollectionName, Collections, WithId } from '@/domain/schemas'
import type { DataSource } from './source'

type Store = { [C in CollectionName]: WithId<Collections[C]>[] }

export const DEMO_EMAIL = 'admin@example.com'

const seed = (): Store => ({
  settings: [{
    id: 'profile', nameBn: 'নমুনা দারুল উলূম মাদ্রাসা', nameEn: 'Sample Darul Uloom Madrasa',
    addressBn: 'নমুনা সড়ক, ঢাকা', phone: '01700-000000', email: '', established: '১৯৯৮', registrationNo: '',
  }],
  sessions: [
    { id: 's1', name: '১৪৪৭-৪৮ হিজরি', startsOn: '2026-03-28', endsOn: '2027-02-05', active: true },
    { id: 's0', name: '১৪৪৬-৪৭ হিজরি', startsOn: '2025-04-08', endsOn: '2026-02-15', active: false },
  ],
  classes: [
    { id: 'c1', name: 'নূরানী', department: 'মক্তব', order: 1, active: true },
    { id: 'c2', name: 'নাজেরা', department: 'হিফজ', order: 2, active: true },
    { id: 'c3', name: 'হিফজুল কুরআন', department: 'হিফজ', order: 3, active: true },
    { id: 'c4', name: 'মিযান', department: 'কিতাব', order: 4, active: true },
    { id: 'c5', name: 'নাহবেমীর', department: 'কিতাব', order: 5, active: true },
  ],
  funds: [
    { id: 'f1', name: 'সাধারণ ফান্ড', restricted: false, active: true },
    { id: 'f2', name: 'যাকাত ফান্ড', restricted: true, active: true },
    { id: 'f3', name: 'লিল্লাহ বোর্ডিং', restricted: true, active: true },
    { id: 'f4', name: 'নির্মাণ ফান্ড', restricted: true, active: true },
  ],
  expenseCategories: [
    { id: 'e1', name: 'শিক্ষক ও কর্মচারীর বেতন', active: true },
    { id: 'e2', name: 'খাবার ও বাজার', active: true },
    { id: 'e3', name: 'বিদ্যুৎ ও পানি', active: true },
    { id: 'e4', name: 'মেরামত ও নির্মাণ', active: true },
  ],
  members: [
    { id: DEMO_EMAIL, email: DEMO_EMAIL, name: 'নমুনা অ্যাডমিন', role: 'admin', active: true },
    { id: 'accounts@example.com', email: 'accounts@example.com', name: 'নমুনা হিসাবরক্ষক', role: 'accountant', active: true },
    { id: 'office@example.com', email: 'office@example.com', name: 'নমুনা অফিস সহকারী', role: 'office', active: true },
  ],
})

export function createDemoSource(): DataSource {
  const store = seed()
  const audit: WithId<AuditEntry>[] = []
  const listeners = new Map<CollectionName, Set<() => void>>()
  let next = 1

  return {
    demo: true,
    watch(name, onData) {
      const emit = () => onData([...store[name]])
      const set = listeners.get(name) ?? new Set()
      listeners.set(name, set.add(emit))
      emit()
      return () => void set.delete(emit)
    },
    async save(name, id, data, summary) {
      const key = id ?? `demo-${next++}`
      const rows = store[name] as WithId<typeof data>[]
      const at = rows.findIndex((r) => r.id === key)
      const row = { ...data, id: key }
      if (at >= 0) rows[at] = row
      else rows.push(row)
      audit.unshift({ id: `a${next++}`, at: new Date(), by: DEMO_EMAIL, action: at >= 0 ? 'update' : 'create', target: `${name}/${key}`, summary })
      listeners.get(name)?.forEach((emit) => emit())
    },
    async setTrashed(name, id, trashed, summary) {
      const rows = store[name] as WithId<object>[]
      const at = rows.findIndex((r) => r.id === id)
      if (at < 0) throw new Error('not found')
      const { deletedAt: _, ...row } = rows[at]!
      rows[at] = trashed ? { ...row, deletedAt: new Date() } : row
      audit.unshift({ id: `a${next++}`, at: new Date(), by: DEMO_EMAIL, action: trashed ? 'delete' : 'restore', target: `${name}/${id}`, summary })
      listeners.get(name)?.forEach((emit) => emit())
    },
    async recentAudit(limit) {
      return audit.slice(0, limit)
    },
  }
}
