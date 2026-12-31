import { useState } from 'react'
import { Link, Route, Routes, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Archive, ChevronRight, Megaphone, Pencil, Plus, Printer, Search, Send, Trash2 } from 'lucide-react'
import { useRows, useSession } from '@/app/session'
import { searchKey } from '@/domain/format'
import { newestNotice } from '@/domain/notices'
import type { Notice, WithId } from '@/domain/schemas'
import { DeleteDialog } from '@/features/settings/Trash'
import { BackButton, Empty, Loading, PageHeader, Tag } from '@/ui/components'
import { useUi } from '@/ui/i18n'
import { usePaper } from '@/ui/paper'
import { saveError } from '@/ui/saveError'
import { useToast } from '@/ui/toast'
import { NoticeEditor } from './NoticeEditor'
import { NoticePaper } from './NoticePaper'

const TONES = { draft: 'gold', published: 'brand', archived: 'plain' } as const

export const Notices = () => (
  <Routes>
    <Route index element={<List />} />
    <Route path="new" element={<NoticeEditor />} />
    <Route path=":id" element={<NoticePage />} />
    <Route path=":id/edit" element={<NoticeEditor />} />
  </Routes>
)

export function NoticeRows({ rows }: { rows: WithId<Notice>[] }) {
  const { d, date } = useUi()
  return (
    <ul className="divide-y divide-line">{rows.map((n) => (
      <li key={n.id}><Link to={`/notices/${n.id}`} className="flex min-h-[64px] items-center gap-3 px-4 py-3 hover:bg-sunk/60 sm:px-5">
        <span className="min-w-0 flex-1"><span className="block break-words font-semibold">{n.title}</span><span className="line-clamp-1 text-sm text-soft">{n.body}</span><span className="block text-sm text-soft">{[n.number && d(n.number), date(n.on)].filter(Boolean).join(' · ')}</span></span>
        <ChevronRight size={18} className="shrink-0 text-soft" aria-hidden />
      </Link></li>
    ))}</ul>
  )
}

function List() {
  const { t, n } = useUi()
  const { can } = useSession()
  const [params, setParams] = useSearchParams()
  const { rows, error } = useRows('notices')
  const [text, setText] = useState('')
  const states = can('notices.write') ? (['published', 'draft', 'archived'] as const) : (['published', 'archived'] as const)
  const state = states.find((s) => s === params.get('show')) ?? 'published'
  const key = searchKey(text)
  const mine = rows?.filter((r) => r.state === state)
  const shown = mine?.filter((r) => !key || searchKey(`${r.title} ${r.body} ${r.number}`).includes(key)).sort(newestNotice)
  return (
    <>
      <PageHeader title={t('nav.notices')}>{can('notices.write') && <Link to="/notices/new" className="btn-main max-sm:w-full"><Plus size={19} aria-hidden />{t('not.new')}</Link>}</PageHeader>
      {error ? <Empty title={t('err.load')} /> : !shown || !mine ? <Loading /> : (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <div className="flex w-full gap-1 rounded-xl bg-sunk p-1 sm:w-auto" role="group" aria-label={t('nav.notices')}>
              {states.map((s) => <button key={s} type="button" aria-pressed={s === state} onClick={() => setParams(s === 'published' ? {} : { show: s }, { replace: true })} className={`flex min-h-[40px] flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 font-semibold sm:px-5 ${s === state ? 'bg-card text-brand shadow-sm' : 'text-soft hover:text-ink'}`}>{t(`not.state.${s}`)}<span className="text-sm">{n(rows!.filter((r) => r.state === s).length)}</span></button>)}
            </div>
            {(mine.length > 5 || text) && <label className="relative w-full sm:w-auto sm:min-w-[220px] sm:flex-1"><Search size={19} className="absolute left-3.5 top-3 text-soft" aria-hidden /><input type="search" className="input pl-11" placeholder={t('not.search')} aria-label={t('not.search')} value={text} onChange={(e) => setText(e.target.value)} /></label>}
          </div>
          <div className="card overflow-hidden">{shown.length ? <NoticeRows rows={shown} /> : <Empty title={t(text ? 'not.notFound' : `not.none.${state}`)} />}</div>
        </>
      )}
    </>
  )
}

/** One notice as it will be printed, with everything that can be done with it. */
function NoticePage() {
  const { id = '' } = useParams()
  const { t } = useUi()
  const { source, can } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [paper, print] = usePaper()
  const { rows, error } = useRows('notices')
  const settings = useRows('settings').rows
  const [busy, setBusy] = useState(false)
  const [deleting, setDeleting] = useState(false)
  if (error) return <Empty title={t('err.load')} />
  if (!rows || !settings) return <Loading />
  const notice = rows.find((r) => r.id === id)
  if (!notice || (notice.state === 'draft' && !can('notices.write'))) return <><BackButton to="/notices" /><div className="card"><Empty title={t('not.gone')} /></div></>
  const sheet = <NoticePaper notice={notice} profile={settings[0]} />
  const move = async (state: Notice['state']) => {
    setBusy(true)
    try {
      const { id: _i, number: _n, updatedAt, deletedAt: _d, ...data } = notice
      await source.saveNotice(id, { ...data, state }, updatedAt)
      toast(t(state === 'published' ? 'not.published' : 'not.archived'))
    } catch (err) {
      toast(t(saveError(err)), 'bad')
    } finally {
      setBusy(false)
    }
  }
  const draft = notice.state === 'draft'
  return (
    <div className="mx-auto max-w-[820px]">
      <BackButton to="/notices" />
      <h1 className="sr-only">{notice.title}</h1>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <span className="max-sm:w-full sm:mr-auto"><Tag tone={TONES[notice.state]}>{t(`not.state.${notice.state}`)}</Tag></span>
        {can('notices.write') && draft && <button type="button" className="btn-main max-sm:w-full" disabled={busy} onClick={() => move('published')}><Send size={18} aria-hidden />{t('not.publish')}</button>}
        <button type="button" className={draft ? 'btn-quiet max-sm:flex-1' : 'btn-main max-sm:w-full'} onClick={() => print(sheet)}><Printer size={18} aria-hidden />{t('card.print')}</button>
        {can('notices.write') && <Link to={`/notices/${id}/edit`} className="btn-quiet max-sm:flex-1"><Pencil size={18} aria-hidden />{t('ui.edit')}</Link>}
        {can('notices.write') && notice.state === 'published' && <button type="button" className="btn-quiet max-sm:flex-1" disabled={busy} onClick={() => move('archived')}><Archive size={18} aria-hidden />{t('not.archive')}</button>}
        {can('notices.write') && notice.state === 'archived' && <button type="button" className="btn-quiet max-sm:flex-1" disabled={busy} onClick={() => move('published')}><Megaphone size={18} aria-hidden />{t('not.republish')}</button>}
        {can('records.delete') && <button type="button" className="btn-icon hover:text-bad" aria-label={`${t('ui.delete')}: ${notice.title}`} onClick={() => setDeleting(true)}><Trash2 size={18} /></button>}
      </div>
      {draft && can('notices.write') && <p className="mb-4 text-soft">{t('not.publishHelp')}</p>}
      <div className="overflow-hidden rounded-2xl border border-line bg-white p-5 shadow-card sm:min-h-[900px] sm:p-12">{sheet}</div>
      {deleting && <DeleteDialog target={{ collection: 'notices', id, name: notice.title }} onClose={() => setDeleting(false)} onDone={() => navigate('/notices', { replace: true })} />}
      {paper}
    </div>
  )
}
