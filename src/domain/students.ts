import { searchKey } from './format'
import type { ClassRoom, Session, Student, WithId } from './schemas'

export const SHOW = ['now', 'residential', 'day', 'left'] as const
export type Show = (typeof SHOW)[number]
const shown: Record<Show, (s: Student) => boolean> = {
  now: (s) => !s.leftOn,
  residential: (s) => !s.leftOn && s.residential,
  day: (s) => !s.leftOn && !s.residential,
  left: (s) => !!s.leftOn,
}

/** The list as the screen shows it: by class order, then roll. */
export function findStudents(rows: WithId<Student>[], classes: WithId<ClassRoom>[], f: { text: string; classId: string; show: Show }): WithId<Student>[] {
  const order = new Map(classes.map((c) => [c.id, c.order]))
  // A phone number may be typed with a dash.
  const key = searchKey(f.text).replace(/(\d)-(?=\d)/g, '$1')
  return rows
    .filter((s) => shown[f.show](s) && (!f.classId || s.classId === f.classId)
      && (!key || searchKey(`${s.nameBn} ${s.nameEn} ${s.id} ${s.phone} ${s.fatherName} ${s.guardianName}`).includes(key)))
    .sort((a, b) => (order.get(a.classId) ?? 999) - (order.get(b.classId) ?? 999) || a.classId.localeCompare(b.classId) || a.roll - b.roll || a.id.localeCompare(b.id))
}

/** The session running today, or else the latest one in use. */
export function currentSession(sessions: WithId<Session>[], today: string): WithId<Session> | undefined {
  const latest = sessions.filter((s) => s.active).sort((a, b) => b.startsOn.localeCompare(a.startsOn))
  return latest.find((s) => s.startsOn <= today && today <= s.endsOn) ?? latest[0]
}

const together = (s: Student, classId: string, sessionId: string) => !s.leftOn && s.classId === classId && s.sessionId === sessionId
export const nextRoll = (rows: WithId<Student>[], classId: string, sessionId: string): number =>
  Math.max(0, ...rows.filter((s) => together(s, classId, sessionId)).map((s) => s.roll)) + 1
export const rollTaken = (rows: WithId<Student>[], id: string | undefined, s: Student): boolean =>
  !s.leftOn && rows.some((r) => r.id !== id && r.roll === s.roll && together(r, s.classId, s.sessionId))

/** Rolls for students moving into a class: the wanted ones (null = any), and the lowest free numbers for the rest. */
export function freeRolls(wanted: (number | null)[], taken: ReadonlySet<number>): number[] {
  const used = new Set([...taken, ...wanted.filter((w) => w !== null)])
  let next = 1
  return wanted.map((w) => {
    if (w !== null) return w
    while (used.has(next)) next++
    return next++
  })
}
