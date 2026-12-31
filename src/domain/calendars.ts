// The Bangla and Hijri dates printed on notices, worked out from 'YYYY-MM-DD' text.
import { digits, type Lang } from './format'

const DAY = 86_400_000
const utc = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
type Parts = { day: number; month: number; year: number }

const BANGLA: Record<Lang, string[]> = {
  bn: ['বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন', 'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র'],
  en: ['Boishakh', 'Joishtho', 'Asharh', 'Srabon', 'Bhadro', 'Ashwin', 'Kartik', 'Ogrohayon', 'Poush', 'Magh', 'Falgun', 'Choitro'],
}
const HIJRI: Record<Lang, string[]> = {
  bn: ['মুহাররম', 'সফর', 'রবিউল আউয়াল', 'রবিউস সানি', 'জুমাদাল উলা', 'জুমাদাল উখরা', 'রজব', 'শাবান', 'রমজান', 'শাওয়াল', 'জিলকদ', 'জিলহজ'],
  en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Ukhra', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhul Qadah', 'Dhul Hijjah'],
}

/** The calendar of Bangladesh as revised in 2019: six months of 31 days from 14 April, Falgun 29 (30 in a leap year), the rest 30. */
export function banglaOf(iso: string): Parts {
  const at = utc(iso)
  const y = Number(iso.slice(0, 4))
  const start = at >= Date.UTC(y, 3, 14) ? y : y - 1
  const falgun = new Date(Date.UTC(start + 1, 1, 29)).getUTCMonth() === 1 ? 30 : 29
  let day = (at - Date.UTC(start, 3, 14)) / DAY
  let month = 0
  for (const length of [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, falgun, 30]) {
    if (day < length) break
    day -= length
    month++
  }
  return { day: day + 1, month: month + 1, year: start - 593 }
}

const saudi = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' })
/**
 * Bangladesh follows its own moon sighting, normally one day after the Saudi calendar, which is what this gives.
 * `shift` corrects it by a day or two when the moon was seen earlier or later.
 */
export function hijriOf(iso: string, shift = 0): Parts {
  const parts = Object.fromEntries(saudi.formatToParts(utc(iso) + (shift - 1) * DAY).map((p) => [p.type, Number(p.value)]))
  return { day: parts.day!, month: parts.month!, year: parts.year! }
}

const words = ({ day, month, year }: Parts, names: Record<Lang, string[]>, lang: Lang) => digits(`${day} ${names[lang][month - 1]} ${year}`, lang)
export const banglaText = (iso: string, lang: Lang) => words(banglaOf(iso), BANGLA, lang)
export const hijriText = (iso: string, shift: number, lang: Lang) => words(hijriOf(iso, shift), HIJRI, lang)
