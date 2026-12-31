// The only file that talks to Firebase. Loaded on demand, so the demo never downloads it.
import { initializeApp, type FirebaseOptions } from 'firebase/app'
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import {
  CACHE_SIZE_UNLIMITED, collection, deleteField, doc, FieldPath, getAggregateFromServer, getCountFromServer, getDoc, getDocFromServer, getDocs, getDocsFromCache, getDocsFromServer, initializeFirestore,
  limit as take, onSnapshot, orderBy, persistentLocalCache, persistentMultipleTabManager, query, runTransaction, serverTimestamp, sum, terminate, clearIndexedDbPersistence,
  Timestamp, where, writeBatch, type DocumentData, type Firestore, type QueryDocumentSnapshot, type Transaction,
} from 'firebase/firestore'
import { NO_ACCOUNT, changeCharges, discount, endDiscount, pay, unpay } from '@/domain/fees'
import { todayInDhaka } from '@/domain/format'
import { changeOf, counterOf, latestFirst, moneySummary, numberOf } from '@/domain/ledger'
import { noticeNumber, noticeSummary } from '@/domain/notices'
import { SCHEMAS, donorSchema, entrySchema, feeAccountSchema, memberSchema, noticeSchema, paymentSchema, studentSchema, type AuditEntry, type CollectionName, type Entry, type FeeAccount, type Payment, type Student, type StudentFile, type WithId } from '@/domain/schemas'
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

function readPayment(snap: Snap): WithId<Payment>[] {
  const parsed = paymentSchema.safeParse(snap.data())
  if (!parsed.success) console.error(`Skipped invalid record payments/${snap.id}`, parsed.error.issues)
  return parsed.success ? [{ ...parsed.data, id: snap.id, updatedAt: dateOf(snap.get('at')) }] : []
}
function readEntry(snap: Snap): WithId<Entry>[] {
  const parsed = entrySchema.safeParse(snap.data())
  if (!parsed.success) console.error(`Skipped invalid record ledger/${snap.id}`, parsed.error.issues)
  return parsed.success ? [{ ...parsed.data, id: snap.id, updatedAt: dateOf(snap.get('at')) }] : []
}
const newestFirst = (rows: WithId<Payment>[]) => rows.sort((a, b) => b.id.localeCompare(a.id))

