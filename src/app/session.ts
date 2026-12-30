import { createContext, useContext, useEffect, useState } from 'react'
import type { Permission } from '@/domain/roles'
import { can } from '@/domain/roles'
import type { CollectionName, Collections, WithId } from '@/domain/schemas'
import type { AuthState } from '@/data/source'

export type Ready = Extract<AuthState, { status: 'ready' }> & { signOut: () => void }
export const SessionContext = createContext<Ready | null>(null)

export function useSession() {
  const s = useContext(SessionContext)
  if (!s) throw new Error('SessionContext missing')
  return { ...s, can: (p: Permission) => can(s.member.role, p) }
}

/** Live rows of a collection, without those in the Trash unless asked for. `rows` is null until the first answer. */
export function useRows<C extends CollectionName>(name: C, which: 'live' | 'trash' = 'live') {
  const { source } = useSession()
  const [state, setState] = useState<{ rows: WithId<Collections[C]>[] | null; error: Error | null }>({ rows: null, error: null })
  useEffect(() => {
    setState({ rows: null, error: null })
    return source.watch(name, (rows) => setState({ rows: rows.filter((r) => !!r.deletedAt === (which === 'trash')), error: null }), (error) => setState((s) => ({ ...s, error })))
  }, [source, name, which])
  return state
}

export function useOnline() {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update) }
  }, [])
  return online
}
