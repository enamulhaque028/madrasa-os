// One schema per record type. Forms, imports and restore all validate with these.
// Error messages are translation keys (see src/ui/i18n.ts).
import { z } from 'zod'
import { toEnDigits } from './format'
import { ROLES } from './roles'

const text = (max: number) => z.string().trim().max(max, 'err.tooLong')
const required = (max: number) => text(max).min(1, 'err.required')
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'err.date')

export const profileSchema = z.object({
  nameBn: required(120),
  nameEn: text(120),
  addressBn: text(240),
  phone: text(40),
  email: z.union([z.literal(''), z.email('err.email')]),
  established: text(20),
  registrationNo: text(60),
  // Small pictures as data: addresses, printed on ID cards. Missing in profiles saved before 2026-12-31.
  logo: z.string().max(60_000).default(''),
  signature: z.string().max(40_000).default(''),
  // The fund that fee money belongs to; '' until an admin chooses one.
  feeFundId: z.string().max(60).default(''),
})

export const sessionSchema = z
  .object({ name: required(60), startsOn: isoDate, endsOn: isoDate, active: z.boolean() })
  .refine((s) => s.endsOn > s.startsOn, { path: ['endsOn'], message: 'err.dateOrder' })

export const classSchema = z.object({
  name: required(60),
  department: required(60),
  order: z.number('err.number').int('err.number').min(0, 'err.number').max(999, 'err.number'),
  active: z.boolean(),
})

export const fundSchema = z.object({
  name: required(60),
  // Restricted money (such as Zakat) may only be spent on its own purpose.
  restricted: z.boolean(),
  active: z.boolean(),
})

export const categorySchema = z.object({ name: required(60), active: z.boolean() })

export const memberSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('err.email')),
  name: required(80),
  role: z.enum(ROLES),
  active: z.boolean(),
})

const optionalDate = z.union([z.literal(''), isoDate])
export const BLOOD_GROUPS = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const

// Bangladeshi mobile number, however it was typed; kept as 01XXXXXXXXX.
const typedPhone = z.string().transform((v) => toEnDigits(v).replace(/[\s()-]/g, '').replace(/^\+?88(?=01)/, ''))
const MOBILE = /^01[3-9]\d{8}$/

/** The record id is the student number, such as 260017. */
export const studentSchema = z.object({
  nameBn: required(80),
  nameEn: text(80),
  birthDate: optionalDate,
  bloodGroup: z.enum(BLOOD_GROUPS),
  fatherName: required(80),
  motherName: text(80),
  // Only when the guardian is not the father.
  guardianName: text(80),
  phone: typedPhone.pipe(z.string().regex(MOBILE, 'err.phone')),
  address: text(240),
  classId: z.string().min(1, 'err.pick'),
  sessionId: z.string().min(1, 'err.pick'),
  roll: z.number('err.roll').int('err.roll').min(1, 'err.roll').max(999, 'err.roll'),
  residential: z.boolean(),
  admittedOn: isoDate,
  // Empty while studying here.
  leftOn: optionalDate,
  // The day the guardian agreed to the madrasa keeping this information.
  consentOn: optionalDate,
  // Tiny photo for lists; the full one is in studentPhotos.
  thumb: z.string().max(9000),
  // Where they were until a change in the middle of a session, oldest first. An empty class: away. Only fees use it.
  earlier: z.array(z.object({ before: z.string(), classId: z.string(), residential: z.boolean() })).optional(),
})
export type Student = z.infer<typeof studentSchema>

const month = z.string().regex(/^\d{4}-\d{2}$/, 'err.pick')
const money = z.number('err.amount').int('err.amount').min(0, 'err.amount').max(1_000_000, 'err.amount')
export const FEE_WHO = ['all', 'residential', 'day', 'new'] as const
/** One fee of one session, with its amount for each class (missing or 0: that class does not pay it). */
export const feePlanSchema = z.object({
  name: required(60),
  sessionId: z.string().min(1, 'err.pick'),
  kind: z.enum(['monthly', 'once']),
  // Monthly: the first month charged. Once: the month it falls due.
  month,
  who: z.enum(FEE_WHO),
  rates: z.record(z.string(), money),
  active: z.boolean(),
})

const total = z.number().int().min(0)
/** `full` is the rate before a standing discount, `off` a later reduction by an admin. Unpaid = amount - off - paid. */
const chargeSchema = z.object({ name: z.string(), month: z.string(), monthly: z.boolean(), full: total, amount: total, off: total, paid: total,
  // Its fee was deleted: what was paid stays, and nothing more is due, even if the receipt is cancelled.
  closed: z.boolean().optional() })
/** All fees of one student. The record id is the student number. */
export const feeAccountSchema = z.object({
  charges: z.record(z.string(), chargeSchema),
  // Taken off each coming charge of a fee plan.
  discounts: z.record(z.string(), z.object({ off: total, reason: z.string() })),
  charged: total, off: total, paid: total, due: total,
})

