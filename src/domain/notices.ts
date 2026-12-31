import { hijriOf } from './calendars'
import type { Notice, WithId } from './schemas'

/** Newest first: by date, then by number. */
export const newestNotice = (a: WithId<Notice>, b: WithId<Notice>) => b.on.localeCompare(a.on) || b.number.localeCompare(a.number) || a.id.localeCompare(b.id)

/** The moon correction for a new notice: the one last used in the same Hijri month, or none. */
export function usualShift(rows: WithId<Notice>[], on: string): number {
  const month = (n: { on: string; hijriShift: number }) => { const h = hijriOf(n.on, n.hijriShift); return h.year * 12 + h.month }
  return [...rows].sort(newestNotice).find((n) => month(n) === month({ on, hijriShift: n.hijriShift }))?.hijriShift ?? 0
}

/** Reference number of a notice: 2026/012. */
export const noticeNumber = (yy: string, n: number) => `20${yy}/${String(n).padStart(3, '0')}`
export const noticeSummary = (n: Notice) => (n.number ? `${n.title} (${n.number})` : n.title)
