import { useEffect, useMemo, useState, type ChangeEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Camera, UserRound } from 'lucide-react'
import { changedFrom, feesChange, monthsBetween, nextMonth } from '@/domain/fees'
import { todayInDhaka } from '@/domain/format'
import { BLOOD_GROUPS, type ClassRoom, type Session, type Student, type WithId } from '@/domain/schemas'
import { currentSession, nextRoll, rollTaken } from '@/domain/students'
import { useRows, useSession } from '@/app/session'
import { RecordForm, type FieldSpec } from '@/features/settings/RecordForm'
import { Empty, Field, Loading, PageHeader } from '@/ui/components'
import { studentPhoto } from '@/ui/image'
import { useToast } from '@/ui/toast'
import { useUi } from '@/ui/i18n'

export function StudentEditor() {
  const { id } = useParams()
  const { t } = useUi()
  const { can } = useSession()
  const students = useRows('students')
  const classes = useRows('classes').rows
  const sessions = useRows('sessions').rows
  // The version the form opened with stays, even if someone saves a newer one meanwhile.
  const [start, setStart] = useState<WithId<Student> | 'new' | null>(null)
  useEffect(() => {
    if (!start && students.rows) setStart(id ? (students.rows.find((s) => s.id === id) ?? null) : 'new')
  }, [start, students.rows, id])

  if (!can('students.write')) return <Empty title={t('err.denied')} />
  if (students.error) return <Empty title={t('err.load')} />
  if (!students.rows || !classes || !sessions) return <Loading />
  if (!start) return students.rows.some((s) => s.id === id) || !id ? <Loading /> : <Empty title={t('stu.missing')} />
  if (!classes.length || !sessions.length) return <div className="card"><Empty title={t('stu.setup')} help={t('stu.setupHelp')}><Link className="btn-main" to={`/settings/${sessions.length ? 'classes' : 'sessions'}`}>{t('nav.settings')}</Link></Empty></div>
  return <Form start={start === 'new' ? null : start} students={students.rows} classes={classes} sessions={sessions} />
}