export const PAY_METHODS = ['cash', 'bkash', 'nagad', 'bank'] as const
const lineSchema = z.object({ key: z.string(), name: z.string(), month: z.string(), monthly: z.boolean(), amount: total })
/** A receipt. The record id is its number, such as F-26-00012. Name, class and amounts are kept as they were that day. */
export const paymentSchema = z.object({
  studentId: z.string(), name: z.string(), className: z.string(), roll: z.number().int(),
  lines: z.array(lineSchema).min(1),
  amount: z.number().int().min(1),
  // Still unpaid right after this payment.
  dueAfter: total,
  method: z.enum(PAY_METHODS),
  reference: text(60),
  paidOn: isoDate,
  by: z.string(), byName: z.string(),
  cancelledOn: z.string().optional(), cancelledBy: z.string().optional(), cancelReason: z.string().optional(),
})
export type FeePlan = z.infer<typeof feePlanSchema>
export type Charge = z.infer<typeof chargeSchema>
export type Charges = Record<string, Charge>
export type FeeAccount = z.infer<typeof feeAccountSchema>
export type PaymentLine = z.infer<typeof lineSchema>
export type Payment = z.infer<typeof paymentSchema>

export const donorSchema = z.object({
  name: required(80),
  phone: typedPhone.pipe(z.string().refine((v) => v === '' || MOBILE.test(v), 'err.phone')),
  address: text(240),
  note: text(200),
})
export type Donor = z.infer<typeof donorSchema>

export const ENTRY_KINDS = ['donation', 'income', 'expense'] as const
/** Other income. `opening` is money a fund already had when the madrasa started using the app. */
export const INCOME_TYPES = ['rent', 'land', 'sale', 'grant', 'opening', 'other'] as const
export const MAX_ENTRY = 100_000_000
/** Money received or spent, always in one fund. The record id is its number, such as D-26-00012. Names are kept as they were that day. */
export const entrySchema = z.object({
  kind: z.enum(ENTRY_KINDS),
  fundId: z.string().min(1, 'err.pick'), fundName: required(60),
  // Donation: the donor, '' when they asked not to be named. Others: ''.
  donorId: z.string(),
  // Who gave it, or who was paid.
  name: text(80),
  // Expense: the category and its name. Income: one of INCOME_TYPES. Donation: ''.
  categoryId: z.string(), category: text(60),
  note: text(200),
  amount: z.number().int().min(1).max(MAX_ENTRY),
  method: z.enum(PAY_METHODS), reference: text(60),
  on: isoDate,
  by: z.string(), byName: z.string(),
  // Its effect on the fund: { fundId: amount }, below zero for an expense. Removed when cancelled.
  change: z.record(z.string(), z.number().int()).optional(),
  cancelledOn: z.string().optional(), cancelledBy: z.string().optional(), cancelReason: z.string().optional(),
})
export type Entry = z.infer<typeof entrySchema>
export type EntryKind = Entry['kind']
export type NewEntry = Omit<Entry, 'by' | 'change' | 'cancelledOn' | 'cancelledBy' | 'cancelReason'>

export const NOTICE_STATES = ['draft', 'published', 'archived'] as const
export const noticeSchema = z.object({
  title: required(120),
  body: required(6000),
  on: isoDate,
  // Days added to the calculated Hijri date, to follow the moon sighting.
  hijriShift: z.number().int().min(-2).max(2),
  // Printed under the line for the signature.
  signedBy: text(80),
  state: z.enum(NOTICE_STATES),
  // Given when first published, such as 2026/012, and never changed; '' while a draft.
  number: z.string(),
})
export type Notice = z.infer<typeof noticeSchema>

/** A scan or PDF as a data: address. */
export type StudentFile = { studentId: string; name: string; data: string }

export type Profile = z.infer<typeof profileSchema>
export type Session = z.infer<typeof sessionSchema>
export type ClassRoom = z.infer<typeof classSchema>
export type Fund = z.infer<typeof fundSchema>
export type Category = z.infer<typeof categorySchema>
export type Member = z.infer<typeof memberSchema>

export type AuditEntry = {
  at: Date | null
  by: string
  action: 'create' | 'update' | 'delete' | 'restore' | 'cancel'
  target: string
  summary: string
}

/** Collection name -> record type. The data layer accepts only these names. */
export type Collections = {
  settings: Profile
  sessions: Session
  classes: ClassRoom
  funds: Fund
  expenseCategories: Category
  members: Member
  students: Student
  feePlans: FeePlan
  feeAccounts: FeeAccount
  donors: Donor
  notices: Notice
}
export type CollectionName = keyof Collections
/** Records an admin can move to the Trash and restore. Money records are never on this list: they are cancelled. */
export type Trashable = Exclude<CollectionName, 'settings' | 'feeAccounts'>
/** `deletedAt` is set while the record is in the Trash. */
export type WithId<T> = T & { id: string; deletedAt?: Date; updatedAt?: Date }

export const SCHEMAS = {
  settings: profileSchema,
  sessions: sessionSchema,
  classes: classSchema,
  funds: fundSchema,
  expenseCategories: categorySchema,
  members: memberSchema,
  students: studentSchema,
  feePlans: feePlanSchema,
  feeAccounts: feeAccountSchema,
  donors: donorSchema,
  notices: noticeSchema,
} satisfies Record<CollectionName, z.ZodType>
