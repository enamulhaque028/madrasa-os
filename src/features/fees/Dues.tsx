import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ChevronRight, FileSpreadsheet, Printer, ScrollText } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { groupLines, inOrder, left } from '@/domain/fees'
import { todayInDhaka } from '@/domain/format'
import { Empty, Loading, Tag } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { latest } from '@/ui/latest'
import { usePaper } from '@/ui/paper'
import { useAccounts } from './MonthlyFees'
import { ListPaper, SlipSheets, type Due } from './paper'

export function Dues() {
  const { t, d, n, taka, phone, months } = useUi()
  const { can } = useSession()
  const [params, setParams] = useSearchParams()
  const students = useRows('students')
  const classRows = useRows('classes').rows
  const { accounts, error } = useAccounts()
  const [paper, print] = usePaper()
  const profile = useRows('settings').rows?.[0]
  const classId = params.get('class') ?? ''
  const all = useMemo<Due[]>(() => {
    const classes = new Map(classRows?.map((c) => [c.id, c]))
    return (students.rows ?? []).flatMap((s) => { const account = accounts?.get(s.id); return account && account.due > 0 ? [{ student: s, className: classes.get(s.classId)?.name ?? '-', account }] : [] })
      .sort((a, b) => (classes.get(a.student.classId)?.order ?? 999) - (classes.get(b.student.classId)?.order ?? 999) || a.student.roll - b.student.roll)
  }, [students.rows, classRows, accounts])
  if (students.error || error) return <Empty title={t('err.load')} />
  if (!students.rows || !classRows || !accounts) return <Loading />
  const rows = all.filter((r) => !classId || r.student.classId === classId)
  const total = rows.reduce((sum, r) => sum + r.account.due, 0)
  const what = (r: Due) => groupLines(inOrder(r.account.charges).filter(([, c]) => left(c) > 0).map(([, c]) => ({ ...c, amount: left(c) }))).map((g) => g.name + (g.months.length ? ` (${months(g.months)})` : '')).join(', ')
  const heading = classId ? `${t('stu.class')}: ${classRows.find((c) => c.id === classId)?.name}` : undefined
  const list = () => print(<ListPaper profile={profile} title={t('fee.dues')} sub={heading} total={taka(total)} cols={[{ title: t('stu.class') }, { title: t('stu.roll') }, { title: t('f.name') }, { title: t('f.phone') }, { title: t('fee.item') }, { title: t('stu.due'), right: true }]}
    rows={rows.map((r) => [r.className, d(r.student.roll), r.student.nameBn, phone(r.student.phone), what(r), n(r.account.due)])} />)
  const excel = async () => {
    const { download, makeExcel } = await latest(import('@/ui/excel'))
    download(makeExcel(t('fee.dues'), t('xl.lists'), [{ title: t('stu.id'), width: 11 }, { title: t('f.name'), width: 28 }, { title: t('stu.class'), width: 18 }, { title: t('stu.roll'), width: 8, kind: 'number' }, { title: t('f.phone'), width: 15 }, { title: t('fee.item'), width: 50 }, { title: t('stu.due'), width: 12, kind: 'number' }],
      rows.map((r) => [r.student.id, r.student.nameBn, r.className, r.student.roll, r.student.phone, what(r), r.account.due])), `${t('fee.dues')} ${todayInDhaka()}.xlsx`)
  }
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><p className="text-sm font-semibold text-soft">{t('fee.dueTotal')}</p><p className="text-3xl font-bold">{taka(total)}</p><p className="text-soft">{n(rows.length)} {t('fee.owe')}</p></div>
        <select className="input w-full sm:w-52" aria-label={t('stu.class')} value={classId} onChange={(e) => setParams(e.target.value ? { class: e.target.value } : {}, { replace: true })}><option value="">{t('stu.class')}: {t('ui.all')}</option>{[...classRows].sort((a, b) => a.order - b.order).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      {rows.length > 0 && <div className="mb-4 grid gap-2 sm:flex">
        <button type="button" className="btn-main" onClick={() => print(<SlipSheets profile={profile} rows={rows} />)}><ScrollText size={18} aria-hidden />{t('fee.slips')}</button>
        <div className="grid grid-cols-2 gap-2"><button type="button" className="btn-quiet" onClick={list}><Printer size={18} aria-hidden />{t('fee.list')}</button>
          <button type="button" className="btn-quiet" onClick={excel}><FileSpreadsheet size={18} aria-hidden />{t('xl.title')}</button></div>
      </div>}
      <div className="card overflow-hidden">
        {!rows.length ? <Empty title={t('fee.duesNone')} /> : (
          <ul className="divide-y divide-line">{rows.map((r) => (
            <li key={r.student.id} className="flex items-center hover:bg-sunk/60"><Link to={can('money.write') ? `/fees?student=${r.student.id}` : `/students/${r.student.id}`} className="flex min-h-[68px] min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 sm:pl-5">
              <span className="min-w-0 flex-1"><span className="font-semibold">{r.student.nameBn}</span>{r.student.leftOn && <span className="ml-2"><Tag tone="bad">{t('stu.left')}</Tag></span>}<span className="block text-sm text-soft">{r.className} · {t('stu.roll')} {d(r.student.roll)} · {phone(r.student.phone)}</span><span className="block text-sm text-soft">{what(r)}</span></span>
              <b className="text-lg">{taka(r.account.due)}</b><ChevronRight size={18} className="shrink-0 text-soft max-sm:hidden" aria-hidden />
            </Link><button type="button" className="btn-icon mx-1 shrink-0 sm:mx-2" title={t('fee.slip')} aria-label={`${t('fee.slip')}: ${r.student.nameBn}`} onClick={() => print(<SlipSheets profile={profile} rows={[r]} />)}><Printer size={18} aria-hidden /></button></li>
          ))}</ul>
        )}
      </div>
      {paper}
    </>
  )
}
