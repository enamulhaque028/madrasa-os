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
  // Bangladeshi mobile number, however it was typed; kept as 01XXXXXXXXX.
  phone: z.string().transform((v) => toEnDigits(v).replace(/[\s()-]/g, '').replace(/^\+?88(?=01)/, '')).pipe(z.string().regex(/^01[3-9]\d{8}$/, 'err.phone')),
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
})
export type Student = z.infer<typeof studentSchema>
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
  action: 'create' | 'update' | 'delete' | 'restore'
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
}
export type CollectionName = keyof Collections
/** Records an admin can move to the Trash and restore. Money records are never on this list: they are cancelled. */
export type Trashable = Exclude<CollectionName, 'settings'>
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
} satisfies Record<CollectionName, z.ZodType>
