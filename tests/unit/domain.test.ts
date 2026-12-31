import { describe, expect, it } from 'vitest'
import { dateText, groupBd, parseTaka, searchKey, taka, todayInDhaka } from '@/domain/format'
import { ROLES, can } from '@/domain/roles'
import { memberSchema, sessionSchema, studentSchema } from '@/domain/schemas'
import { currentSession, findStudents, nextRoll, rollTaken, freeRolls } from '@/domain/students'
import { DEMO_STUDENTS, createDemoSource } from '@/data/demo'
import { ChangedError } from '@/data/source'

import { checkSheet, sheetDate, type Cell, type SheetCheck, type SheetWords } from '@/domain/studentSheet'

describe('amounts', () => {
  it('groups by lakh and crore', () => {
    expect([0, 999, 1000, 125000, 12345678].map(groupBd)).toEqual(['0', '999', '1,000', '1,25,000', '1,23,45,678'])
    expect(taka(-1500, 'bn')).toBe('-৳১,৫০০')
  })
  it('reads Bangla and English digits, and refuses anything unclear', () => {
    expect(parseTaka('১,২৫০')).toBe(1250)
    expect(parseTaka('৳ 1250')).toBe(1250)
    for (const bad of ['', '12.50', '-5', '1e3', 'abc']) expect(parseTaka(bad)).toBeNull()
  })
})

describe('dates', () => {
  it('formats without shifting the day', () => expect(dateText('2027-01-05', 'bn')).toBe('৫ জানুয়ারি ২০২৭'))
  it('uses the Bangladesh day', () => expect(todayInDhaka(new Date('2026-12-30T19:00:00Z'))).toBe('2026-12-31'))
})

describe('search', () => {
  it('treats both encodings of য় as the same letter', () => {
    expect(searchKey('আয়েশা')).toBe(searchKey('আ\u09AF\u09BCেশা'))
    expect(searchKey('আ\u09DFেশা')).toBe(searchKey('আ\u09AF\u09BCেশা'))
    expect(searchKey(' রোল  ১২ ')).toBe('রোল 12')
  })
})

describe('roles', () => {
  it('keeps money and settings apart', () => {
    expect(can('office', 'money.write')).toBe(false)
    expect(can('accountant', 'money.cancel')).toBe(false)
    expect(can('viewer', 'students.write')).toBe(false)
    expect(can('admin', 'members.manage')).toBe(true)
    expect(ROLES.filter((r) => can(r, 'records.delete'))).toEqual(['admin'])
  })
})

describe('schemas', () => {
  it('normalises staff email', () =>
    expect(memberSchema.parse({ email: ' Staff@Example.COM ', name: 'ক', role: 'office', active: true }).email).toBe('staff@example.com'))
  it('refuses a session that ends before it starts', () =>
    expect(sessionSchema.safeParse({ name: 'x', startsOn: '2027-01-01', endsOn: '2026-01-01', active: true }).success).toBe(false))
})

describe('demo source', () => {
  it('saves, notifies and logs', async () => {
    const s = createDemoSource()
    let names: string[] = []
    s.watch('funds', (rows) => (names = rows.map((r) => r.name)), () => {})
    await s.save('funds', null, { name: 'নতুন', restricted: false, active: true }, 'নতুন')
    expect(names).toContain('নতুন')
    expect((await s.recentAudit(5))[0]).toMatchObject({ action: 'create', summary: 'নতুন' })
  })
})

describe('students', () => {
  const [first, second] = [DEMO_STUDENTS[0]!, DEMO_STUDENTS[1]!]
  it('keeps mobile numbers in one form and refuses wrong ones', () => {
    for (const phone of ['01700-000010', '+880 1700 000010', '৮৮০১৭০০০০০০১০', '০১৭০০০০০০১০']) expect(studentSchema.parse({ ...first, phone }).phone).toBe('01700000010')
    for (const phone of ['', '0170000001', '02700000010', '01200000010']) expect(studentSchema.safeParse({ ...first, phone }).success).toBe(false)
  })
  it('lists by class order, then roll, without those who left', () => {
    const classes = [{ id: 'c1', name: 'a', department: 'd', order: 2, active: true }, { id: 'c2', name: 'b', department: 'd', order: 1, active: true }]
    const rows = [first, { ...first, id: '260099', roll: 9 }, second, { ...second, id: '260098', leftOn: '2026-12-01' }]
    const f = { text: '', classId: '', show: 'now' as const }
    expect(findStudents(rows, classes, f).map((s) => s.id)).toEqual([second.id, first.id, '260099'])
    expect(findStudents(rows, classes, { ...f, show: 'left' }).map((s) => s.id)).toEqual(['260098'])
  })
  it('suggests the next roll and notices one in use', () => {
    const rows = [first, { ...first, id: 'x', roll: 7 }, { ...first, id: 'y', roll: 20, leftOn: '2026-12-01' }]
    expect(nextRoll(rows, first.classId, first.sessionId)).toBe(8)
    expect(nextRoll([], 'c', 's')).toBe(1)
    expect(rollTaken(rows, undefined, first)).toBe(true)
    expect(rollTaken([first], first.id, first)).toBe(false)
  })
  it('picks the running session, or the latest', () => {
    const s = (id: string, startsOn: string, endsOn: string, active = true) => ({ id, name: id, startsOn, endsOn, active })
    const all = [s('old', '2025-04-01', '2026-02-01'), s('now', '2026-04-01', '2027-02-01'), s('next', '2027-04-01', '2028-02-01')]
    expect(currentSession(all, '2026-12-30')?.id).toBe('now')
    expect(currentSession(all, '2027-03-01')?.id).toBe('next')
  })
  it('refuses to overwrite a newer version in the demo too', async () => {
    const source = createDemoSource()
    await source.saveStudent(first.id, first)
    await expect(source.saveStudent(first.id, first)).rejects.toBeInstanceOf(ChangedError)
  })
})

