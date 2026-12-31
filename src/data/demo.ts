// In-memory data for the demo and for screen development. Every person and amount is invented.
import { NO_ACCOUNT, changeCharges, chargesToAdd, discount, endDiscount, left, pay, unpaid, unpay } from '@/domain/fees'
import { todayInDhaka } from '@/domain/format'
import { changeOf, counterOf, fundTotals, latestFirst, moneySummary, numberOf } from '@/domain/ledger'
import type { AuditEntry, CollectionName, Collections, Donor, Entry, FeeAccount, FeePlan, Payment, Student, StudentFile, WithId } from '@/domain/schemas'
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

const all = (amount: number) => Object.fromEntries(['c1', 'c2', 'c3', 'c4', 'c5'].map((c) => [c, amount]))
const PLANS: WithId<FeePlan>[] = [
  { id: 'p1', name: 'মাসিক বেতন', sessionId: 's1', kind: 'monthly', month: '2026-09', who: 'all', rates: { c1: 500, c2: 600, c3: 800, c4: 700, c5: 700 }, active: true },
  { id: 'p2', name: 'আবাসিক ও খাবার', sessionId: 's1', kind: 'monthly', month: '2026-09', who: 'residential', rates: all(2800), active: true },
  { id: 'p3', name: 'দ্বিতীয় সাময়িক পরীক্ষার ফি', sessionId: 's1', kind: 'once', month: '2026-11', who: 'all', rates: all(500), active: true },
  { id: 'p4', name: 'ভর্তি ফি', sessionId: 's1', kind: 'once', month: '2026-09', who: 'new', rates: all(1500), active: true },
]

/** Four months of fees, with receipts like those of a real office: most have paid, some owe one to three months. */
function sampleFees(store: Pick<Store, 'students' | 'sessions' | 'feePlans' | 'feeAccounts'>): WithId<Payment>[] {
  const receipts: Omit<WithId<Payment>, 'id'>[] = []
  const classes: Record<string, string> = { c1: 'নূরানী', c2: 'নাজেরা', c3: 'হিফজুল কুরআন', c4: 'মিযান', c5: 'নাহবেমীর' }
  const accounts = new Map<string, FeeAccount>()
  for (const [turn, month] of ['2026-09', '2026-10', '2026-11', '2026-12'].entries()) {
    for (const { id, add } of chargesToAdd(store.students, accounts, store.feePlans, store.sessions, month)) accounts.set(id, changeCharges(accounts.get(id) ?? NO_ACCOUNT, { add }))
    store.students.forEach((s, i) => {
      const account = accounts.get(s.id)
      if (!account || turn >= 4 - [2, 0, 1, 0, 3, 0, 1][i % 7]!) return
      const done = pay(account, unpaid(account).map(([key, c]) => ({ key, amount: left(c) })), {})
      if (!done) return
      accounts.set(s.id, done.account)
      receipts.push({ studentId: s.id, name: s.nameBn, className: classes[s.classId]!, roll: s.roll, lines: done.lines, amount: done.account.paid - account.paid, dueAfter: 0, method: i % 5 === 1 ? 'bkash' : 'cash', reference: i % 5 === 1 ? 'TX7K2M9Q' : '', paidOn: `${month}-${pad(5 + (i % 9), 2)}`, by: 'accounts@example.com', byName: 'নমুনা হিসাবরক্ষক' })
    })
  }
  store.feeAccounts.push(...[...accounts].map(([id, a]) => ({ ...a, id })))
  return receipts.sort((a, b) => a.paidOn.localeCompare(b.paidOn)).map((r, i) => ({ ...r, id: `F-26-${pad(i + 1, 5)}` }))
}

const DONORS: WithId<Donor>[] = [
  { id: 'd1', name: 'আলহাজ্ব আব্দুস সালাম', phone: '01700000101', address: 'মিরপুর, ঢাকা', note: 'প্রতি মাসে দেন' },
  { id: 'd2', name: 'রফিকুল ইসলাম', phone: '01700000102', address: 'উত্তরা, ঢাকা', note: '' },
  { id: 'd3', name: 'ডা. নাজমুল হুদা', phone: '01700000103', address: '', note: '' },
  { id: 'd4', name: 'সেলিনা বেগম', phone: '', address: 'সাভার', note: '' },
  { id: 'd5', name: 'মেসার্স নূর ট্রেডার্স', phone: '01700000105', address: 'চকবাজার, ঢাকা', note: 'চাল ও ডালের দোকান' },
]

