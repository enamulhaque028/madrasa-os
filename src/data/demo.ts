// In-memory data for the demo and for screen development. Every person and amount is invented.
import { todayInDhaka } from '@/domain/format'
import type { AuditEntry, CollectionName, Collections, Student, StudentFile, WithId } from '@/domain/schemas'
import { ChangedError, type DataSource } from './source'

type Store = { [C in CollectionName]: WithId<Collections[C]>[] }

export const DEMO_EMAIL = 'admin@example.com'

const NAMES: [string, string][] = [
  ['মুহাম্মদ আব্দুল্লাহ', 'Muhammad Abdullah'], ['আহমাদ হাসান', 'Ahmad Hasan'], ['ইবরাহীম খলিল', 'Ibrahim Khalil'], ['ইউসুফ জামিল', 'Yusuf Jamil'],
  ['উসমান গনি', 'Usman Gani'], ['হামযা রহমান', 'Hamza Rahman'], ['আবু বকর সিদ্দীক', 'Abu Bakar Siddiq'], ['সালমান ফারসি', 'Salman Farsi'],
  ['বিলাল হোসাইন', 'Bilal Hossain'], ['মাহমুদুল হাসান', 'Mahmudul Hasan'], ['তালহা যুবায়ের', 'Talha Zubair'], ['আনাস মালিক', 'Anas Malik'],
  ['মুআয ইসলাম', 'Muaz Islam'], ['সুফিয়ান সাওরী', 'Sufyan Sawri'], ['নোমান আহমাদ', 'Noman Ahmad'], ['যায়েদ কারীম', 'Zayed Karim'],
]
const FATHERS = ['আব্দুর রহীম', 'নূরুল ইসলাম', 'শফিকুর রহমান', 'কামাল উদ্দীন', 'জহিরুল হক']
const BLOOD: Student['bloodGroup'][] = ['A+', 'B+', 'O+', 'AB+', '', 'O-']
const pad = (n: number, size: number) => String(n).padStart(size, '0')

export const DEMO_STUDENTS: WithId<Student>[] = NAMES.map(([nameBn, nameEn], i) => ({
  id: `26${pad(i + 1, 4)}`, nameBn, nameEn, birthDate: `${2012 + (i % 6)}-${pad((i % 12) + 1, 2)}-${pad(((i * 7) % 27) + 1, 2)}`, bloodGroup: BLOOD[i % 6]!,
  fatherName: FATHERS[i % 5]!, motherName: '', guardianName: '', phone: `017000000${i + 10}`, address: 'নমুনা সড়ক, ঢাকা',
  classId: `c${(i % 5) + 1}`, sessionId: 's1', roll: Math.floor(i / 5) + 1, residential: i % 3 !== 0, admittedOn: '2026-03-28',
  leftOn: i === 15 ? '2026-11-02' : '', consentOn: i % 5 === 4 ? '' : '2026-03-28', thumb: '',
}))

const seed = (): Store => ({
  settings: [{
    id: 'profile', nameBn: 'নমুনা দারুল উলূম মাদ্রাসা', nameEn: 'Sample Darul Uloom Madrasa',
    addressBn: 'নমুনা সড়ক, ঢাকা', phone: '01700-000000', email: '', established: '১৯৯৮', registrationNo: '', logo: '', signature: '',
  }],
  sessions: [
    { id: 's1', name: '১৪৪৭-৪৮ হিজরি', startsOn: '2026-03-28', endsOn: '2027-02-05', active: true },
    { id: 's2', name: '১৪৪৮-৪৯ হিজরি', startsOn: '2027-03-18', endsOn: '2028-01-25', active: true },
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
  students: [...DEMO_STUDENTS],
})

export function createDemoSource(): DataSource {
  const store = seed()
  const audit: WithId<AuditEntry>[] = []
  const listeners = new Map<CollectionName, Set<() => void>>()
  const photos = new Map<string, string>()
  const files: WithId<StudentFile>[] = []
  let next = 1
  const log = (action: AuditEntry['action'], target: string, summary: string) =>
    audit.unshift({ id: `a${next++}`, at: new Date(), by: DEMO_EMAIL, action, target, summary })
  const tell = (name: CollectionName) => listeners.get(name)?.forEach((emit) => emit())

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
      log(at >= 0 ? 'update' : 'create', `${name}/${key}`, summary)
      tell(name)
    },
    async setTrashed(name, id, trashed, summary) {
      const rows: WithId<object>[] = name === 'studentFiles' ? files : store[name]
      const at = rows.findIndex((r) => r.id === id)
      if (at < 0) throw new Error('not found')
      const { deletedAt: _, ...row } = rows[at]!
      rows[at] = trashed ? { ...row, deletedAt: new Date() } : row
      log(trashed ? 'delete' : 'restore', `${name}/${id}`, summary)
      if (name !== 'studentFiles') tell(name)
    },
    async saveStudent(id, data, { photo, seen } = {}) {
      const rows = store.students
      const yy = todayInDhaka().slice(2, 4)
      const last = Math.max(0, ...rows.filter((r) => r.id.startsWith(yy)).map((r) => Number(r.id.slice(2))))
      const key = id ?? `${yy}${pad(last + 1, 4)}`
      const at = rows.findIndex((r) => r.id === key)
      if (id && rows[at]?.updatedAt?.getTime() !== seen?.getTime()) throw new ChangedError()
      const row = { ...data, id: key, updatedAt: new Date() }
      if (at >= 0) rows[at] = row
      else rows.push(row)
      if (photo !== undefined) photos.set(key, photo)
      log(id ? 'update' : 'create', `students/${key}`, `${data.nameBn} (${key})`)
      tell('students')
      return key
    },
    async updateStudents(list) {
      if (list.some((s) => store.students.find((r) => r.id === s.id)?.updatedAt?.getTime() !== s.seen?.getTime())) throw new ChangedError()
      for (const { id, data, seen } of list) await this.saveStudent(id, data, { seen })
    },
    async addStudents(list) {
      const ids: string[] = []
      for (const data of list) ids.push(await this.saveStudent(null, data))
      return ids
    },
    async studentPhoto(id) {
      return photos.get(id) ?? ''
    },
    async studentFiles(studentId) {
      return files.filter((f) => f.studentId === studentId)
    },
    async addStudentFile(file) {
      const id = `file-${next++}`
      files.push({ ...file, id })
      log('create', `studentFiles/${id}`, `${file.name} (${file.studentId})`)
    },
    async recentAudit(limit) {
      return audit.slice(0, limit)
    },
  }
}
