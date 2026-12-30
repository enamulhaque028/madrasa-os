// The only file that talks to Firebase. Loaded on demand, so the demo never downloads it.
import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import {
  CACHE_SIZE_UNLIMITED, collection, deleteField, doc, getCountFromServer, getDoc, getDocFromServer, getDocs, getDocsFromCache, getDocsFromServer, initializeFirestore,
  limit as take, onSnapshot, orderBy, persistentLocalCache, persistentMultipleTabManager, query, runTransaction, serverTimestamp, terminate, clearIndexedDbPersistence,
  Timestamp, where, writeBatch, type DocumentData, type Firestore, type QueryDocumentSnapshot, type Transaction,
} from 'firebase/firestore'
import { todayInDhaka } from '@/domain/format'
import { SCHEMAS, memberSchema, studentSchema, type AuditEntry, type CollectionName, type Student, type StudentFile, type WithId } from '@/domain/schemas'
import { ChangedError, type Account, type AuthState, type DataSource, type Unsubscribe } from './source'

const accountOf = (u: User): Account => ({ email: (u.email ?? '').toLowerCase(), name: u.displayName ?? '', photo: u.photoURL })

type Snap = QueryDocumentSnapshot<DocumentData>
const dateOf = (v: unknown) => (v instanceof Timestamp ? v.toDate() : undefined)

/** A stored record as the screens see it; null when it does not match its schema (reported, never shown half-read). */
function readRow(name: CollectionName, snap: Snap): WithId<object> | null {
  const raw = snap.data({ serverTimestamps: 'estimate' })
  const parsed = SCHEMAS[name].safeParse(raw)
  if (!parsed.success) {
    console.error(`Skipped invalid record ${name}/${snap.id}`, parsed.error.issues)
    return null
  }
  return {
    ...parsed.data, id: snap.id,
    ...('deletedAt' in raw && { deletedAt: dateOf(raw.deletedAt) ?? new Date(0) }),
    ...('updatedAt' in raw && { updatedAt: dateOf(raw.updatedAt) }),
  }
}

/**
 * Live rows of a large collection whose records all carry `updatedAt` and are never erased. Starts from the copy on
 * this computer and downloads only what changed since, because the free plan allows 50,000 reads a day. The server's
 * record count (one read) then proves nothing is missing; if it differs, everything is loaded again.
 */
function watchChanges(db: Firestore, name: CollectionName, onRows: (rows: WithId<object>[]) => void, onError: (e: Error) => void): Unsubscribe {
  const all = collection(db, name)
  const docs = new Map<string, Snap>()
  let stopped = false
  let stop: Unsubscribe = () => {}
  const emit = () => onRows([...docs.values()].flatMap((d) => readRow(name, d) ?? []))
  const everything = () => {
    stop()
    stop = onSnapshot(all, (snap) => {
      docs.clear()
      snap.docs.forEach((d) => docs.set(d.id, d))
      emit()
    }, onError)
  }
  const start = async () => {
    const saved = await getDocsFromCache(all).then((s) => s.docs, () => [])
    if (stopped) return
    if (!saved.length) return everything()
    saved.forEach((d) => docs.set(d.id, d))
    emit()
    const newest = Math.max(0, ...saved.map((d) => dateOf(d.get('updatedAt'))?.getTime() ?? 0))
    let checked = false
    // Ten minutes of overlap covers saves that overtook each other.
    stop = onSnapshot(query(all, where('updatedAt', '>', new Date(newest - 600_000))), { includeMetadataChanges: true }, (snap) => {
      snap.docs.forEach((d) => docs.set(d.id, d))
      emit()
      if (checked || snap.metadata.fromCache) return
      checked = true
      getCountFromServer(all).then((c) => { if (!stopped && c.data().count !== docs.size) everything() }, () => { checked = false })
    }, onError)
  }
  void start()
  return () => { stopped = true; stop() }
}