/** Four months of donations, other income and expenses. */
function sampleLedger(store: Pick<Store, 'funds' | 'donors' | 'expenseCategories'>): WithId<Entry>[] {
  const rows: Omit<Entry, 'by' | 'byName' | 'fundName'>[] = []
  const base = { donorId: '', name: '', categoryId: '', category: '', note: '', method: 'cash' as const, reference: '' }
  const give = (on: string, i: number, fundId: string, amount: number, more: Partial<Entry> = {}) => { const d = store.donors[i]; rows.push({ ...base, kind: 'donation', on, fundId, amount, donorId: d?.id ?? '', name: d?.name ?? 'নাম প্রকাশে অনিচ্ছুক', ...more }) }
  const spend = (on: string, i: number, fundId: string, amount: number, name: string, note = '') => { const c = store.expenseCategories[i]!; rows.push({ ...base, kind: 'expense', on, fundId, amount, name, categoryId: c.id, category: c.name, note }) }
  for (const [fundId, amount] of [['f1', 185000], ['f2', 42000], ['f3', 36000], ['f4', 250000]] as const) rows.push({ ...base, kind: 'income', on: '2026-09-01', fundId, amount, categoryId: 'opening' })
  for (const [i, m] of ['2026-09', '2026-10', '2026-11', '2026-12'].entries()) {
    give(`${m}-04`, 0, 'f2', 10000)
    rows.push({ ...base, kind: 'income', on: `${m}-05`, fundId: 'f1', amount: 12000, categoryId: 'rent', name: 'মার্কেটের ভাড়াটিয়া', note: 'দুটি দোকান' })
    give(`${m}-08`, 1, 'f1', 3000 + i * 500, { method: 'bkash', reference: 'BK7Q2M4X' })
    spend(`${m}-10`, 0, 'f1', 52000 + i * 1000, 'শিক্ষকবৃন্দ', 'মাসিক বেতন')
    give(`${m}-12`, 5, 'f3', 5000)
    spend(`${m}-15`, 1, 'f3', 11800 + i * 700, 'নূর ট্রেডার্স', 'চাল, ডাল ও তেল')
    spend(`${m}-18`, 2, 'f1', 3400 + i * 150, 'পল্লী বিদ্যুৎ')
    if (i > 0) give(`${m}-20`, 2, 'f4', 25000, { method: 'bank', reference: 'CHQ 104582' })
    if (i > 1) spend(`${m}-22`, 3, 'f4', 46000, 'আল মদিনা কনস্ট্রাকশন', 'ছাদ ঢালাই')
    spend(`${m}-24`, 1, 'f2', 7500, 'বাজার', 'এতিম শিক্ষার্থীদের খাবার')
  }
  give('2026-12-28', 4, 'f3', 8000)
  give('2026-12-30', 3, 'f2', 6000)
  const last = new Map<string, number>()
  return rows.sort((a, b) => a.on.localeCompare(b.on)).map((r) => {
    const counter = counterOf(r.kind, '26')
    last.set(counter, (last.get(counter) ?? 0) + 1)
    return { ...r, id: numberOf(counter, last.get(counter)!), fundName: store.funds.find((f) => f.id === r.fundId)!.name, change: changeOf(r), by: 'accounts@example.com', byName: 'নমুনা হিসাবরক্ষক' }
  })
}

