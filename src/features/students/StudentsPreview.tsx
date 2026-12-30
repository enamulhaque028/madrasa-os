import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { searchKey } from '@/domain/format'
import { useRows } from '@/app/session'
import { Empty, PageHeader, Tag } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { due, students, type SampleStudent } from '@/features/preview/sample'

const Avatar = ({ name }: { name: string }) => {
  const letter = [...new Intl.Segmenter('bn', { granularity: 'grapheme' }).segment(name)][0]?.segment
  return <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-tint font-bold text-brand">{letter}</span>
}

export function StudentsPreview() {
  const { t, n, d, taka } = useUi()
  const classes = useRows('classes').rows ?? []
  const [text, setText] = useState('')
  const [cls, setCls] = useState('')
  const className = (id: string) => classes.find((c) => c.id === id)?.name ?? ''
  const found = useMemo(() => {
    const key = searchKey(text)
    return students.filter((s) => (!cls || s.classId === cls) && searchKey(`${s.name} ${s.id} ${s.phone} ${s.phone.replace('-', '')}`).includes(key))
  }, [text, cls])
  const Due = ({ s }: { s: SampleStudent }) => due(s) ? <Link to={`/fees?student=${s.id}`} className="font-bold text-bad underline-offset-4 hover:underline">{taka(due(s))}</Link> : <Tag tone="brand">{t('stu.noDue')}</Tag>

  return (
    <>
      <PageHeader title={t('nav.students')} sub={`${n(found.length)} ${t('stu.found')}`}><Tag tone="gold">{t('ui.preview')}</Tag></PageHeader>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1"><Search size={19} className="absolute left-3.5 top-3 text-soft" aria-hidden /><input type="search" className="input pl-11" placeholder={t('stu.search')} aria-label={t('stu.search')} value={text} onChange={(e) => setText(e.target.value)} /></label>
        <select className="input sm:w-56" aria-label={t('stu.class')} value={cls} onChange={(e) => setCls(e.target.value)}><option value="">{t('stu.class')}: {t('ui.all')}</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      <div className="card overflow-hidden">
        {!found.length ? <Empty title={t('stu.none')} help={t('stu.noneHelp')} /> : (
          <>
            <table className="hidden w-full md:table">
              <thead className="border-b border-line bg-sunk/60"><tr><th className="th">{t('f.name')}</th><th className="th">{t('stu.class')}</th><th className="th">{t('stu.roll')}</th><th className="th">{t('stu.type')}</th><th className="th">{t('stu.guardian')}</th><th className="th text-right">{t('stu.due')}</th></tr></thead>
              <tbody className="divide-y divide-line">{found.map((s) => (
                <tr key={s.id} className="hover:bg-sunk/50">
                  <td className="td"><span className="flex items-center gap-3"><Avatar name={s.name} /><span><span className="block font-semibold">{s.name}</span><span className="text-sm text-soft">{t('stu.id')} {d(s.id)}</span></span></span></td>
                  <td className="td">{className(s.classId)}</td><td className="td">{d(s.roll)}</td><td className="td">{t(s.residential ? 'stu.residential' : 'stu.day')}</td>
                  <td className="td"><span className="block">{s.guardian}</span><span className="text-sm text-soft">{d(s.phone)}</span></td><td className="td text-right"><Due s={s} /></td>
                </tr>))}</tbody>
            </table>
            <ul className="divide-y divide-line md:hidden">{found.map((s) => (
              <li key={s.id} className="flex items-center gap-3 px-4 py-3"><Avatar name={s.name} /><span className="min-w-0 flex-1"><span className="block truncate font-semibold">{s.name}</span><span className="block truncate text-sm text-soft">{className(s.classId)} · {t('stu.roll')} {d(s.roll)} · {t(s.residential ? 'stu.residential' : 'stu.day')}</span></span><Due s={s} /></li>))}
            </ul>
          </>
        )}
      </div>
    </>
  )
}
