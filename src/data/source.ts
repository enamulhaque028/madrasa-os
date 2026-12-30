import type { AuditEntry, CollectionName, Collections, Member, Student, StudentFile, Trashable, WithId } from '@/domain/schemas'

export type Unsubscribe = () => void

/** Plain set-up records. Students have their own save, which also gives out the number. */
export type SetupName = Exclude<CollectionName, 'students'>

export class ChangedError extends Error {
  readonly code = 'changed'
}

/** Firestore checks at most 20 other records per commit, and each student needs two. */
export const STUDENTS_AT_ONCE = 8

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
