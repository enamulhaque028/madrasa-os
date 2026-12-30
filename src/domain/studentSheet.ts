// Students to and from a spreadsheet. Reading the .xlsx file itself is in src/ui/excel.ts.
import { searchKey, toEnDigits } from './format'
import { BLOOD_GROUPS, studentSchema, type ClassRoom, type Session, type Student, type WithId } from './schemas'
import { currentSession, nextRoll } from './students'

export type Cell = string | number
/** `n` is the row number Excel shows. */
export type SheetRow = { n: number; cells: Cell[] }

/** Columns of the empty sheet, in order. The download adds id, session and leaving date. */
export const SHEET_FIELDS = ['nameBn', 'nameEn', 'fatherName', 'motherName', 'guardianName', 'phone', 'classId', 'roll', 'residential', 'birthDate', 'bloodGroup', 'address', 'admittedOn', 'consentOn'] as const
export const SHEET_REQUIRED: readonly SheetField[] = ['nameBn', 'fatherName', 'phone', 'classId']
export type SheetField = (typeof SHEET_FIELDS)[number] | 'id' | 'sessionId' | 'leftOn'

/** Column titles and yes/no words, in every language of the app. */
export type SheetWords = { titles: Record<SheetField, string[]>; yes: string[]; no: string[] }

// Titles often found in lists a madrasa already has.
const ALSO: Partial<Record<SheetField, string[]>> = {
  nameBn: ['নাম', 'শিক্ষার্থীর নাম', 'ছাত্রের নাম', 'name', 'student name'], fatherName: ['পিতা', 'father', 'father name'], motherName: ['মাতা', 'mother', 'mother name'],
  guardianName: ['অভিভাবক', 'guardian'], phone: ['মোবাইল', 'ফোন', 'ফোন নম্বর', 'phone', 'mobile', 'phone number'], classId: ['জামাত', 'ক্লাস'], roll: ['রোল নম্বর', 'roll no', 'roll number'],
}
const YES = ['1', 'true', 'y', 'আছে', 'আবাসিক', 'residential']
const NO = ['', '0', 'false', 'n', 'নেই', 'অনাবাসিক', 'day', 'day student']

type Problem = { field: SheetField; error: string }
export type SheetCheck = {
  good: { row: number; data: Student }[]
  bad: { row: number; name: string; problems: Problem[] }[]
  /** Rows of students already in the list, or repeated in the file. They are left out, so a file can safely be used twice. */
  already: number
}

const key = (v: Cell | undefined) => searchKey(String(v ?? '')).replace(/\s*\*$/, '')
const same = (s: Pick<Student, 'nameBn' | 'fatherName' | 'phone'>) => `${searchKey(s.nameBn)}|${searchKey(s.fatherName)}|${s.phone}`

/** An Excel date, or text written day first (5/1/2015) or year first. Null when it is not a real date. */
export function sheetDate(v: Cell): string | null {
  if (typeof v === 'number') {
    // Below 10000 (the year 1927) it is a bare year or a slip, not a date.
    return v >= 10_000 && v < 80_000 ? new Date(Date.UTC(1899, 11, 30) + Math.floor(v) * 86_400_000).toISOString().slice(0, 10) : null
  }
  const s = toEnDigits(v).trim()
  const dayFirst = /^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})$/.exec(s)
  const yearFirst = /^(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})$/.exec(s)
  const [y, m, d] = dayFirst ? [dayFirst[3], dayFirst[2], dayFirst[1]] : yearFirst ? yearFirst.slice(1) : []
  if (!y || !m || !d) return null
  const iso = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
  const real = new Date(`${iso}T00:00:00Z`)
  return !Number.isNaN(real.getTime()) && real.toISOString().startsWith(iso) ? iso : null
}

function bloodGroup(v: Cell): string {
  const s = String(v).toUpperCase().replace(/[()\s]/g, '').replace(/[–−]/g, '-').replace(/^0/, 'O').replace(/(\+|-)VE$/, '$1').replace(/POSITIVE$/, '+').replace(/NEGATIVE$/, '-')
  return s === '-' ? '' : s
}

/** Excel drops the first 0 of a number: 1700000010 is 01700000010. */
const phone = (v: Cell) => toEnDigits(String(v)).trim().replace(/^(?=1[3-9]\d{8}$)/, '0')