/** Collections whose records carry the time of their last change, for `watchChanges`. */
const STAMPED: readonly string[] = ['students', 'studentFiles', 'donors', 'notices']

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
  const accountRef = (id: string) => doc(db, 'feeAccounts', id)
  /** Never guesses: an account that cannot be read must not be written over. */
  const readAccount = async (tx: Transaction, id: string): Promise<FeeAccount> => {
    const snap = await tx.get(accountRef(id))
    return snap.exists() ? feeAccountSchema.parse(snap.data()) : NO_ACCOUNT
  }
  const writeAccount = (tx: Transaction, id: string, account: FeeAccount, auditId: string) =>
    tx.set(accountRef(id), { ...account, updatedAt: serverTimestamp(), auditId })
  /**
   * When someone else saves first, the rules answer "permission denied", which Firebase does not retry.
   * Trying again reads the newest records; a real refusal is refused again, or at once if `worthIt` says nothing moved.
   */
  const again = async <T>(work: () => Promise<T>, attempts: number, worthIt?: () => Promise<boolean>): Promise<T> => {
    for (let attempt = 1; ; attempt++) {
      try {
        return await work()
      } catch (err) {
        if ((err as { code?: string }).code !== 'permission-denied' || attempt >= attempts || (worthIt && !(await worthIt()))) throw err
        await new Promise((go) => setTimeout(go, Math.random() * 150 * attempt))
      }
    }
  }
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
      if (name === 'students' || name === 'feeAccounts' || name === 'donors' || name === 'notices') return watchChanges(db, name, (rows) => onData(rows as never), onError)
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
      batch.set(ref, { ...clean, auditId: log.id, ...(STAMPED.includes(name) && { updatedAt: serverTimestamp() }) })
      batch.set(log, entry(isNew ? 'create' : 'update', `${name}/${ref.id}`, summary))
      await batch.commit()
    },
    async setTrashed(name, id, trashed, summary) {
      refuseOffline()
      const log = newLog()
      const stamp = STAMPED.includes(name) && { updatedAt: serverTimestamp() }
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
    async changeCharges(list, summary) {
      refuseOffline()
      await again(() => runTransaction(db, async (tx) => {
        const accounts = await Promise.all(list.map((c) => readAccount(tx, c.id)))
        const log = newLog()
        list.forEach((c, i) => writeAccount(tx, c.id, changeCharges(accounts[i]!, c), log.id))
        tx.set(log, entry('update', 'feeAccounts', summary))
      }), 3)
    },
    async discountFee(studentId, change, summary) {
      refuseOffline()
      await again(() => runTransaction(db, async (tx) => {
        const account = await readAccount(tx, studentId)
        const next = 'end' in change ? endDiscount(account, change.end) : discount(account, change)
        if (!next) throw new ChangedError()
        const log = newLog()
        writeAccount(tx, studentId, next, log.id)
        tx.set(log, entry('update', `feeAccounts/${studentId}`, summary))
      }), 3)
    },
    async takePayment({ lines, advance, ...details }) {
      refuseOffline()
      const paidOn = todayInDhaka()
      const yy = paidOn.slice(2, 4)
      const counter = doc(db, 'counters', `fees-${yy}`)
      return again(() => runTransaction(db, async (tx) => {
        const [count, account] = await Promise.all([tx.get(counter), readAccount(tx, details.studentId)])
        const done = pay(account, lines, advance)
        if (!done) throw new ChangedError()
        const last: number = (count.get('last') ?? 0) + 1
        const id = `F-${yy}-${String(last).padStart(5, '0')}`
        const payment = paymentSchema.parse({ ...details, lines: done.lines, amount: done.account.paid - account.paid, dueAfter: done.account.due, paidOn, by: email })
        const log = newLog()
        tx.set(counter, { last, receipt: id })
        tx.set(doc(db, 'payments', id), { ...payment, at: serverTimestamp(), auditId: log.id })
        writeAccount(tx, details.studentId, done.account, log.id)
        tx.set(log, entry('create', `payments/${id}`, `${payment.name} (${payment.studentId}), ${payment.amount}`))
        return { ...payment, id }
      }), 10)
    },
    async cancelPayment(id, reason) {
      refuseOffline()
      const ref = doc(db, 'payments', id)
      await again(() => runTransaction(db, async (tx) => {
        const payment = paymentSchema.parse((await tx.get(ref)).data())
        if (payment.cancelledOn) throw new ChangedError()
        const account = await readAccount(tx, payment.studentId)
        const today = todayInDhaka()
        const log = newLog()
        tx.update(ref, { cancelledOn: today, cancelledBy: email, cancelReason: reason, auditId: log.id })
        writeAccount(tx, payment.studentId, unpay(account, payment.lines, today.slice(0, 7)), log.id)
        tx.set(log, entry('cancel', `payments/${id}`, `${payment.name}, ${payment.amount}: ${reason}`))
      }), 3)
    },
    watchPayments(which, onData, onError) {
      const all = collection(db, 'payments')
      const some = 'studentId' in which ? query(all, where('studentId', '==', which.studentId)) : query(all, where('paidOn', '>=', which.from), where('paidOn', '<=', which.to))
      return onSnapshot(some, (snap) => onData(newestFirst(snap.docs.flatMap(readPayment))), onError)
    },
    async allFees() {
      const [accounts, payments] = await Promise.all([getDocsFromServer(collection(db, 'feeAccounts')), getDocsFromServer(collection(db, 'payments'))])
      return { accounts: accounts.docs.map((d) => ({ ...feeAccountSchema.parse(d.data()), id: d.id })), payments: payments.docs.map((d) => ({ ...paymentSchema.parse(d.data()), id: d.id })) }
    },
    async recordMoney(details, newDonor) {
      refuseOffline()
      const counterId = counterOf(details.kind, todayInDhaka().slice(2, 4))
      const counter = doc(db, 'counters', counterId)
      const donor = newDonor && donorSchema.parse(newDonor)
      const donorRef = doc(collection(db, 'donors'))
      const saved = entrySchema.parse({ ...details, donorId: donor ? donorRef.id : details.donorId, by: email, change: changeOf(details) })
      let last = 0
      return again(() => runTransaction(db, async (tx) => {
        last = ((await tx.get(counter)).get('last') ?? 0) + 1
        const id = numberOf(counterId, last)
        const log = newLog()
        tx.set(counter, { last, receipt: id })
        tx.set(doc(db, 'ledger', id), { ...saved, at: serverTimestamp(), auditId: log.id })
        tx.set(log, entry('create', `ledger/${id}`, moneySummary(saved, id)))
        if (donor) {
          const donorLog = newLog()
          tx.set(donorRef, { ...donor, updatedAt: serverTimestamp(), auditId: donorLog.id })
          tx.set(donorLog, entry('create', `donors/${donorRef.id}`, donor.name))
        }
        return { ...saved, id }
        // Only if someone else took the number meanwhile.
      }), 10, async () => ((await getDocFromServer(counter)).get('last') ?? 0) >= last)
    },
    async cancelMoney(id, reason) {
      refuseOffline()
      const ref = doc(db, 'ledger', id)
      await again(() => runTransaction(db, async (tx) => {
        const now = entrySchema.parse((await tx.get(ref)).data())
        if (now.cancelledOn) throw new ChangedError()
        const log = newLog()
        tx.update(ref, { cancelledOn: todayInDhaka(), cancelledBy: email, cancelReason: reason, change: deleteField(), auditId: log.id })
        tx.set(log, entry('cancel', `ledger/${id}`, `${moneySummary(now, id)}: ${reason}`))
      }), 3)
    },
    watchMoney(which, onData, onError) {
      const all = collection(db, 'ledger')
      const some = 'donorId' in which ? query(all, where('donorId', '==', which.donorId)) : query(all, where('on', '>=', which.from), where('on', '<=', which.to))
      return onSnapshot(some, (snap) => onData(snap.docs.flatMap(readEntry).sort(latestFirst)), onError)
    },
    async balances(fundIds) {
      const ledger = collection(db, 'ledger')
      // One question per fund: asked together, Firestore counts only the records that have every one of the fields.
      const [fees, ...sums] = await Promise.all([
        getAggregateFromServer(collection(db, 'feeAccounts'), { total: sum('paid') }),
        ...fundIds.map((id) => getAggregateFromServer(ledger, { total: sum(new FieldPath('change', id)) })),
      ])
      return { fees: fees!.data().total, funds: Object.fromEntries(fundIds.map((id, i) => [id, sums[i]!.data().total])) }
    },
    async fundUsed(fundId) {
      return !(await getDocsFromServer(query(collection(db, 'ledger'), where('fundId', '==', fundId), take(1)))).empty
    },
    async pastMoney(from, to) {
      const load = async <T>(name: string, day: string, read: (snap: Snap) => T[]): Promise<T[]> => {
        const all = collection(db, name)
        const some = query(all, where(day, '>=', from), where(day, '<=', to))
        // These records only ever change by being cancelled, so a full copy plus the cancelled ones is up to date.
        const [saved, count, cancelled] = await Promise.all([
          getDocsFromCache(some).then((s) => s.docs, () => []),
          getCountFromServer(some).then((c) => c.data().count),
          getDocsFromServer(query(all, where('cancelledOn', '>=', from))),
        ])
        const docs = saved.length === count ? saved : (await getDocsFromServer(some)).docs
        const newest = new Map(cancelled.docs.map((d) => [d.id, d]))
        return docs.flatMap((d) => read(newest.get(d.id) ?? d))
      }
      const [payments, entries] = await Promise.all([load('payments', 'paidOn', readPayment), load('ledger', 'on', readEntry)])
      return { payments, entries }
    },
    async saveNotice(id, data, seen) {
      const clean = noticeSchema.omit({ number: true }).parse(data)
      refuseOffline()
      const ref = id ? doc(db, 'notices', id) : doc(collection(db, 'notices'))
      const yy = todayInDhaka().slice(2, 4)
      const counter = doc(db, 'counters', `notices-${yy}`)
      let last = 0
      return again(() => runTransaction(db, async (tx) => {
        last = 0
        const before = id ? await tx.get(ref) : null
        if (before && (!before.exists() || dateOf(before.get('updatedAt'))?.getTime() !== seen?.getTime())) throw new ChangedError()
        let number: string = before?.get('number') ?? ''
        if (clean.state !== 'draft' && !number) {
          last = ((await tx.get(counter)).get('last') ?? 0) + 1
          number = noticeNumber(yy, last)
          tx.set(counter, { last, notice: ref.id })
        }
        const log = newLog()
        tx.set(ref, { ...clean, number, updatedAt: serverTimestamp(), auditId: log.id })
        tx.set(log, entry(id ? 'update' : 'create', `notices/${ref.id}`, noticeSummary({ ...clean, number })))
        return ref.id
        // Only if someone else took the number meanwhile.
      }), 10, async () => last > 0 && ((await getDocFromServer(counter)).get('last') ?? 0) >= last)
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
    let shown = ''
    let waiting: ReturnType<typeof setTimeout> | undefined
    const stop = onSnapshot(
      doc(db, 'members', account.email),
      // Without this, "not on the list" from the copy on this computer is never followed by the server's same answer.
      { includeMetadataChanges: true },
      (snap) => {
        clearTimeout(waiting)
        if (snap.metadata.fromCache && !snap.exists()) {
          // The copy may be old: the server decides. The message is for when it does not answer.
          waiting = setTimeout(() => { shown = ''; onState({ status: 'error', account, message: 'offline' }) }, 10_000)
          return
        }
        const now = JSON.stringify(snap.data() ?? null)
        if (now === shown) return
        shown = now
        const parsed = memberSchema.safeParse(snap.data())
        if (parsed.success && parsed.data.active && snap.get('deletedAt') === undefined) {
          onState({ status: 'ready', account, member: { ...parsed.data, id: snap.id }, source })
        } else {
          onState({ status: 'notMember', account })
        }
      },
      (e) => { clearTimeout(waiting); onState(e.code === 'permission-denied' ? { status: 'notMember', account } : { status: 'error', account, message: e.message }) },
    )
    stopMember = () => { clearTimeout(waiting); stop() }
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
