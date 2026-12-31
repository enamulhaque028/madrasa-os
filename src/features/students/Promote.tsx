import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { changedFrom } from '@/domain/fees'
import { toEnDigits, todayInDhaka } from '@/domain/format'
import type { ClassRoom, Session, Student, WithId } from '@/domain/schemas'
import { freeRolls } from '@/domain/students'
import { STUDENTS_AT_ONCE } from '@/data/source'
import { useRows, useSession } from '@/app/session'
import { BackButton, Empty, Field, Loading, Modal, PageHeader } from '@/ui/components'
import { useToast } from '@/ui/toast'
import { useUi, type Key } from '@/ui/i18n'
import { Progress, useInParts } from './inParts'

/** Not a class: these students have finished and leave the madrasa. */
const LEAVE = 'leave'

export function Promote() {
  const { t } = useUi()
  const { can } = useSession()
  const students = useRows('students')
  const classes = useRows('classes').rows
  const sessions = useRows('sessions').rows
  if (!can('students.write')) return <Empty title={t('err.denied')} />
  if (students.error) return <Empty title={t('err.load')} />
  if (!students.rows || !classes || !sessions) return <Loading />
  return (
    <div className="mx-auto max-w-3xl">
      <BackButton to="/students" />
      <PageHeader title={t('pro.title')} sub={t('pro.help')} />
      <Form students={students.rows.filter((s) => !s.leftOn)} classes={[...classes].sort((a, b) => a.order - b.order)} sessions={[...sessions].sort((a, b) => a.startsOn.localeCompare(b.startsOn))} />
    </div>
  )
}

