export type Lang = 'bn' | 'en'

const BN = '০১২৩৪৫৬৭৮৯'

export const toBnDigits = (s: string): string => s.replace(/\d/g, (d) => BN[Number(d)]!)
export const toEnDigits = (s: string): string => s.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)))

export const digits = (value: string | number, lang: Lang): string =>
  lang === 'bn' ? toBnDigits(String(value)) : String(value)

/** 1234567 -> 12,34,567 (lakh / crore grouping). */
export function groupBd(n: number): string {
  const sign = n < 0 ? '-' : ''
  const s = String(Math.abs(Math.trunc(n)))
  if (s.length <= 3) return sign + s
  return sign + s.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',') + ',' + s.slice(-3)
}

export const count = (n: number, lang: Lang): string => digits(groupBd(n), lang)
export const taka = (n: number, lang: Lang): string =>
  (n < 0 ? '-' : '') + '৳' + digits(groupBd(Math.abs(n)), lang)

/** Reads an amount typed with Bangla or English digits. Whole taka only; null when invalid. */
export function parseTaka(input: string): number | null {
  const s = toEnDigits(input).replace(/[,\s৳]/g, '')
  if (!/^\d{1,10}$/.test(s)) return null
  return Number(s)
}

const MONTHS: Record<Lang, string[]> = {
  bn: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
}
export const monthName = (month1to12: number, lang: Lang): string => MONTHS[lang][month1to12 - 1] ?? ''

const SHORT_BN = ['জানু', 'ফেব', 'মার্চ', 'এপ্রি', 'মে', 'জুন', 'জুলাই', 'আগ', 'সেপ্ট', 'অক্টো', 'নভে', 'ডিসে']
/** For tight places such as chart axes. */
export const monthShort = (month1to12: number, lang: Lang): string =>
  lang === 'bn' ? (SHORT_BN[month1to12 - 1] ?? '') : monthName(month1to12, 'en').slice(0, 3)

/** '2027-01-05' -> '৫ জানুয়ারি ২০২৭'. Works on the text, so time zones cannot shift the day. */
export function dateText(iso: string, lang: Lang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso)
  if (!m) return iso
  return digits(`${Number(m[3])} ${monthName(Number(m[2]), lang)} ${m[1]}`, lang)
}

/** '2026-12' -> 'ডিসেম্বর ২০২৬' */
export const monthText = (month: string, lang: Lang): string => digits(`${monthName(Number(month.slice(5)), lang)} ${month.slice(0, 4)}`, lang)
/** Months in order. Three or more in a row become 'সেপ্টেম্বর – ডিসেম্বর ২০২৬'. */
export function monthsText(months: string[], lang: Lang): string {
  const at = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5))
  const [first, last] = [months[0]!, months.at(-1)!]
  if (months.length > 2 && at(last) - at(first) === months.length - 1) return `${first.slice(0, 4) === last.slice(0, 4) ? monthName(Number(first.slice(5)), lang) : monthText(first, lang)} – ${monthText(last, lang)}`
  // The year is written once when it is the same.
  return months.map((m, i) => (months[i + 1]?.slice(0, 4) === m.slice(0, 4) ? monthName(Number(m.slice(5)), lang) : monthText(m, lang))).join(', ')
}

/** 01700000010 -> 01700-000010 */
export const phoneText = (phone: string, lang: Lang): string => digits(phone.replace(/^(\d{5})(\d{6})$/, '$1-$2'), lang)

/** Today in Bangladesh, whatever the computer's own time zone is. */
export const todayInDhaka = (now = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)

/**
 * Same text for search however it was typed. NFKD + NFC makes the two encodings of
 * য়, ড় and ঢ় equal; Bangla digits become English ones.
 */
export const searchKey = (s: string): string =>
  toEnDigits(s.normalize('NFKD').normalize('NFC')).toLowerCase().replace(/\s+/g, ' ').trim()
