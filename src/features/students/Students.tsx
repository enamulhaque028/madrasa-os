import { useDeferredValue, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, ChevronsUp, FileSpreadsheet, IdCard, MoreHorizontal, Plus, Search } from 'lucide-react'
import { SHOW, findStudents } from '@/domain/students'
import { useRows, useSession } from '@/app/session'
import { Empty, Loading, Menu, PageHeader } from '@/ui/components'
import { useUi, type Key } from '@/ui/i18n'
import { Avatar } from './Avatar'

export const SHOW_LABELS: Record<(typeof SHOW)[number], Key> = { now: 'stu.show.now', residential: 'stu.residential', day: 'stu.day', left: 'stu.show.left' }
const PAGE = 100
const MENU = 'flex min-h-[44px] items-center gap-3 rounded-xl px-3 font-semibold hover:bg-sunk'

export function Students() {
  const { t, n, d, phone } = useUi()
  const { can } = useSession()
  const students = useRows('students')
  const classList = useRows('classes').rows
  const classes = useMemo(() => [...(classList ?? [])].sort((a, b) => a.order - b.order), [classList])
  // Kept in the address, so Back from a profile returns to the same list.
  const [params, setParams] = useSearchParams()
  const set = (name: string, value: string) => { setLimit(PAGE); setParams((p) => { if (value) p.set(name, value); else p.delete(name); return p }, { replace: true }) }
  const text = params.get('q') ?? ''
  const classId = params.get('class') ?? ''
  const show = SHOW.find((s) => s === params.get('show')) ?? 'now'
  const [limit, setLimit] = useState(PAGE)
  const typed = useDeferredValue(text)
  const found = useMemo(() => findStudents(students.rows ?? [], classes, { text: typed, classId, show }), [students.rows, classes, typed, classId, show])
  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? '-'
  const add = can('students.write') && (
    <div className="flex gap-2">
      <Menu label={t('nav.more')} icon={<MoreHorizontal size={19} aria-hidden />}>
        <Link to={`/students/excel?${new URLSearchParams({ class: classId, show })}`} className={MENU}><FileSpreadsheet size={19} aria-hidden />{t('xl.title')}</Link>
        <Link to={`/students/promote?class=${classId}`} className={MENU}><ChevronsUp size={19} aria-hidden />{t('pro.title')}</Link>
        <Link to={`/id-cards?class=${classId}`} className={MENU}><IdCard size={19} aria-hidden />{t('nav.idCards')}</Link>
      </Menu>
      <Link to="/students/new" className="btn-main"><Plus size={19} aria-hidden />{t('stu.new')}</Link>
    </div>
  )

  if (students.error) return <Empty title={t('err.load')} />
  if (!students.rows || !classList) return <Loading />
  if (!students.rows.length) return <><PageHeader title={t('nav.students')} /><div className="card"><Empty title={t('stu.empty')} help={can('students.write') ? t('stu.emptyHelp') : undefined}>{add}</Empty></div></>
  return (
    <>
      <PageHeader title={t('nav.students')} sub={`${n(found.length)} ${t('stu.found')}`}>{add}</PageHeader>
      <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_auto_auto]">
        <label className="relative"><Search size={19} className="absolute left-3.5 top-3 text-soft" aria-hidden /><input type="search" className="input pl-11" placeholder={t('stu.search')} aria-label={t('stu.search')} value={text} onChange={(e) => set('q', e.target.value)} /></label>
        <div className="grid grid-cols-2 gap-3 sm:contents">
          <select className="input sm:w-48" aria-label={t('stu.class')} value={classId} onChange={(e) => set('class', e.target.value)}><option value="">{t('stu.class')}: {t('ui.all')}</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
          <select className="input sm:w-48" aria-label={t('stu.show')} value={show} onChange={(e) => set('show', e.target.value === 'now' ? '' : e.target.value)}>{SHOW.map((s) => <option key={s} value={s}>{t(SHOW_LABELS[s])}</option>)}</select>
        </div>
      </div>
      <div className="card overflow-hidden">
        {!found.length ? <Empty title={t('stu.none')} help={t('stu.noneHelp')} /> : (
          <>
            <div aria-hidden className="hidden grid-cols-[minmax(0,2fr)_1fr_70px_1fr_minmax(0,1.3fr)_24px] gap-4 border-b border-line bg-sunk/60 px-5 py-3 text-sm font-semibold text-soft md:grid">
              <span>{t('f.name')}</span><span>{t('stu.class')}</span><span>{t('stu.roll')}</span><span>{t('stu.type')}</span><span>{t('stu.guardian')}</span><span />
            </div>
            <ul className="divide-y divide-line">
              {found.slice(0, limit).map((s) => (
                <li key={s.id}>
                  <Link to={`/students/${s.id}`} className="flex min-h-[68px] items-center gap-3 px-4 py-2.5 hover:bg-sunk/60 md:grid md:grid-cols-[minmax(0,2fr)_1fr_70px_1fr_minmax(0,1.3fr)_24px] md:gap-4 md:px-5">
                    <span className="flex min-w-0 flex-1 items-center gap-3"><Avatar student={s} />
                      <span className="min-w-0"><span className="block truncate font-semibold">{s.nameBn}</span>
                        <span className="hidden text-sm text-soft md:block">{t('stu.id')} {d(s.id)}</span>
                        <span className="block truncate text-sm text-soft md:hidden">{className(s.classId)} · {t('stu.roll')} {d(s.roll)} · {t(s.residential ? 'stu.residential' : 'stu.day')}</span></span></span>
                    <span className="hidden truncate md:block">{className(s.classId)}</span><span className="hidden md:block">{d(s.roll)}</span><span className="hidden md:block">{t(s.residential ? 'stu.residential' : 'stu.day')}</span>
                    <span className="hidden min-w-0 md:block"><span className="block truncate">{s.guardianName || s.fatherName}</span><span className="text-sm text-soft">{phone(s.phone)}</span></span>
                    <ChevronRight size={18} className="shrink-0 text-soft" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
            {found.length > limit && <div className="border-t border-line p-4 text-center"><button type="button" className="btn-quiet" onClick={() => setLimit(limit + PAGE)}>{t('stu.more')} ({n(found.length - limit)})</button></div>}
          </>
        )}
      </div>
    </>
  )
}
