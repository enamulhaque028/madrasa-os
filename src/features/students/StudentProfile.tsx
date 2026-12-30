import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IdCard, Pencil, Phone, Trash2, UserRound } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { StudentFees } from '@/features/fees/StudentFees'
import { DeleteDialog } from '@/features/settings/Trash'
import { BackButton, Empty, Loading, Tag } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { StudentFiles } from './StudentFiles'

export function StudentProfile() {
  const { id = '' } = useParams()
  const { t, d, date, phone } = useUi()
  const { can, source } = useSession()
  const navigate = useNavigate()
  const { rows, error } = useRows('students')
  const classes = useRows('classes').rows ?? []
  const sessions = useRows('sessions').rows ?? []
  const [deleting, setDeleting] = useState(false)
  const s = rows?.find((r) => r.id === id)

  const [photo, setPhoto] = useState('')
  const thumb = s?.thumb
  useEffect(() => {
    let live = true
    setPhoto('')
    // The small one is shown until the full one arrives, or if it cannot be loaded.
    if (thumb) source.studentPhoto(id).then((p) => live && setPhoto(p), () => {})
    return () => { live = false }
  }, [source, id, thumb])

  if (error) return <Empty title={t('err.load')} />
  if (!rows) return <Loading />
  if (!s) return <div className="card"><Empty title={t('stu.missing')}><Link to="/students" className="btn-quiet">{t('nav.students')}</Link></Empty></div>

  const line = (label: Key, value: ReactNode) => <div><dt className="text-sm text-soft">{t(label)}</dt><dd className="break-words font-semibold">{value || '-'}</dd></div>
  const section = (title: Key, children: ReactNode) => <section className="card p-5"><h2 className="mb-4 text-lg font-bold">{t(title)}</h2><dl className="grid grid-cols-2 gap-x-4 gap-y-4">{children}</dl></section>
  const cls = classes.find((c) => c.id === s.classId)
  return (
    <>
      {/* Back keeps the search and filters of the list; a profile opened directly goes to the plain list. */}
      <BackButton to="/students" />
      <header className="card mb-5 flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-4 sm:gap-5">
          <span className="grid h-[120px] w-[90px] shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-sunk text-soft">{s.thumb ? <img src={photo || s.thumb} alt={t('stu.photo')} className="h-full w-full object-cover" /> : <UserRound size={40} aria-hidden />}</span>
          <div className="min-w-0">
            <h1 className="break-words font-title text-2xl font-bold leading-snug">{s.nameBn}</h1>
            {s.nameEn && <p className="break-words text-soft">{s.nameEn}</p>}
            <p className="mt-1 font-semibold">{cls?.name ?? '-'} · {t('stu.roll')} {d(s.roll)}</p>
            <p className="mt-2 flex flex-wrap gap-1.5"><Tag tone="brand">{t('stu.id')} {d(s.id)}</Tag>{s.leftOn && <Tag tone="bad">{t('stu.left')}</Tag>}{!s.consentOn && <Tag tone="gold">{t('stu.noConsent')}</Tag>}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {!s.leftOn && <Link to={`/id-cards?student=${s.id}`} className="btn-quiet flex-1 sm:flex-none"><IdCard size={18} aria-hidden />{t('nav.idCards')}</Link>}
          {can('students.write') && <Link to={`/students/${s.id}/edit`} className="btn-main flex-1 sm:flex-none"><Pencil size={18} aria-hidden />{t('ui.edit')}</Link>}
          {can('records.delete') && <button type="button" className="btn-quiet flex-1 hover:text-bad sm:flex-none" onClick={() => setDeleting(true)}><Trash2 size={18} aria-hidden />{t('ui.delete')}</button>}
        </div>
      </header>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <StudentFees student={s} />
        {section('stu.sec.guardian', <>
          {line('f.fatherName', s.fatherName)}{line('f.motherName', s.motherName)}
          {line('f.mobile', <a href={`tel:${s.phone}`} className="inline-flex items-center gap-1.5 whitespace-nowrap text-brand underline-offset-4 hover:underline"><Phone size={15} aria-hidden />{phone(s.phone)}</a>)}{s.guardianName && line('stu.guardian', s.guardianName)}
          <div className={s.guardianName ? 'col-span-2' : ''}>{line('f.addressBn', s.address)}</div>
        </>)}
        {section('stu.sec.admission', <>
          {line('f.department', cls?.department)}{line('stu.type', t(s.residential ? 'stu.residential' : 'stu.day'))}
          {line('f.session', sessions.find((x) => x.id === s.sessionId)?.name)}{line('f.admittedOn', date(s.admittedOn))}
          {line('f.birthDate', s.birthDate && date(s.birthDate))}{line('f.bloodGroup', s.bloodGroup)}
          {line('f.consentOn', s.consentOn && date(s.consentOn))}{s.leftOn && line('f.leftOn', date(s.leftOn))}
        </>)}
        {can('students.write') && <StudentFiles studentId={s.id} />}
      </div>
      {deleting && <DeleteDialog target={{ collection: 'students', id: s.id, name: `${s.nameBn} (${s.id})` }} onClose={() => setDeleting(false)} onDone={() => navigate('/students', { replace: true })} />}
    </>
  )
}