const seed = (): Store => ({
  settings: [{
    id: 'profile', nameBn: 'নমুনা দারুল উলূম মাদ্রাসা', nameEn: 'Sample Darul Uloom Madrasa',
    addressBn: 'নমুনা সড়ক, ঢাকা', phone: '01700-000000', email: '', established: '১৯৯৮', registrationNo: '', logo: '', signature: '', feeFundId: 'f1',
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
  feePlans: PLANS,
  feeAccounts: [],
  donors: [...DONORS],
})

export function createDemoSource(): DataSource {
  const store = seed()
  const payments = sampleFees(store)
  const ledger = sampleLedger(store)
  const moneyListeners = new Set<() => void>()
  const paymentListeners = new Set<() => void>()
  const accountOf = (id: string): FeeAccount => store.feeAccounts.find((a) => a.id === id) ?? NO_ACCOUNT
  const setAccount = (id: string, { charges, discounts, charged, off, paid, due }: FeeAccount) => {
    store.feeAccounts = [...store.feeAccounts.filter((a) => a.id !== id), { charges, discounts, charged, off, paid, due, id }]
    tell('feeAccounts')
  }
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
    async changeCharges(list, summary) {
      for (const c of list) setAccount(c.id, changeCharges(accountOf(c.id), c))
      log('update', 'feeAccounts', summary)
    },
    async discountFee(studentId, change, summary) {
      const next = 'end' in change ? endDiscount(accountOf(studentId), change.end) : discount(accountOf(studentId), change)
      if (!next) throw new ChangedError()
      setAccount(studentId, next)
      log('update', `feeAccounts/${studentId}`, summary)
    },
    async takePayment({ lines, advance, ...details }) {
      const account = accountOf(details.studentId)
      const done = pay(account, lines, advance)
      if (!done) throw new ChangedError()
      const paidOn = todayInDhaka()
      const yy = paidOn.slice(2, 4)
      const id = `F-${yy}-${pad(payments.filter((p) => p.id.startsWith(`F-${yy}`)).length + 1, 5)}`
      const payment = { ...details, id, lines: done.lines, amount: done.account.paid - account.paid, dueAfter: done.account.due, paidOn, by: DEMO_EMAIL }
      payments.push(payment)
      setAccount(details.studentId, done.account)
      log('create', `payments/${id}`, `${payment.name} (${payment.studentId}), ${payment.amount}`)
      paymentListeners.forEach((emit) => emit())
      return payment
    },
    async cancelPayment(id, reason) {
      const at = payments.findIndex((p) => p.id === id)
      const p = payments[at]
      if (!p || p.cancelledOn) throw new ChangedError()
      const today = todayInDhaka()
      payments[at] = { ...p, cancelledOn: today, cancelledBy: DEMO_EMAIL, cancelReason: reason }
      setAccount(p.studentId, unpay(accountOf(p.studentId), p.lines, today.slice(0, 7)))
      log('cancel', `payments/${id}`, `${p.name}, ${p.amount}: ${reason}`)
      paymentListeners.forEach((emit) => emit())
    },
    watchPayments(which, onData) {
      const emit = () => onData(payments.filter((p) => ('studentId' in which ? p.studentId === which.studentId : p.paidOn >= which.from && p.paidOn <= which.to)).sort((a, b) => b.id.localeCompare(a.id)))
      paymentListeners.add(emit)
      emit()
      return () => void paymentListeners.delete(emit)
    },
    async allFees() {
      return { accounts: store.feeAccounts, payments }
    },
    async recordMoney(entry, newDonor) {
      let { donorId } = entry
      if (newDonor) {
        donorId = `demo-${next++}`
        store.donors.push({ ...newDonor, id: donorId })
        log('create', `donors/${donorId}`, newDonor.name)
        tell('donors')
      }
      const counter = counterOf(entry.kind, todayInDhaka().slice(2, 4))
      const row = { ...entry, donorId, by: DEMO_EMAIL, change: changeOf(entry), id: numberOf(counter, ledger.filter((e) => e.id.startsWith(counter)).length + 1) }
      ledger.push(row)
      log('create', `ledger/${row.id}`, moneySummary(row, row.id))
      moneyListeners.forEach((emit) => emit())
      return row
    },
    async cancelMoney(id, reason) {
      const at = ledger.findIndex((e) => e.id === id)
      if (!ledger[at] || ledger[at].cancelledOn) throw new ChangedError()
      const { change: _, ...row } = ledger[at]
      ledger[at] = { ...row, cancelledOn: todayInDhaka(), cancelledBy: DEMO_EMAIL, cancelReason: reason }
      log('cancel', `ledger/${id}`, `${moneySummary(row, id)}: ${reason}`)
      moneyListeners.forEach((emit) => emit())
    },
    watchMoney(which, onData) {
      const emit = () => onData(ledger.filter((e) => ('donorId' in which ? e.donorId === which.donorId : e.on >= which.from && e.on <= which.to)).sort(latestFirst))
      moneyListeners.add(emit)
      emit()
      return () => void moneyListeners.delete(emit)
    },
    async balances(fundIds) {
      const sums = fundTotals(ledger)
      return { funds: Object.fromEntries(fundIds.map((id) => [id, sums[id] ?? 0])), fees: store.feeAccounts.reduce((sum, a) => sum + a.paid, 0) }
    },
    async fundUsed(fundId) {
      return ledger.some((e) => e.fundId === fundId)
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