describe('students from a spreadsheet', () => {
  const words = {
    titles: { id: ['ID'], nameBn: ['নাম (বাংলা)'], nameEn: ['Name (English)'], fatherName: ['পিতার নাম'], motherName: ['মাতার নাম'], guardianName: ['অভিভাবক, যদি পিতা না হন'], phone: ['মোবাইল নম্বর'], classId: ['শ্রেণি'], roll: ['রোল'], residential: ['আবাসিক'], birthDate: ['জন্ম তারিখ'], bloodGroup: ['রক্তের গ্রুপ'], address: ['ঠিকানা'], sessionId: ['শিক্ষাবর্ষ'], admittedOn: ['ভর্তির তারিখ'], consentOn: ['সম্মতি'], leftOn: ['ছেড়ে যাওয়ার তারিখ'] },
    yes: ['হ্যাঁ'], no: ['না'],
  } satisfies SheetWords
  const now = {
    today: '2026-12-30', students: DEMO_STUDENTS,
    classes: [{ id: 'c1', name: 'নূরানী', department: 'd', order: 1, active: true }, { id: 'c9', name: 'বন্ধ', department: 'd', order: 2, active: false }],
    sessions: [{ id: 's1', name: '১৪৪৭-৪৮', startsOn: '2026-03-01', endsOn: '2027-02-28', active: true }],
  }
  const TOP = ['নাম (বাংলা) *', 'পিতার নাম *', 'মোবাইল নম্বর *', 'শ্রেণি *', 'রোল', 'আবাসিক', 'জন্ম তারিখ', 'রক্তের গ্রুপ', 'সম্মতি']
  const check = (...rows: Cell[][]) => checkSheet([TOP, ...rows].map((cells, i) => ({ n: i + 1, cells })), words, now) as SheetCheck
  const row = (name: string, more: Cell[] = []) => [name, 'করিম', 1700000099, 'নূরানী', ...more]

  it('reads dates day first and refuses impossible ones', () => {
    expect(['5/1/2015', '০৫-০১-২০১৫', '2015-01-05', '5.1.2015', 42009].map(sheetDate)).toEqual(Array(5).fill('2015-01-05'))
    expect(['31/02/2015', '1/13/2015', '5/1/15', 'কাল', 2015, ''].map(sheetDate)).toEqual(Array(6).fill(null))
  })
  it('reads a row as people write it', () => {
    expect(check(row('ওমর', ['১২', 'হ্যাঁ', '1/5/2015', 'o +ve', 'হ্যাঁ'])).good).toMatchObject([{ row: 2, data: { phone: '01700000099', classId: 'c1', sessionId: 's1', roll: 12, residential: true, birthDate: '2015-05-01', bloodGroup: 'O+', admittedOn: '2026-12-30', consentOn: '2026-12-30', leftOn: '' } }])
  })
  it('names every mistake in a row, and skips empty rows', () => {
    const r = check(['ক', '', '123', 'বন্ধ', 'x', 'হয়তো', '31/02/2015', 'Z'], [], ['', '', ''], row('ভালো'))
    expect(r.good.map((g) => g.row)).toEqual([5])
    expect(r.bad).toHaveLength(1)
    expect(Object.fromEntries(r.bad[0]!.problems.map((p) => [p.field, p.error]))).toEqual({ fatherName: 'err.required', phone: 'err.phone', classId: 'xl.noClass', roll: 'err.roll', residential: 'xl.yesNo', birthDate: 'xl.badDate', bloodGroup: 'xl.badBlood' })
  })
  it('gives free rolls and refuses one used twice', () => {
    const r = check(row('ক'), row('খ', [17]), row('গ', [17]), row('ঘ'))
    expect(r.good.map((g) => g.data.roll)).toEqual([18, 17, 19])
    expect(r.bad.map((b) => [b.row, b.problems[0]!.error])).toEqual([[4, 'err.rollTaken']])
  })
  it('never adds the same student twice', () => {
    const s = DEMO_STUDENTS[0]!
    const r = check([s.nameBn, s.fatherName, s.phone, 'নূরানী'], row('ক'), row(' ক '))
    expect([r.good.length, r.already, r.bad.length]).toEqual([1, 2, 0])
  })
  it('finds titles under a heading, by their common names, and says which are missing', () => {
    const at = (...rows: Cell[][]) => checkSheet(rows.map((cells, i) => ({ n: i + 1, cells })), words, now)
    expect(at(['আমাদের মাদ্রাসা'], ['নাম', 'পিতা', 'মোবাইল', 'জামাত'], ['ক', 'খ', '01700000099', 'নূরানী'])).toMatchObject({ good: [{ row: 3 }], bad: [] })
    expect(at(['নাম', 'মোবাইল'], ['ক', '01700000099'])).toEqual({ missing: ['fatherName', 'classId'] })
    expect(at()).toHaveProperty('missing')
  })
})

it('gives students moving up the lowest free rolls around the chosen ones', () => {
  expect(freeRolls([null, null, null], new Set())).toEqual([1, 2, 3])
  expect(freeRolls([null, 1, null, null], new Set([3]))).toEqual([2, 1, 4, 5])
  expect(freeRolls([], new Set([1]))).toEqual([])
})
