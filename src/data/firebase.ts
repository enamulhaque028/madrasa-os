// The only file that talks to Firebase. Loaded on demand, so the demo never downloads it.
import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import {
  collection, deleteField, doc, getDocFromServer, getDocsFromServer, initializeFirestore, limit as take, onSnapshot, orderBy, persistentLocalCache,
  persistentMultipleTabManager, query, serverTimestamp, terminate, clearIndexedDbPersistence, Timestamp, writeBatch, type Firestore,
} from 'firebase/firestore'
import { SCHEMAS, memberSchema, type AuditEntry, type CollectionName, type WithId } from '@/domain/schemas'
import type { Account, AuthState, DataSource } from './source'

const accountOf = (u: User): Account => ({ email: (u.email ?? '').toLowerCase(), name: u.displayName ?? '', photo: u.photoURL })

export function createSource(db: Firestore, email: string): DataSource {
  return {
    demo: false,
    watch(name, onData, onError) {
      return onSnapshot(
        collection(db, name),
        (snap) => {
          const rows = []
          for (const d of snap.docs) {
            // A record that does not match its schema is reported, never shown half-read.
            const raw = d.data({ serverTimestamps: 'estimate' })
            const parsed = SCHEMAS[name].safeParse(raw)
            if (parsed.success) rows.push({ ...parsed.data, id: d.id, ...('deletedAt' in raw && { deletedAt: raw.deletedAt instanceof Timestamp ? raw.deletedAt.toDate() : new Date(0) }) })
            else console.error(`Skipped invalid record ${name}/${d.id}`, parsed.error.issues)
          }
          onData(rows as never)
        },
        onError,
      )
    },
    async save(name: CollectionName, id, data, summary) {
      const clean = SCHEMAS[name].parse(data)
      const ref = id ? doc(db, name, id) : doc(collection(db, name))
      const log = doc(collection(db, 'auditLog'))
      // Fails rather than queues when offline: the user must know whether it was saved.
      if (navigator.onLine === false) throw new Error('offline')
      const isNew = !id || !(await getDocFromServer(ref)).exists()
      const batch = writeBatch(db)
      batch.set(ref, { ...clean, auditId: log.id })
      batch.set(log, { at: serverTimestamp(), by: email, action: isNew ? 'create' : 'update', target: `${name}/${ref.id}`, summary: summary.slice(0, 200) })
      await batch.commit()
    },
    async setTrashed(name, id, trashed, summary) {
      if (navigator.onLine === false) throw new Error('offline')
      const log = doc(collection(db, 'auditLog'))
      const batch = writeBatch(db)
      batch.update(doc(db, name, id), { deletedAt: trashed ? serverTimestamp() : deleteField(), auditId: log.id })
      batch.set(log, { at: serverTimestamp(), by: email, action: trashed ? 'delete' : 'restore', target: `${name}/${id}`, summary: summary.slice(0, 200) })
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
  const db = initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })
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
