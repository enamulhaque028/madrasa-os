import type { Key } from './i18n'

/** The message to show when a write fails. */
export function saveError(err: unknown): Key {
  const { code, message } = err as { code?: string; message?: string }
  if (code === 'permission-denied') return 'err.denied'
  return !navigator.onLine || code === 'unavailable' || message === 'offline' ? 'err.offline' : 'err.save'
}