const refuseOffline = () => { if (navigator.onLine === false) throw new Error('offline') }

export function createSource(db: Firestore, email: string): DataSource {
  const newLog = () => doc(collection(db, 'auditLog'))
  const entry = (action: AuditEntry['action'], target: string, summary: string) =>
    ({ at: serverTimestamp(), by: email, action, target, summary: summary.slice(0, 200) })
  const write = (tx: Transaction, key: string, data: Student, photo: string | undefined, action: AuditEntry['action']) => {
    const log = newLog()
    tx.set(doc(db, 'students', key), { ...data, updatedAt: serverTimestamp(), auditId: log.id })
    if (photo !== undefined) tx.set(doc(db, 'studentPhotos', key), { data: photo, auditId: log.id })
    tx.set(log, entry(action, `students/${key}`, `${data.nameBn} (${key})`))
  }
  /** Saves changed students in one commit, unless someone saved a newer version of any of them. */
  const change = (list: { id: string; data: Student; seen?: Date; photo?: string }[]) => runTransaction(db, async (tx) => {
    const now = await Promise.all(list.map((s) => tx.get(doc(db, 'students', s.id))))
    if (now.some((snap, i) => !snap.exists() || dateOf(snap.get('updatedAt'))?.getTime() !== list[i]!.seen?.getTime())) throw new ChangedError()
    for (const s of list) write(tx, s.id, s.data, s.photo, 'update')
  })
  /** Gives each new student the next free number and saves them in one commit. */
  const create = async (list: { data: Student; photo?: string }[]): Promise<string[]> => {
    const yy = todayInDhaka().slice(2, 4)
    const counter = doc(db, 'counters', `students-${yy}`)
    for (let attempt = 1; ; attempt++) {
      let last = 0
      try {
        return await runTransaction(db, async (tx) => {
          const before = (await tx.get(counter)).get('last') ?? 0
          last = before + list.length
          tx.set(counter, { last })
          return list.map(({ data, photo }, i) => {
            const key = yy + String(before + 1 + i).padStart(4, '0')
            write(tx, key, data, photo, 'create')
            return key
          })
        })
      } catch (err) {
        // When someone else takes the number first, the rules answer "permission denied", which Firebase does not
        // retry. It was a real refusal unless the counter has moved on.
        const taken = (err as { code?: string }).code === 'permission-denied' && last > 0 && attempt < 10
          && ((await getDocFromServer(counter)).get('last') ?? 0) > last - list.length
        if (!taken) throw err
        await new Promise((go) => setTimeout(go, Math.random() * 100 * attempt))
      }
    }
  }
  return {
    demo: false,
    watch(name, onData, onError) {
      if (name === 'students') return watchChanges(db, name, (rows) => onData(rows as never), onError)
      return onSnapshot(collection(db, name), (snap) => onData(snap.docs.flatMap((d) => readRow(name, d) ?? []) as never), onError)
    },
    async save(name: CollectionName, id, data, summary) {
      const clean = SCHEMAS[name].parse(data)
      const ref = id ? doc(db, name, id) : doc(collection(db, name))
      const log = newLog()
      // Fails rather than queues when offline: the user must know whether it was saved.
      refuseOffline()
      const isNew = !id || !(await getDocFromServer(ref)).exists()
      const batch = writeBatch(db)
      batch.set(ref, { ...clean, auditId: log.id })
      batch.set(log, entry(isNew ? 'create' : 'update', `${name}/${ref.id}`, summary))
      await batch.commit()
    },
    async setTrashed(name, id, trashed, summary) {
      refuseOffline()
      const log = newLog()
      const stamp = (name === 'students' || name === 'studentFiles') && { updatedAt: serverTimestamp() }
      const batch = writeBatch(db)
      batch.update(doc(db, name, id), { deletedAt: trashed ? serverTimestamp() : deleteField(), auditId: log.id, ...stamp })
      batch.set(log, entry(trashed ? 'delete' : 'restore', `${name}/${id}`, summary))
      await batch.commit()
    },
    async saveStudent(id, data, { photo, seen } = {}) {
      const clean = studentSchema.parse(data)
      refuseOffline()
      if (id) {
        await change([{ id, data: clean, seen, photo }])
        return id
      }
      return (await create([{ data: clean, photo }]))[0]!
    },
    async updateStudents(list) {
      const clean = list.map((s) => ({ ...s, data: studentSchema.parse(s.data) }))
      refuseOffline()
      await change(clean)
    },
    async addStudents(list) {
      const clean = list.map((data) => ({ data: studentSchema.parse(data) }))
      refuseOffline()
      return create(clean)
    },
    async studentPhoto(id) {
      return (await getDoc(doc(db, 'studentPhotos', id))).get('data') ?? ''
    },
    async studentFiles(studentId) {
      const snap = await getDocs(query(collection(db, 'studentFiles'), where('studentId', '==', studentId)))
      return snap.docs.map((d) => ({ ...(d.data() as StudentFile), id: d.id, deletedAt: dateOf(d.get('deletedAt')), updatedAt: dateOf(d.get('updatedAt')) }))
    },
    async addStudentFile({ studentId, name, data }) {
      refuseOffline()
      const ref = doc(collection(db, 'studentFiles'))
      const log = newLog()
      const batch = writeBatch(db)
      batch.set(ref, { studentId, name, data, updatedAt: serverTimestamp(), auditId: log.id })
      batch.set(log, entry('create', `studentFiles/${ref.id}`, `${name} (${studentId})`))
      await batch.commit()
    },
    async recentAudit(limit) {
      const snap = await getDocsFromServer(query(collection(db, 'auditLog'), orderBy('at', 'desc'), take(limit)))
      return snap.docs.map((d) => {
        const v = d.data()
        return { ...(v as AuditEntry), at: v.at instanceof Timestamp ? v.at.toDate() : null, id: d.id } as WithId<AuditEntry>
      })
    },
  }
}

