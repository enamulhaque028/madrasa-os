// One schema per record type. Forms, imports and restore all validate with these.
// Error messages are translation keys (see src/ui/i18n.ts).
import { z } from 'zod'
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
}
export type CollectionName = keyof Collections
/** Records an admin can move to the Trash and restore. Money records are never on this list: they are cancelled. */
export type Trashable = Exclude<CollectionName, 'settings'>
/** `deletedAt` is set while the record is in the Trash. */
export type WithId<T> = T & { id: string; deletedAt?: Date }

export const SCHEMAS = {
  settings: profileSchema,
  sessions: sessionSchema,
  classes: classSchema,
  funds: fundSchema,
  expenseCategories: categorySchema,
  members: memberSchema,
} satisfies Record<CollectionName, z.ZodType>
