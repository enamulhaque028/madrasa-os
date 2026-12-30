import { useEffect, useMemo, useState } from 'react'
import { createPortal, flushSync } from 'react-dom'
import { Link, useSearchParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { Empty, Loading, PageHeader, Tag } from '@/ui/components'
import { useToast } from '@/ui/toast'
import { useUi } from '@/ui/i18n'
import { CardBack, CardFront, type CardData } from './Card'

const PER_PAGE = 5

export function IdCards() {
  const { t, n, d } = useUi()
  const { source } = useSession()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const students = useRows('students')
  const classRows = useRows('classes').rows
  const sessions = useRows('sessions').rows
  const profile = useRows('settings').rows
  const only = params.get('student')
  const [off, setOff] = useState<Set<string>>(new Set())
  const [shown, setShown] = useState('')
  const [busy, setBusy] = useState(false)
  const [sheet, setSheet] = useState<CardData[]>([])

  const present = useMemo(() => (students.rows ?? []).filter((s) => !s.leftOn), [students.rows])
  const classes = useMemo(() => (classRows ?? []).filter((c) => present.some((s) => s.classId === c.id)).sort((a, b) => a.order - b.order), [classRows, present])
  if (students.error) return <Empty title={t('err.load')} />
  if (!students.rows || !classRows || !sessions || !profile) return <Loading />
  if (!present.length) return <><PageHeader title={t('nav.idCards')} /><div className="card"><Empty title={t('stu.empty')}><Link className="btn-main" to="/students">{t('nav.students')}</Link></Empty></div></>

  const single = present.find((s) => s.id === only)
  const classId = classes.find((c) => c.id === params.get('class'))?.id ?? classes[0]?.id
  const list = single ? [single] : present.filter((s) => s.classId === classId).sort((a, b) => a.roll - b.roll)
  const chosen = list.filter((s) => !off.has(s.id))
  const pages = Math.ceil(chosen.length / PER_PAGE)
  const card = (s: (typeof list)[number], photo: string): CardData => ({ student: s, photo, profile: profile[0], classRoom: classRows.find((c) => c.id === s.classId), session: sessions.find((x) => x.id === s.sessionId) })
  const example = list.find((s) => s.id === shown) ?? list[0]
  const pick = (value: string) => { setOff(new Set()); setShown(''); setParams(value ? { class: value } : {}, { replace: true }) }

  const print = async () => {
    setBusy(true)
    try {
      const cards = await Promise.all(chosen.map(async (s) => card(s, s.thumb ? (await source.studentPhoto(s.id)) || s.thumb : '')))
      flushSync(() => setSheet(cards))
      await document.fonts.ready
      await Promise.all([...document.querySelectorAll<HTMLImageElement>('.print-root img')].map((i) => i.decode().catch(() => {})))
      window.print()
    } catch {
      toast(t('card.failed'), 'bad')
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title={t('nav.idCards')} sub={`${n(chosen.length)} ${t('card.count')} · A4 ${n(pages)} ${t('card.pages')}`}>
        <button type="button" className="btn-main" disabled={!chosen.length || busy} onClick={print}><Printer size={19} aria-hidden />{t(busy ? 'ui.preparing' : 'card.print')}</button>
      </PageHeader>
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_auto]">
        <div className="min-w-0 space-y-4 max-lg:contents">
          {single ? <button type="button" className="btn-quiet w-full" onClick={() => pick(single.classId)}>{t('card.wholeClass')}</button>
            : <select className="input font-semibold" aria-label={t('stu.class')} value={classId} onChange={(e) => pick(e.target.value)}>{classes.map((c) => <option key={c.id} value={c.id}>{t('stu.class')}: {c.name}</option>)}</select>}
        <section className="card overflow-hidden max-lg:order-2">
          {!single && <label className="flex min-h-[48px] cursor-pointer items-center gap-3 border-b border-line bg-sunk/60 px-4 font-semibold"><input type="checkbox" className="h-5 w-5 accent-[rgb(var(--brand))]" checked={chosen.length === list.length} ref={(el) => { if (el) el.indeterminate = chosen.length > 0 && chosen.length < list.length }} onChange={(e) => setOff(new Set(e.target.checked ? [] : list.map((s) => s.id)))} />{t('ui.all')}</label>}
          <ul className="divide-y divide-line">
            {list.map((s) => (
              <li key={s.id} className={`flex min-h-[56px] items-center gap-3 px-4 ${s.id === example?.id ? 'bg-brand-tint/60' : ''}`}>
                <input type="checkbox" className="h-5 w-5 shrink-0 accent-[rgb(var(--brand))]" aria-label={s.nameBn} checked={!off.has(s.id)} onChange={() => setOff((old) => { const now = new Set(old); if (!now.delete(s.id)) now.add(s.id); return now })} />
                <button type="button" className="min-w-0 flex-1 py-1.5 text-left" onClick={() => setShown(s.id)}><span className="block truncate font-semibold">{s.nameBn}</span><span className="text-sm text-soft">{t('stu.roll')} {d(s.roll)}</span></button>
                {!s.thumb && <Tag tone="gold">{t('card.noPhoto')}</Tag>}
              </li>
            ))}
          </ul>
        </section>
        </div>
        {example && (
          <section aria-label={t('card.sample')} className="lg:sticky lg:top-28">
            <Preview key={example.id} card={card(example, example.thumb)} />
            <p className="mx-auto mt-4 max-w-sm text-center text-sm text-soft">{t('card.help')}</p>
          </section>
        )}
      </div>
      {sheet.length > 0 && createPortal(<Sheets cards={sheet} />, document.body)}
    </>
  )
}

function Preview({ card }: { card: CardData }) {
  const { source } = useSession()
  const { id, thumb } = card.student
  const [photo, setPhoto] = useState('')
  useEffect(() => {
    let live = true
    if (thumb) source.studentPhoto(id).then((p) => live && setPhoto(p), () => {})
    return () => { live = false }
  }, [source, id, thumb])
  return <div className="id-preview flex flex-col items-center gap-4"><CardFront {...card} photo={photo || card.photo} /><CardBack {...card} /></div>
}

/** Shown on paper only: five students a page, front and back side by side to fold along the middle. */
const Sheets = ({ cards }: { cards: CardData[] }) => (
  <div className="print-root">
    {Array.from({ length: Math.ceil(cards.length / PER_PAGE) }, (_, p) => (
      <div key={p} className="card-page">{cards.slice(p * PER_PAGE, (p + 1) * PER_PAGE).map((c) => <div key={c.student.id} className="card-pair"><CardFront {...c} /><CardBack {...c} /></div>)}</div>
    ))}
  </div>
)
