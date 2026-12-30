import { useCallback, useEffect, useRef, useState } from 'react'
import { useUi, type Key } from '@/ui/i18n'
import { saveError } from '@/ui/saveError'

type State = { done: number; of: number } | null

/** Saves a long list a few records at a time. Stops at the first failure, or when the page is left. */
export function useInParts() {
  const [state, setState] = useState<State>(null)
  const here = useRef(true)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  // The browser asks before the page is closed half-way.
  useEffect(() => {
    if (!state) return
    const ask = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', ask)
    return () => window.removeEventListener('beforeunload', ask)
  }, [state])
  /** Null when the page was left meanwhile. */
  const run = useCallback(async <T,>(list: T[], size: number, save: (part: T[]) => Promise<unknown>): Promise<{ done: number; failed: Key | null } | null> => {
    let done = 0
    let failed: Key | null = null
    setState({ done, of: list.length })
    try {
      while (done < list.length && here.current) {
        const part = list.slice(done, done + size)
        await save(part)
        done += part.length
        setState({ done, of: list.length })
      }
    } catch (err) {
      failed = saveError(err)
    }
    if (!here.current) return null
    setState(null)
    return { done, failed }
  }, [])
  return [state, run] as const
}

export function Progress({ state }: { state: NonNullable<State> }) {
  const { t, n } = useUi()
  return (
    <div>
      <p className="font-semibold" role="status">{t('ui.saving')} {n(state.done)} / {n(state.of)}</p>
      <div className="my-2 h-2.5 overflow-hidden rounded-full bg-sunk"><div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${(state.done / state.of) * 100}%` }} /></div>
      <p className="text-sm text-soft">{t('xl.stay')}</p>
    </div>
  )
}
