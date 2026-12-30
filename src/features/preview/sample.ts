// Invented figures for the design previews, shown only in the demo.
// Phases 3 to 5 replace these with real records.
import { DEMO_STUDENTS } from '@/data/demo'

export type SampleStudent = { id: string; name: string; classId: string; roll: number; residential: boolean; fees: { label: string; amount: number }[] }

export const students: SampleStudent[] = DEMO_STUDENTS.map((s, i) => {
  const monthly = s.residential ? 3500 : 1200
  const dueMonths = [2, 0, 1, 0, 3, 0, 1][i % 7]!
  return {
    id: s.id, name: s.nameBn, classId: s.classId, roll: s.roll, residential: s.residential,
    fees: [
      ...['অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'].slice(3 - dueMonths).map((m) => ({ label: `মাসিক ফি, ${m}`, amount: monthly })),
      ...(dueMonths > 1 ? [{ label: 'দ্বিতীয় সাময়িক পরীক্ষার ফি', amount: 500 }] : []),
    ],
  }
})
export const due = (s: SampleStudent) => s.fees.reduce((sum, f) => sum + f.amount, 0)

export const months = [
  { month: 7, income: 412, expense: 365 }, { month: 8, income: 438, expense: 391 }, { month: 9, income: 401, expense: 418 },
  { month: 10, income: 476, expense: 402 }, { month: 11, income: 455, expense: 429 }, { month: 12, income: 523, expense: 447 },
]
export const fundBalances = [
  { id: 'f1', amount: 184500 }, { id: 'f2', amount: 96200 }, { id: 'f3', amount: 58750 }, { id: 'f4', amount: 312000 },
]
export const receipts = [
  { no: 'R-001248', who: 'আহমাদ হাসান', what: 'মাসিক ফি, ডিসেম্বর', amount: 3500 },
  { no: 'R-001247', who: 'আলহাজ্ব আব্দুস সালাম', what: 'যাকাত ফান্ড', amount: 10000 },
  { no: 'R-001246', who: 'ইউসুফ জামিল', what: 'মাসিক ফি, ডিসেম্বর', amount: 1200 },
  { no: 'R-001245', who: 'নাম প্রকাশে অনিচ্ছুক', what: 'লিল্লাহ বোর্ডিং', amount: 5000 },
]
export const totals = { students: 342, newStudents: 9, today: 19700, receiptsToday: 4, month: 523000, monthTarget: 640000, due: 117000, dueStudents: 48 }
