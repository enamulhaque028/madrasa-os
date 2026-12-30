import { useCallback, useEffect, useState, type ChangeEvent } from 'react'
import { Download, FileText, Paperclip, RotateCcw, Trash2 } from 'lucide-react'
import type { StudentFile, WithId } from '@/domain/schemas'
import { useSession } from '@/app/session'
import { DeleteDialog } from '@/features/settings/Trash'
import { Loading, Modal } from '@/ui/components'
import { documentData } from '@/ui/image'
import { useToast } from '@/ui/toast'
import { isKey, useUi } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'

export function StudentFiles({ studentId }: { studentId: string }) {
  const { t } = useUi()
  const { source, can } = useSession()
  const toast = useToast()
  const [files, setFiles] = useState<WithId<StudentFile>[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState<WithId<StudentFile> | null>(null)
  const [deleting, setDeleting] = useState<WithId<StudentFile> | null>(null)
  const load = useCallback(() => source.studentFiles(studentId).then((f) => { setFiles(f); setFailed(false) }, () => setFailed(true)), [source, studentId])
  useEffect(() => void load(), [load])

  const run = async (work: () => Promise<void>, done: string) => {
    setBusy(true)
    try {
      await work()
      await load()
      toast(done)
    } catch (err) {
      const { message } = err as Error
      toast(t(isKey(message) ? message : saveError(err)), 'bad')
    } finally {
      setBusy(false)
    }
  }
  const add = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const name = file.name.replace(/\.[^.]+$/, '').slice(0, 80) || t('stu.sec.files')
    void run(async () => source.addStudentFile({ studentId, name, data: await documentData(file) }), t('ui.saved'))
  }
  const live = files?.filter((f) => !f.deletedAt) ?? []
  const trashed = can('records.delete') ? (files?.filter((f) => f.deletedAt) ?? []) : []

  return (
    <section className="card p-5 lg:col-span-2">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0"><h2 className="text-lg font-bold">{t('stu.sec.files')}</h2><p className="text-sm text-soft">{t('stu.filesHelp')}</p></div>
        <label className={`btn-quiet cursor-pointer has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brand ${busy ? 'opacity-50' : ''}`}><Paperclip size={18} aria-hidden />{t(busy ? 'ui.preparing' : 'stu.fileAdd')}<input type="file" accept="image/*,application/pdf" className="sr-only" disabled={busy} onChange={add} /></label>
      </div>
      {failed ? <p className="text-bad">{t('err.load')}</p> : !files ? <Loading /> : !live.length ? <p className="text-soft">{t('stu.fileNone')}</p> : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {live.map((f) => (
            <li key={f.id} className="flex items-center gap-1 rounded-xl border border-line p-1.5">
              <button type="button" className="flex min-w-0 flex-1 items-center gap-3 rounded-lg p-1 text-left hover:bg-sunk" onClick={() => setOpen(f)}>
                <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-sunk text-soft">{f.data.startsWith('data:image/') ? <img src={f.data} alt="" className="h-full w-full object-cover" /> : <FileText size={22} aria-hidden />}</span>
                <span className="truncate font-semibold">{f.name}</span>
              </button>
              {can('records.delete') && <button type="button" className="btn-icon shrink-0 hover:text-bad" aria-label={`${t('ui.delete')}: ${f.name}`} onClick={() => setDeleting(f)}><Trash2 size={18} /></button>}
            </li>
          ))}
        </ul>
      )}
      {trashed.length > 0 && (
        <div className="mt-5 border-t border-line pt-4"><h3 className="mb-2 text-sm font-semibold text-soft">{t('set.trash')}</h3>
          <ul className="space-y-1">{trashed.map((f) => <li key={f.id} className="flex items-center gap-3"><span className="min-w-0 flex-1 truncate text-soft">{f.name}</span><button type="button" className="btn-quiet" disabled={busy} aria-label={`${t('trash.restore')}: ${f.name}`} onClick={() => run(() => source.setTrashed('studentFiles', f.id, false, `${f.name} (${studentId})`), t('trash.restored'))}><RotateCcw size={18} aria-hidden />{t('trash.restore')}</button></li>)}</ul>
        </div>
      )}
      {open && (
        <Modal wide title={open.name} onClose={() => setOpen(null)}>
          {open.data.startsWith('data:image/') ? <img src={open.data} alt={open.name} className="mx-auto max-h-[65dvh] rounded-lg" /> : <p className="flex items-center justify-center gap-3 py-10 text-soft"><FileText aria-hidden />PDF</p>}
          <a className="btn-main mt-5 w-full" href={open.data} download={`${open.name}.${open.data.startsWith('data:image/') ? 'jpg' : 'pdf'}`}><Download size={18} aria-hidden />{t('ui.download')}</a>
        </Modal>
      )}
      {deleting && <DeleteDialog target={{ collection: 'studentFiles', id: deleting.id, name: deleting.name }} onClose={() => setDeleting(null)} onDone={load} />}
    </section>
  )
}