function Form({ start, students, classes, sessions }: { start: WithId<Student> | null; students: WithId<Student>[]; classes: WithId<ClassRoom>[]; sessions: WithId<Session>[] }) {
  const { t, d, months } = useUi()
  const { source } = useSession()
  const hasFees = !!useRows('feePlans').rows?.length
  const toast = useToast()
  const navigate = useNavigate()
  const [photo, setPhoto] = useState<{ photo: string; thumb: string } | null>(null)
  const today = todayInDhaka()
  const now = today.slice(0, 7)
  const [picked, setPicked] = useState(now)
  /** The months a change may count from: this session's, up to the next one. */
  const choices = (s: Student) => {
    const session = sessions.find((x) => x.id === s.sessionId)
    const [first, last] = [session?.startsOn.slice(0, 7) ?? now, session?.endsOn.slice(0, 7) ?? now]
    const joined = s.admittedOn.slice(0, 7)
    return monthsBetween(joined > first ? joined : first, nextMonth(now) < last ? nextMonth(now) : last)
  }
  const fromOf = (s: Student) => { const list = choices(s); return list.includes(picked) ? picked : (list.at(-1) ?? now) }

  const initial = useMemo<Student>(() => {
    if (start) {
      const { id: _id, updatedAt: _u, deletedAt: _d, ...data } = start
      return data
    }
    return {
      nameBn: '', nameEn: '', birthDate: '', bloodGroup: '', fatherName: '', motherName: '', guardianName: '', phone: '', address: '', classId: '',
      sessionId: currentSession(sessions, today)?.id ?? '', roll: '' as unknown as number, residential: false, admittedOn: today, leftOn: '', consentOn: '', thumb: '',
    }
  // Only for the first drawing; the form keeps its own values afterwards.
  }, [])

  const pick = { value: '', label: t('err.pick') }
  const usable = <T extends { id: string; name: string; active: boolean }>(rows: T[], now: string) => [pick, ...rows.filter((r) => r.active || r.id === now).map((r) => ({ value: r.id, label: r.name }))]
  const fields: FieldSpec[] = [
    { name: 'nameBn', label: 'f.nameBn', required: true, section: 'stu.sec.identity' }, { name: 'nameEn', label: 'f.nameEn' },
    { name: 'birthDate', label: 'f.birthDate', type: 'date' }, { name: 'bloodGroup', label: 'f.bloodGroup', options: BLOOD_GROUPS.map((b) => ({ value: b, label: b || '-' })) },
    { name: 'fatherName', label: 'f.fatherName', required: true, section: 'stu.sec.guardian' }, { name: 'motherName', label: 'f.motherName' },
    { name: 'phone', label: 'f.mobile', type: 'tel', required: true }, { name: 'guardianName', label: 'f.guardianName' }, { name: 'address', label: 'f.addressBn', full: true },
    { name: 'classId', label: 'stu.class', required: true, section: 'stu.sec.admission', options: usable([...classes].sort((a, b) => a.order - b.order), initial.classId) },
    { name: 'roll', label: 'stu.roll', type: 'number', required: true },
    { name: 'sessionId', label: 'f.session', required: true, options: usable([...sessions].sort((a, b) => b.startsOn.localeCompare(a.startsOn)), initial.sessionId) },
    { name: 'admittedOn', label: 'f.admittedOn', type: 'date', required: true },
    { name: 'residential', label: 'f.residential', type: 'check' },
    { name: 'consentOn', label: 'f.consent', type: 'check', tickValue: initial.consentOn || today },
    ...(start ? [{ name: 'leftOn', label: 'stu.leftNow', type: 'check', tickValue: initial.leftOn || today } as const] : []),
  ]
  // Editing returns to the profile it was opened from, so Back there still leads to the list.
  const back = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate(start ? `/students/${start.id}` : '/students', { replace: true }))

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t(start ? 'stu.edit' : 'stu.new')} sub={start ? `${start.nameBn} · ${t('stu.id')} ${d(start.id)}` : undefined} />
      <div className="card p-5">
        <RecordForm collection="students" fields={fields} initial={initial} onCancel={back}
          derive={(field, v) => (field === 'classId' || field === 'sessionId') && v.classId && v.sessionId
            ? { roll: start && start.classId === v.classId && start.sessionId === v.sessionId ? start.roll : nextRoll(students, String(v.classId), String(v.sessionId)) } : {}}
          check={(data) => rollTaken(students, start?.id, data) ? { roll: 'err.rollTaken' } : null}
          after={(s) => start && hasFees && feesChange(start, s) && choices(s).length > 0 && (
            <div className="mt-4 rounded-xl bg-gold-tint p-4 text-gold-ink"><Field label={t('stu.feesFrom')} hint={t('stu.feesFromHelp')}>{(p) => <select {...p} name="feesFrom" className="input" value={fromOf(s)} onChange={(e) => setPicked(e.target.value)}>{choices(s).map((m) => <option key={m} value={m}>{months([m])}</option>)}</select>}</Field></div>
          )}
          onSave={async (data) => {
            const id = await source.saveStudent(start?.id ?? null, { ...(start ? changedFrom(start, data, fromOf(data)) : data), thumb: photo ? photo.thumb : data.thumb }, { photo: photo?.photo, seen: start?.updatedAt })
            toast(t('ui.saved'))
            if (start) back()
            else navigate(`/students/${id}`, { replace: true })
          }}>
          <PhotoField thumb={photo ? photo.thumb : initial.thumb} full={photo?.photo} onPick={setPhoto} />
        </RecordForm>
      </div>
    </div>
  )
}

function PhotoField({ thumb, full, onPick }: { thumb: string; full?: string; onPick: (p: { photo: string; thumb: string }) => void }) {
  const { t } = useUi()
  const [state, setState] = useState<'ready' | 'busy' | 'failed'>('ready')
  const choose = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setState('busy')
    try {
      onPick(await studentPhoto(file))
      setState('ready')
    } catch {
      setState('failed')
    }
  }
  const src = full || thumb
  return (
    <div className="mb-6 flex items-center gap-4">
      <span className="grid h-[104px] w-[78px] shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-sunk text-soft">{src ? <img src={src} alt={t('stu.photo')} className="h-full w-full object-cover" /> : <UserRound size={34} aria-hidden />}</span>
      <div>
        <div className="flex flex-wrap gap-2">
          <label className="btn-quiet cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand"><Camera size={18} aria-hidden />{t(state === 'busy' ? 'ui.preparing' : src ? 'stu.photoChange' : 'stu.photoAdd')}<input type="file" accept="image/*" className="sr-only" disabled={state === 'busy'} onChange={choose} /></label>
          {src && <button type="button" className="btn text-soft hover:bg-sunk" onClick={() => onPick({ photo: '', thumb: '' })}>{t('stu.photoRemove')}</button>}
        </div>
        {state === 'failed' && <p role="alert" className="mt-1 text-sm font-medium text-bad">{t('err.image')}</p>}
      </div>
    </div>
  )
}
