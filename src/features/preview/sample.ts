// Invented figures for the design previews, shown only in the demo.
// Phases 2 to 4 replace these with real records.
export type SampleStudent = { id: string; name: string; classId: string; roll: number; guardian: string; phone: string; residential: boolean; fees: { label: string; amount: number }[] }

const NAMES = ['মুহাম্মদ আব্দুল্লাহ', 'আহমাদ হাসান', 'ইবরাহীম খলিল', 'ইউসুফ জামিল', 'উসমান গনি', 'হামযা রহমান', 'আবু বকর সিদ্দীক', 'সালমান ফারসি', 'বিলাল হোসাইন', 'মাহমুদুল হাসান', 'তালহা যুবায়ের', 'আনাস মালিক', 'মুআয ইসলাম', 'সুফিয়ান সাওরী', 'নোমান আহমাদ', 'যায়েদ কারীম']
const GUARDIANS = ['আব্দুর রহীম', 'নূরুল ইসলাম', 'শফিকুর রহমান', 'কামাল উদ্দীন', 'জহিরুল হক']
const CLASSES = ['c1', 'c2', 'c3', 'c4', 'c5']

export const students: SampleStudent[] = NAMES.map((name, i) => {
  const residential = i % 3 !== 0
  const monthly = residential ? 3500 : 1200
  const dueMonths = [2, 0, 1, 0, 3, 0, 1][i % 7]!
  return {
    id: `26${String(i + 1).padStart(4, '0')}`, name, classId: CLASSES[i % 5]!, roll: Math.floor(i / 5) + 1,
    guardian: GUARDIANS[i % 5]!, phone: `01700-0000${String(i + 10)}`, residential,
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
