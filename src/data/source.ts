import type { AccountChange, Discount } from '@/domain/fees'
import type { AuditEntry, Charges, CollectionName, Collections, Donor, Entry, FeeAccount, Member, NewEntry, Notice, Payment, Student, StudentFile, Trashable, WithId } from '@/domain/schemas'

export type Unsubscribe = () => void

/** Plain set-up records. Students, notices and money have their own methods. */
export type SetupName = Exclude<CollectionName, 'students' | 'feeAccounts' | 'notices'>

export class ChangedError extends Error {
  readonly code = 'changed'
}

/** Firestore checks at most 20 other records per commit, and each student needs two. */
export const STUDENTS_AT_ONCE = 8

/** Fee accounts changed in one commit by the monthly run. */
export const ACCOUNTS_AT_ONCE = 20

export type NewPayment = Pick<Payment, 'studentId' | 'name' | 'className' | 'roll' | 'method' | 'reference' | 'byName'> & {
  lines: { key: string; amount: number }[]
  /** Coming months being paid early: they are added to the account if they appear in `lines`. */
  advance: Charges
}

/** Everything the screens may ask of the database. No screen imports Firebase directly. */
export interface DataSource {
  readonly demo: boolean
  /** Every record, including those in the Trash (`deletedAt` set). Screens use `useRows`, which separates them. */
  watch<C extends CollectionName>(name: C, onData: (rows: WithId<Collections[C]>[]) => void, onError: (e: Error) => void): Unsubscribe
  /** Creates or replaces one record and writes its activity-log entry in the same commit. */
  save<C extends SetupName>(name: C, id: string | null, data: Collections[C], summary: string): Promise<void>
  /** Moves a record to the Trash or brings it back, with its activity-log entry. Admins only. */
  setTrashed(name: Trashable | 'studentFiles', id: string, trashed: boolean, summary: string): Promise<void>
  /**
   * Saves a student and returns the student number; a new one (id null) gets the next free number.
   * `photo` is the full-size picture: leave it out to keep the current one, '' removes it.
   * `seen` is the version the form was opened with: throws ChangedError if someone saved a newer one.
   */
  saveStudent(id: string | null, data: Student, options?: { photo?: string; seen?: Date }): Promise<string>
  /** Adds up to STUDENTS_AT_ONCE new students together: all are saved or none. Returns their numbers. */
  addStudents(list: Student[]): Promise<string[]>
  /** Changes up to STUDENTS_AT_ONCE students together: all or none. `seen` as in saveStudent. */
  updateStudents(list: { id: string; data: Student; seen?: Date }[]): Promise<void>
  /** Adds fees to up to ACCOUNTS_AT_ONCE accounts, or lowers or drops unpaid ones (admins only). A charge already there is left alone. */
  changeCharges(list: AccountChange[], summary: string): Promise<void>
  /** Admins only. `end` stops a standing discount. */
  discountFee(studentId: string, change: Discount | { end: string }, summary: string): Promise<void>
  /** Receipt number, payment, balance and log entry together. ChangedError if those fees are no longer unpaid. */
  takePayment(payment: NewPayment): Promise<WithId<Payment>>
  /** Puts the money back as unpaid. The receipt stays, marked cancelled. Admins only. */
  cancelPayment(id: string, reason: string): Promise<void>
  /** Receipts of one student, or between two dates, newest first. */
  watchPayments(which: { studentId: string } | { from: string; to: string }, onData: (rows: WithId<Payment>[]) => void, onError: (e: Error) => void): Unsubscribe
  /** Every account and receipt, straight from the server, for the balance check. */
  allFees(): Promise<{ accounts: WithId<FeeAccount>[]; payments: WithId<Payment>[] }>
  /** Number, entry and log entry together. `newDonor` is added to the donor list in the same step. */
  recordMoney(entry: NewEntry, newDonor?: Donor): Promise<WithId<Entry>>
  /** Takes the entry out of its fund. It stays, marked cancelled. Admins only. */
  cancelMoney(id: string, reason: string): Promise<void>
  /** Donations of one donor, or all entries between two dates, newest first. */
  watchMoney(which: { donorId: string } | { from: string; to: string }, onData: (rows: WithId<Entry>[]) => void, onError: (e: Error) => void): Unsubscribe
  /** Income minus expenses of each fund, and all fees received, added up by the server. Needs internet. */
  balances(fundIds: string[]): Promise<{ funds: Record<string, number>; fees: number }>
  /** Whether anything was ever recorded in this fund. */
  fundUsed(fundId: string): Promise<boolean>
  /**
   * Receipts and entries of months gone by, once (not live), for the dashboard's chart. Reads the copy on this computer when it
   * is complete, so opening the dashboard again costs almost nothing.
   */
  pastMoney(from: string, to: string): Promise<{ payments: WithId<Payment>[]; entries: WithId<Entry>[] }>
  /** Saves a notice and returns its id. The first time it is published it gets the next number. `seen` as in saveStudent. */
  saveNotice(id: string | null, data: Omit<Notice, 'number'>, seen?: Date): Promise<string>
  studentPhoto(id: string): Promise<string>
  /** Includes files in the Trash. Office and admin only. */
  studentFiles(studentId: string): Promise<WithId<StudentFile>[]>
  addStudentFile(file: StudentFile): Promise<void>
  recentAudit(limit: number): Promise<WithId<AuditEntry>[]>
}

export type Account = { email: string; name: string; photo: string | null }

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'notMember'; account: Account }
  | { status: 'error'; account: Account | null; message: string }
  | { status: 'ready'; account: Account; member: WithId<Member>; source: DataSource }
