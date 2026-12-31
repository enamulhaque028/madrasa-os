import { useEffect, useMemo, useRef } from 'react'
import { useOnline, useRows, useSession } from '@/app/session'
import { ACCOUNTS_AT_ONCE } from '@/data/source'
import { chargesToAdd, chargesToDrop, movedPrices, type AccountChange } from '@/domain/fees'
import { monthText, todayInDhaka } from '@/domain/format'
import { useToast } from '@/ui/toast'
import { useUi } from '@/ui/i18n'

/** Accounts by student number, or null while loading. */
export function useAccounts() {
  const { rows, error } = useRows('feeAccounts')
  return { accounts: useMemo(() => rows && new Map(rows.map((a) => [a.id, a])), [rows]), error }
}

/**
 * Free hosting has no server that wakes up by itself, so the open app adds the month's fees for whoever
 * may take money. Two computers doing it together add nothing twice: each charge has a fixed name.
 */
export function MonthlyFees() {
  const { source, can } = useSession()
  const { t, n } = useUi()
  const toast = useToast()
  const online = useOnline()
  const students = useRows('students').rows
  const plans = useRows('feePlans').rows
  const deleted = useRows('feePlans', 'trash').rows
  const sessions = useRows('sessions').rows
  const { accounts } = useAccounts()
  const working = useRef(false)
  const mayLower = can('money.discount')
  const say = useRef((_: number) => {})
  say.current = (many) => toast(t('fee.added').replace('{a}', n(many)))

  useEffect(() => {
    if (!online || !students || !plans || !deleted || !sessions || !accounts) return
    // Wait for the lists to settle: they can arrive in pieces.
    const timer = setTimeout(async () => {
      const month = todayInDhaka().slice(0, 7)
      const added = chargesToAdd(students, accounts, plans, sessions, month)
      const changes = new Map<string, AccountChange>(added.map((c) => [c.id, c]))
      // Deleted fees too: another computer may have added one just before it was deleted.
      if (mayLower) for (const c of [...movedPrices(students, accounts, plans, month), ...chargesToDrop(accounts, deleted.map((p) => p.id))]) changes.set(c.id, { ...changes.get(c.id), ...c })
      const list = [...changes.values()]
      if (!list.length || working.current) return
      working.current = true
      try {
        for (let i = 0; i < list.length; i += ACCOUNTS_AT_ONCE) {
          const part = list.slice(i, i + ACCOUNTS_AT_ONCE)
          await source.changeCharges(part, `${monthText(month, 'bn')}: ${part.length}`)
        }
        if (added.length) say.current(added.length)
        working.current = false
      } catch (err) {
        // Tried again at the next change, but not at once, so a refusal cannot repeat without end.
        console.warn('Monthly fees were not added', err)
        setTimeout(() => { working.current = false }, 60_000)
      }
    }, 1500)
    return () => clearTimeout(timer)
  }, [source, online, students, plans, deleted, sessions, accounts, mayLower])
  return null
}
