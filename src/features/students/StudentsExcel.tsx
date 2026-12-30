import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet, Upload, UserCheck, XCircle } from 'lucide-react'
import { todayInDhaka } from '@/domain/format'
import type { ClassRoom, Session, Student, WithId } from '@/domain/schemas'
import { SHEET_BLOOD, SHEET_FIELDS, SHEET_REQUIRED, checkSheet, type Cell, type SheetCheck, type SheetField, type SheetWords } from '@/domain/studentSheet'
import { SHOW, findStudents, type Show } from '@/domain/students'
import { STUDENTS_AT_ONCE } from '@/data/source'
import { useRows, useSession } from '@/app/session'
import { Empty, Loading, PageHeader } from '@/ui/components'
import type { Column } from '@/ui/excel'
import { useToast } from '@/ui/toast'
import { dictionaries, isKey, useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'
import { SHOW_LABELS } from './Students'

const TITLES: Record<SheetField, Key> = {
  id: 'stu.id', nameBn: 'f.nameBn', nameEn: 'f.nameEn', fatherName: 'f.fatherName', motherName: 'f.motherName', guardianName: 'f.guardianName', phone: 'f.mobile', classId: 'stu.class', roll: 'stu.roll',
  residential: 'stu.residential', birthDate: 'f.birthDate', bloodGroup: 'f.bloodGroup', address: 'f.addressBn', sessionId: 'f.session', admittedOn: 'f.admittedOn', consentOn: 'f.consentOn', leftOn: 'f.leftOn',
}
const WIDTHS: Partial<Record<SheetField, number>> = { id: 10, roll: 8, residential: 12, bloodGroup: 13, address: 34, birthDate: 16, admittedOn: 16, leftOn: 18, phone: 18 }
const DATES: SheetField[] = ['birthDate', 'admittedOn', 'consentOn', 'leftOn']
const both = (k: Key) => Object.values(dictionaries).map((d) => d[k])
const WORDS: SheetWords = { titles: Object.fromEntries(Object.entries(TITLES).map(([f, k]) => [f, both(k)])) as SheetWords['titles'], yes: both('ui.yes'), no: both('ui.no') }
const SHOWN = 100

export function StudentsExcel() {
  const { t } = useUi()
  const { can } = useSession()
  const navigate = useNavigate()
  const students = useRows('students')
  const classes = useRows('classes').rows
  const sessions = useRows('sessions').rows
  if (!can('students.write')) return <Empty title={t('err.denied')} />
  if (students.error) return <Empty title={t('err.load')} />
  if (!students.rows || !classes || !sessions) return <Loading />
  const all = { students: students.rows, classes: [...classes].sort((a, b) => a.order - b.order), sessions }
  return (
    <div className="mx-auto max-w-3xl">
      <button type="button" className="btn -ml-3 mb-2 px-3 text-soft hover:text-ink" onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/students', { replace: true }))}><ArrowLeft size={18} aria-hidden />{t('ui.back')}</button>
      <PageHeader title={t('xl.title')} />
      <div className="space-y-5">
        <AddMany {...all} />
        <SaveList {...all} />
      </div>
    </div>
  )
}

type All = { students: WithId<Student>[]; classes: WithId<ClassRoom>[]; sessions: WithId<Session>[] }

function useSheet() {
  const { t } = useUi()
  const toast = useToast()
  return async (fileName: string, columns: Column[], rows: Cell[][]) => {
    try {
      const { download, makeExcel } = await import('@/ui/excel')
      download(makeExcel(t('nav.students'), t('xl.lists'), columns, rows), `${fileName}.xlsx`)
    } catch {
      toast(t('err.save'), 'bad')
    }
  }
}

function AddMany({ students, classes, sessions }: All) {
  const { t, n } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const sheet = useSheet()
  const [result, setResult] = useState<SheetCheck | null>(null)
  const [problem, setProblem] = useState('')
  const [reading, setReading] = useState(false)
  const [saving, setSaving] = useState<{ done: number; of: number } | null>(null)
  const here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  // The browser asks before the page is closed half-way.
  useEffect(() => {
    if (!saving) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [saving])

  const names = classes.filter((c) => c.active).map((c) => c.name)
  const empty = () => sheet(t('xl.emptyName'), SHEET_FIELDS.map((f) => ({
    title: t(TITLES[f]) + (SHEET_REQUIRED.includes(f) ? ' *' : ''), width: WIDTHS[f] ?? 24,
    choices: f === 'classId' ? names : f === 'bloodGroup' ? SHEET_BLOOD : f === 'residential' || f === 'consentOn' ? [t('ui.yes'), t('ui.no')] : undefined,
    hint: f === 'roll' ? t('xl.hint.roll') : f === 'admittedOn' ? t('xl.hint.admitted') : f === 'birthDate' ? t('xl.hint.date') : undefined,
  })), [])

  const read = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setReading(true); setProblem(''); setResult(null)
    try {
      const { readExcel } = await import('@/ui/excel')
      const checked = checkSheet(await readExcel(file), WORDS, { students, classes, sessions, today: todayInDhaka() })
      if ('missing' in checked) setProblem(`${t('xl.missing')} ${checked.missing.map((f) => t(TITLES[f])).join(', ')}`)
      else if (!checked.good.length && !checked.bad.length && !checked.already) setProblem(t('xl.nothing'))
      else setResult(checked)
    } catch (err) {
      const { message } = err as Error
      setProblem(t(isKey(message) ? message : 'err.excel'))
    } finally {
      setReading(false)
    }
  }

  const add = async () => {
    if (!result) return
    const rows = result.good.map((g) => g.data)
    let done = 0
    setProblem('')
    setSaving({ done, of: rows.length })
    let failed: Key | null = null
    try {
      while (done < rows.length && here.current) {
        const part = rows.slice(done, done + STUDENTS_AT_ONCE)
        await source.addStudents(part)
        done += part.length
        setSaving({ done, of: rows.length })
      }
    } catch (err) {
      failed = saveError(err)
    }
    if (!here.current) return
    setSaving(null)
    if (done) toast(`${n(done)} ${t('xl.added')}`)
    if (failed) setProblem(t(failed))
    if (!failed && !result.bad.length) return navigate('/students')
    setResult({ ...result, good: result.good.slice(done), already: result.already + done })
  }

  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? '-'
  const choose = (label: Key, look: string) => (
    <label className={`${look} cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand`}><Upload size={18} aria-hidden />{t(reading ? 'ui.preparing' : label)}<input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="sr-only" disabled={reading} onChange={read} /></label>
  )

  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">{t('xl.add')}</h2>
      {!result && (
        <ol className="mt-4 space-y-5">
          <Step no={n(1)} text={t('xl.step1')}><button type="button" className="btn-quiet" onClick={empty}><Download size={18} aria-hidden />{t('xl.empty')}</button></Step>
          <Step no={n(2)} text={t('xl.step2')} />
          <Step no={n(3)} text={t('xl.step3')}>{choose('xl.choose', 'btn-main')}</Step>
        </ol>
      )}
      {result && (
        <div className="mt-4 space-y-5">
          <ul className="space-y-2">
            {result.good.length > 0 && <Line icon={<CheckCircle2 size={20} className="text-brand" aria-hidden />}><b>{n(result.good.length)}</b> {t('xl.good')}</Line>}
            {result.already > 0 && <Line icon={<UserCheck size={20} className="text-soft" aria-hidden />}><b>{n(result.already)}</b> {t('xl.already')}</Line>}
            {result.bad.length > 0 && <Line icon={<XCircle size={20} className="text-bad" aria-hidden />}><b>{n(result.bad.length)}</b> {t('xl.bad')}</Line>}
          </ul>
          {result.bad.length > 0 && !saving && (
            <div className="rounded-xl bg-bad-tint/60 p-4">
              <ul className="max-h-80 space-y-3 overflow-y-auto">
                {result.bad.slice(0, SHOWN).map((b) => (
                  <li key={b.row}><p className="font-semibold">{t('xl.row')} {n(b.row)}{b.name && ` · ${b.name}`}</p>
                    {b.problems.map((p) => <p key={p.field} className="text-sm"><span className="text-soft">{t(TITLES[p.field])}:</span> <span className="font-medium text-bad">{isKey(p.error) ? t(p.error) : t('err.required')}</span></p>)}</li>
                ))}
              </ul>
              <p className="mt-3 border-t border-line pt-3 text-sm text-soft">{t('xl.badHelp')}</p>
            </div>
          )}
          {result.good.length > 0 && !saving && (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-xl border border-line">
              {result.good.slice(0, SHOWN).map(({ row, data }) => <li key={row} className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-2"><span className="font-semibold">{data.nameBn}</span><span className="text-sm text-soft">{className(data.classId)} · {t('stu.roll')} {n(data.roll)}</span></li>)}
              {result.good.length > SHOWN && <li className="px-4 py-2 text-sm text-soft">+ {n(result.good.length - SHOWN)}</li>}
            </ul>
          )}
          {saving ? (
            <div>
              <p className="font-semibold" role="status">{t('xl.saving')} {n(saving.done)} / {n(saving.of)}</p>
              <div className="my-2 h-2.5 overflow-hidden rounded-full bg-sunk"><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${(saving.done / saving.of) * 100}%` }} /></div>
              <p className="text-sm text-soft">{t('xl.stay')}</p>
            </div>
          ) : (
            <div className="flex flex-wrap gap-3">
              {result.good.length > 0 && <button type="button" className="btn-main" onClick={add}><CheckCircle2 size={18} aria-hidden />{t('xl.addThem').replace('{n}', n(result.good.length))}</button>}
              {choose('xl.other', 'btn-quiet')}
            </div>
          )}
        </div>
      )}
      {problem && <p role="alert" className="mt-4 rounded-xl bg-bad-tint px-4 py-3 font-medium text-bad">{problem}</p>}
    </section>
  )
}

const Step = ({ no, text, children }: { no: string; text: string; children?: ReactNode }) => (
  <li className="flex gap-3"><span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-tint text-sm font-bold text-brand">{no}</span>
    <div className="min-w-0"><p className="pt-0.5">{text}</p>{children && <div className="mt-2.5">{children}</div>}</div></li>
)
const Line = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => <li className="flex items-center gap-2.5">{icon}<span>{children}</span></li>

function SaveList({ students, classes, sessions }: All) {
  const { t, n } = useUi()
  const sheet = useSheet()
  const [params] = useSearchParams()
  const [classId, setClassId] = useState(params.get('class') ?? '')
  const [show, setShow] = useState<Show>(SHOW.find((s) => s === params.get('show')) ?? 'now')
  const found = useMemo(() => findStudents(students, classes, { text: '', classId, show }), [students, classes, classId, show])
  const save = () => {
    const fields: SheetField[] = ['id', ...SHEET_FIELDS.slice(0, 7), 'sessionId', ...SHEET_FIELDS.slice(7), ...(show === 'left' ? ['leftOn' as const] : [])]
    const nameOf = (list: { id: string; name: string }[], id: string) => list.find((x) => x.id === id)?.name ?? ''
    const value = (s: WithId<Student>, f: SheetField): Cell =>
      f === 'classId' ? nameOf(classes, s.classId) : f === 'sessionId' ? nameOf(sessions, s.sessionId) : f === 'residential' ? t(s.residential ? 'ui.yes' : 'ui.no') : s[f]
    return sheet(`${t('nav.students')} ${classId ? `${nameOf(classes, classId)} ` : ''}${todayInDhaka()}`.replace(/[\\/:*?"<>|]/g, '-'),
      fields.map((f) => ({ title: t(TITLES[f]), width: WIDTHS[f] ?? 24, kind: f === 'roll' ? 'number' : DATES.includes(f) ? 'date' : 'text' })), found.map((s) => fields.map((f) => value(s, f))))
  }
  return (
    <section className="card p-5">
      <h2 className="text-lg font-bold">{t('xl.save')}</h2>
      <p className="text-soft">{n(found.length)} {t('stu.found')}</p>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-[12rem_12rem_auto] sm:justify-start">
        <select className="input" aria-label={t('stu.class')} value={classId} onChange={(e) => setClassId(e.target.value)}><option value="">{t('stu.class')}: {t('ui.all')}</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select className="input" aria-label={t('stu.show')} value={show} onChange={(e) => setShow(e.target.value as Show)}>{SHOW.map((s) => <option key={s} value={s}>{t(SHOW_LABELS[s])}</option>)}</select>
        <button type="button" className="btn-quiet col-span-2 sm:col-span-1" disabled={!found.length} onClick={save}><FileSpreadsheet size={18} aria-hidden />{t('ui.download')}</button>
      </div>
    </section>
  )
}
