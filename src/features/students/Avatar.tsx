import type { Student } from '@/domain/schemas'

export function Avatar({ student }: { student: Student }) {
  if (student.thumb) return <img src={student.thumb} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
  const letter = [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(student.nameBn)][0]?.segment
  return <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-tint font-bold text-brand">{letter}</span>
}