function Form({ students, classes, sessions }: { students: WithId<Student>[]; classes: WithId<ClassRoom>[]; sessions: WithId<Session>[] }) {
  const { t, n, d } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const filled = classes.filter((c) => students.some((s) => s.classId === c.id))
  const [classId, setClass] = useState(filled.find((c) => c.id === params.get('class'))?.id ?? filled[0]?.id ?? '')
  const [pickedFrom, setFrom] = useState('')
  const [pickedClass, setToClass] = useState('')
  const [pickedSession, setToSession] = useState('')
  const [left, setLeft] = useState<Set<string>>(new Set())
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [sure, setSure] = useState(false)
  const [problem, setProblem] = useState<Key | null>(null)
  const [saving, run] = useInParts()

  // The oldest session with students still in this class comes first: those are the ones to move.
  const inClass = students.filter((s) => s.classId === classId)
  const held = sessions.filter((x) => inClass.some((s) => s.sessionId === x.id))
  const from = held.find((x) => x.id === pickedFrom) ?? held[0]
  const list = useMemo(() => inClass.filter((s) => s.sessionId === from?.id).sort((a, b) => a.roll - b.roll), [students, classId, from?.id])

  const usable = classes.filter((c) => c.active || c.id === classId)
  const toClass = pickedClass || (usable[usable.findIndex((c) => c.id === classId) + 1]?.id ?? LEAVE)
  const toSession = pickedSession || (sessions.find((x) => x.active && from && x.startsOn > from.startsOn)?.id ?? '')
  const leaving = toClass === LEAVE
  const same = !leaving && toClass === classId && toSession === from?.id

  const chosen = list.filter((s) => !left.has(s.id))
  const taken = new Set(leaving ? [] : students.filter((s) => s.classId === toClass && s.sessionId === toSession && !chosen.some((c) => c.id === s.id)).map((s) => s.roll))
  const wanted = chosen.map((s) => { const v = toEnDigits(typed[s.id] ?? '').trim(); return v === '' ? null : Number(v) })
  const free = freeRolls(wanted, taken)
  const rolls = new Map(chosen.map((s, i) => [s.id, wanted[i] ?? free[i]!]))
  const wrong = (id: string): Key | null => {
    if (leaving || !rolls.has(id)) return null
    const roll = rolls.get(id)!
    if (!Number.isInteger(roll) || roll < 1 || roll > 999) return 'err.roll'
    return taken.has(roll) || [...rolls.values()].filter((r) => r === roll).length > 1 ? 'pro.rollTwice' : null
  }
  const ready = chosen.length > 0 && !same && (leaving || !!toSession) && !chosen.some((s) => wrong(s.id))
  const nameOf = (rows: { id: string; name: string }[], id: string) => rows.find((r) => r.id === id)?.name ?? '-'
  const restart = () => { setFrom(''); setToClass(''); setToSession(''); setLeft(new Set()); setTyped({}); setProblem(null) }

  const move = async () => {
    setSure(false)
    setProblem(null)
    const today = todayInDhaka()
    const changes = chosen.map(({ id, updatedAt, deletedAt: _d, ...data }) => ({ id, seen: updatedAt, data: leaving ? { ...data, leftOn: today } : changedFrom(data, { ...data, classId: toClass, sessionId: toSession, roll: rolls.get(id)! }, today.slice(0, 7)) }))
    // Kept while saving, because the list on screen shrinks as students move.
    const where = leaving ? '/students?show=left' : `/students?class=${toClass}`
    const result = await run(changes, STUDENTS_AT_ONCE, (part) => source.updateStudents(part))
    if (!result) return
    if (result.done) toast(`${n(result.done)} ${t(leaving ? 'pro.doneLeft' : 'pro.done')}`)
    if (result.failed) { setTyped({}); return setProblem(result.failed) }
    navigate(where)
  }

  if (saving) return <div className="card p-5"><Progress state={saving} /></div>
  if (!filled.length) return <div className="card"><Empty title={t('stu.empty')} /></div>
  return (
    <>
      <section className="card p-5">
        <div className="grid items-start gap-4 sm:grid-cols-[1fr_auto_1fr]">
          <div className="space-y-4">
            <Field label={t('pro.from')}>{(p) => <select {...p} className="input" value={classId} onChange={(e) => { restart(); setClass(e.target.value) }}>{filled.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>}</Field>
            {held.length > 1
              ? <Field label={t('f.session')}>{(p) => <select {...p} className="input" value={from?.id} onChange={(e) => { restart(); setFrom(e.target.value) }}>{held.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Field>
              : <p className="text-sm text-soft">{t('f.session')}: {from?.name ?? '-'}</p>}
          </div>
          <ArrowRight className="mt-9 hidden text-brand sm:block" aria-hidden />
          <div className="space-y-4">
            <Field label={t('pro.to')}>{(p) => <select {...p} className="input" value={toClass} onChange={(e) => setToClass(e.target.value)}>{usable.map((c) => <option key={c.id} value={c.id}>{c.name}{c.id === classId ? ` (${t('pro.again')})` : ''}</option>)}<option value={LEAVE}>{t('pro.leave')}</option></select>}</Field>
            {!leaving && <Field label={t('pro.toSession')} error={same ? t('pro.same') : undefined}>{(p) => <select {...p} className="input" value={toSession} onChange={(e) => setToSession(e.target.value)}><option value="">{t('err.pick')}</option>{sessions.filter((x) => x.active).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}</Field>}
          </div>
        </div>
        {!leaving && !toSession && <p className="mt-4 rounded-xl bg-gold-tint px-4 py-3 text-gold-ink">{t('pro.noSession')} <Link to="/settings/sessions" className="font-semibold underline underline-offset-4">{t('set.sessions')}</Link></p>}
      </section>

      <section className="card mt-5 overflow-hidden">
        <label className="flex min-h-[52px] cursor-pointer items-center gap-3 border-b border-line bg-sunk/60 px-4 font-semibold sm:px-5">
          <input type="checkbox" className="h-5 w-5 accent-[rgb(var(--brand))]" checked={chosen.length === list.length} ref={(el) => { if (el) el.indeterminate = chosen.length > 0 && chosen.length < list.length }} onChange={(e) => setLeft(new Set(e.target.checked ? [] : list.map((s) => s.id)))} />
          <span className="flex-1">{t('ui.all')} ({n(chosen.length)} / {n(list.length)})</span>{!leaving && <span className="w-24 text-sm text-soft">{t('pro.newRoll')}</span>}
        </label>
        <ul className="divide-y divide-line">
          {list.map((s) => {
            const on = !left.has(s.id)
            const error = wrong(s.id)
            return (
              <li key={s.id} className="flex min-h-[60px] items-center gap-3 px-4 py-1.5 sm:px-5">
                <label className="flex min-h-[44px] min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="checkbox" className="h-5 w-5 shrink-0 accent-[rgb(var(--brand))]" checked={on} onChange={() => setLeft((old) => { const now = new Set(old); if (!now.delete(s.id)) now.add(s.id); return now })} />
                  <span className="min-w-0"><span className={`block truncate font-semibold ${on ? '' : 'text-soft'}`}>{s.nameBn}</span><span className="text-sm text-soft">{t('stu.roll')} {d(s.roll)}</span>{error && <span className="block text-sm font-medium text-bad">{t(error)}</span>}</span>
                </label>
                {on && !leaving && <input className="input w-24 text-center font-semibold placeholder:text-ink" inputMode="numeric" aria-label={`${t('pro.newRoll')}: ${s.nameBn}`} aria-invalid={!!error} placeholder={d(rolls.get(s.id)!)} value={typed[s.id] ?? ''} onChange={(e) => setTyped((old) => ({ ...old, [s.id]: e.target.value }))} />}
              </li>
            )
          })}
        </ul>
      </section>
      {problem && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-semibold text-bad">{t(problem)}</p>}
      <div className="mt-5 flex justify-end"><button type="button" className="btn-main w-full sm:w-auto" disabled={!ready} onClick={() => setSure(true)}>{t(leaving ? 'pro.goLeft' : 'pro.go').replace('{n}', n(chosen.length))}</button></div>
      {sure && (
        <Modal title={t('pro.title')} onClose={() => setSure(false)}>
          <p className="text-lg font-semibold">{t('pro.ask').replace('{n}', n(chosen.length))}</p>
          <p className="mt-2 flex flex-wrap items-center gap-2 text-soft">{nameOf(classes, classId)} · {from?.name}<ArrowRight size={18} aria-label="→" /><b className="text-ink">{leaving ? t('pro.leave') : `${nameOf(classes, toClass)} · ${nameOf(sessions, toSession)}`}</b></p>
          {chosen.length < list.length && <p className="mt-2 text-soft">{n(list.length - chosen.length)} {t('pro.stay')}</p>}
          <div className="mt-6 flex justify-end gap-2"><button type="button" className="btn-quiet" onClick={() => setSure(false)}>{t('ui.cancel')}</button><button type="button" className="btn-main" onClick={move}>{t('pro.yes')}</button></div>
        </Modal>
      )}
    </>
  )
}
