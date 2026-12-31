import { useEffect, useState } from 'react'
import { useRows, useSession } from '@/app/session'
import type { Entry, Fund, Payment, WithId } from '@/domain/schemas'

type Which = { donorId: string } | { from: string; to: string }
type State = { rows: WithId<Entry>[] | null; failed: boolean }

/** Live entries of one donor or between two dates. */
export function useMoney(which: Which) {
  const { source } = useSession()
  const [state, setState] = useState<State>({ rows: null, failed: false })
  const key = JSON.stringify(which)
  useEffect(() => {
    setState({ rows: null, failed: false })
    const w = JSON.parse(key) as Which
    if (Object.values(w).some((v) => !v)) return
    return source.watchMoney(w, (rows) => setState({ rows, failed: false }), () => setState({ rows: null, failed: true }))
  }, [source, key])
  return state
}

/** Live fee receipts between two dates. */
export function usePayments({ from, to }: { from: string; to: string }) {
  const { source } = useSession()
  const [state, setState] = useState<{ rows: WithId<Payment>[] | null; failed: boolean }>({ rows: null, failed: false })
  useEffect(() => {
    setState({ rows: null, failed: false })
    if (!from || !to) return
    return source.watchPayments({ from, to }, (rows) => setState({ rows, failed: false }), () => setState({ rows: null, failed: true }))
  }, [source, from, to])
  return state
}

export type Balance = { fund: WithId<Fund>; amount: number }
/** What each fund holds now, fees included. `loose` is fee money while no fund is chosen for it. Asked again when `when` changes. */
export function useBalances(when?: unknown) {
  const { source } = useSession()
  const funds = useRows('funds').rows
  const profile = useRows('settings').rows
  const [state, setState] = useState<{ sums: { funds: Record<string, number>; fees: number } | null; failed: boolean }>({ sums: null, failed: false })
  const ids = funds?.map((f) => f.id).sort().join()
  useEffect(() => {
    if (ids === undefined) return
    let live = true
    source.balances(ids ? ids.split(',') : []).then((sums) => live && setState({ sums, failed: false }), () => live && setState({ sums: null, failed: true }))
    return () => { live = false }
  }, [source, ids, when])
  const feeFundId = funds?.find((f) => f.id === profile?.[0]?.feeFundId)?.id ?? ''
  const { sums, failed } = state
  if (!sums || !funds || !profile) return { rows: null, loose: 0, feeFundId, failed }
  const rows: Balance[] = funds
    .map((fund) => ({ fund, amount: (sums.funds[fund.id] ?? 0) + (fund.id === feeFundId ? sums.fees : 0) }))
    .filter((b) => b.fund.active || b.amount !== 0)
    .sort((a, b) => Number(a.fund.restricted) - Number(b.fund.restricted) || a.fund.name.localeCompare(b.fund.name, 'bn'))
  return { rows, loose: feeFundId ? 0 : sums.fees, feeFundId, failed }
}
