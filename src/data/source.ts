import type { AuditEntry, CollectionName, Collections, Member, Trashable, WithId } from '@/domain/schemas'

export type Unsubscribe = () => void

/** Everything the screens may ask of the database. No screen imports Firebase directly. */
export interface DataSource {
  readonly demo: boolean
  /** Every record, including those in the Trash (`deletedAt` set). Screens use `useRows`, which separates them. */
  watch<C extends CollectionName>(name: C, onData: (rows: WithId<Collections[C]>[]) => void, onError: (e: Error) => void): Unsubscribe
  /** Creates or replaces one record and writes its activity-log entry in the same commit. */
  save<C extends CollectionName>(name: C, id: string | null, data: Collections[C], summary: string): Promise<void>
  /** Moves a record to the Trash or brings it back, with its activity-log entry. Admins only. */
  setTrashed(name: Trashable, id: string, trashed: boolean, summary: string): Promise<void>
  recentAudit(limit: number): Promise<WithId<AuditEntry>[]>
}

export type Account = { email: string; name: string; photo: string | null }

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'notMember'; account: Account }
  | { status: 'error'; account: Account | null; message: string }
  | { status: 'ready'; account: Account; member: WithId<Member>; source: DataSource }