/** Checks every row as the form would. `missing` lists needed columns that were not found; then nothing was read. */
export function checkSheet(rows: SheetRow[], words: SheetWords, now: { students: WithId<Student>[]; classes: WithId<ClassRoom>[]; sessions: WithId<Session>[]; today: string }): SheetCheck | { missing: SheetField[] } {
  const fieldOf = new Map<string, SheetField>()
  for (const [field, titles] of Object.entries(words.titles) as [SheetField, string[]][]) for (const t of [...titles, ...(ALSO[field] ?? [])]) if (!fieldOf.has(key(t))) fieldOf.set(key(t), field)
  // The titles may come after a heading such as the madrasa's name.
  let best = { at: 0, columns: new Map<SheetField, number>() }
  rows.slice(0, 10).forEach((r, at) => {
    const columns = new Map<SheetField, number>()
    r.cells.forEach((c, i) => { const f = fieldOf.get(key(c)); if (f && !columns.has(f)) columns.set(f, i) })
    if (columns.size > best.columns.size) best = { at, columns }
  })
  const missing = SHEET_REQUIRED.filter((f) => !best.columns.has(f))
  if (missing.length) return { missing }

  const byName = <T extends { id: string; name: string; active: boolean }>(list: T[]) => new Map(list.filter((x) => x.active).map((x) => [searchKey(x.name), x.id]))
  const classes = byName(now.classes)
  const sessions = byName(now.sessions)
  const running = currentSession(now.sessions, now.today)?.id ?? ''
  const yes = new Set([...words.yes.map(key), ...YES])
  const no = new Set([...words.no.map(key), ...NO])

  const drafts = rows.slice(best.at + 1).flatMap(({ n, cells }) => {
    const get = (f: SheetField): Cell => { const v = cells[best.columns.get(f) ?? -1] ?? ''; return typeof v === 'string' ? v.trim() : v }
    if (![...best.columns.keys()].some((f) => get(f) !== '')) return []
    const problems: Problem[] = []
    const date = (field: SheetField, empty = '') => {
      const v = get(field)
      if (v === '' || v === '-') return empty
      const iso = sheetDate(v)
      if (!iso) problems.push({ field, error: 'xl.badDate' })
      return iso ?? ''
    }
    const pick = (field: SheetField, list: Map<string, string>, empty: string, error: string) => {
      const v = key(get(field))
      const id = v ? list.get(v) : empty
      if (id === undefined) problems.push({ field, error })
      return id ?? (v && '?')
    }
    const live = key(get('residential'))
    if (!yes.has(live) && !no.has(live)) problems.push({ field: 'residential', error: 'xl.yesNo' })
    const consent = key(get('consentOn'))
    const data = {
      nameBn: String(get('nameBn')), nameEn: String(get('nameEn')), fatherName: String(get('fatherName')), motherName: String(get('motherName')), guardianName: String(get('guardianName')), address: String(get('address')),
      phone: phone(get('phone')), birthDate: date('birthDate'), bloodGroup: bloodGroup(get('bloodGroup')) as Student['bloodGroup'],
      classId: pick('classId', classes, '', 'xl.noClass'), sessionId: pick('sessionId', sessions, running, 'xl.noSession'),
      roll: get('roll') === '' ? 0 : Number(toEnDigits(String(get('roll')))),
      residential: yes.has(live), admittedOn: date('admittedOn', now.today), leftOn: date('leftOn'),
      consentOn: yes.has(consent) ? now.today : no.has(consent) ? '' : date('consentOn'), thumb: '',
    }
    return [{ n, data, problems, noRoll: get('roll') === '' }]
  })

  const group = (s: Student) => `${s.classId}|${s.sessionId}`
  const known = new Set(now.students.map(same))
  const taken = new Set(now.students.filter((s) => !s.leftOn).map((s) => `${group(s)}|${s.roll}`))
  // An empty roll gets the next number after every roll in the class and in the file.
  const last = new Map<string, number>()
  for (const { data } of drafts) last.set(group(data), Math.max(last.get(group(data)) ?? nextRoll(now.students, data.classId, data.sessionId) - 1, data.roll || 0))

  const out: SheetCheck = { good: [], bad: [], already: 0 }
  for (const { n, data, problems, noRoll } of drafts) {
    if (known.has(same(data))) { out.already++; continue }
    const parsed = studentSchema.safeParse(noRoll ? { ...data, roll: last.get(group(data))! + 1 } : data)
    const found = [...problems]
    for (const issue of parsed.error?.issues ?? []) {
      const field = issue.path[0] as SheetField
      if (!found.some((p) => p.field === field)) found.push({ field, error: field === 'bloodGroup' ? 'xl.badBlood' : issue.message })
    }
    const place = parsed.success ? `${group(parsed.data)}|${parsed.data.roll}` : ''
    if (parsed.success && !found.length && !parsed.data.leftOn && taken.has(place)) found.push({ field: 'roll', error: 'err.rollTaken' })
    if (!parsed.success || found.length) { out.bad.push({ row: n, name: data.nameBn, problems: found }); continue }
    if (noRoll) last.set(group(data), parsed.data.roll)
    known.add(same(parsed.data))
    if (!parsed.data.leftOn) taken.add(place)
    out.good.push({ row: n, data: parsed.data })
  }
  return out
}

export const SHEET_BLOOD = BLOOD_GROUPS.filter(Boolean)