export function startFirebase(config: FirebaseOptions, onState: (s: AuthState) => void) {
  const app = initializeApp(config)
  const auth = getAuth(app)
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ cacheSizeBytes: CACHE_SIZE_UNLIMITED, tabManager: persistentMultipleTabManager() }) })
  let stopMember = () => {}

  onAuthStateChanged(auth, (user) => {
    stopMember()
    if (!user) return onState({ status: 'signedOut' })
    const account = accountOf(user)
    onState({ status: 'loading' })
    const source = createSource(db, account.email)
    // Watched, not read once: removing someone takes effect while their app is open.
    stopMember = onSnapshot(
      doc(db, 'members', account.email),
      (snap) => {
        const parsed = memberSchema.safeParse(snap.data())
        if (parsed.success && parsed.data.active && snap.get('deletedAt') === undefined) {
          onState({ status: 'ready', account, member: { ...parsed.data, id: snap.id }, source })
        } else if (!snap.metadata.fromCache || snap.exists()) {
          onState({ status: 'notMember', account })
        } else {
          onState({ status: 'error', account, message: 'offline' })
        }
      },
      (e) => onState(e.code === 'permission-denied' ? { status: 'notMember', account } : { status: 'error', account, message: e.message }),
    )
  })

  return {
    signIn: async () => {
      const provider = new GoogleAuthProvider()
      provider.setCustomParameters({ prompt: 'select_account' })
      await signInWithPopup(auth, provider)
    },
    /** Also removes the offline copy: madrasa computers are often shared. */
    signOut: async () => {
      stopMember()
      await signOut(auth)
      try {
        await terminate(db)
        await clearIndexedDbPersistence(db)
      } catch (e) {
        // Another open tab still uses the copy; that tab clears it when it signs out.
        console.warn('Offline copy not cleared', e)
      }
      location.reload()
    },
  }
}
